from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from typing import Any, Dict, Optional, Tuple

from django.db import IntegrityError, transaction

from payments.models import Payment

COMMISSION_RATE = Decimal('0.03')
IVA_RATE = Decimal('0.19')
WITHHOLDING_TAX_RATE = Decimal('0.015')
CENT = Decimal('0.01')
SUPPORTED_BRANDS = ('VISA', 'MASTERCARD', 'DINERS')


class IdempotencyConflictError(Exception):
    """Se lanza cuando una llave de idempotencia se reutiliza con otro payload."""


@dataclass(frozen=True)
class PaymentBreakdown:
    total_value: Decimal
    base_commission: Decimal
    commission_iva: Decimal
    withholding_tax: Decimal
    comission_value: Decimal
    net_amount: Decimal


def detect_card_brand(digits: str) -> str:
    """Identifica la franquicia soportada (VISA, MASTERCARD o DINERS) según BIN."""
    if not digits.isdigit():
        return 'UNKNOWN'
    if digits.startswith('4'):
        return 'VISA'
    if len(digits) >= 2 and 51 <= int(digits[:2]) <= 55:
        return 'MASTERCARD'
    if len(digits) >= 4 and 2221 <= int(digits[:4]) <= 2720:
        return 'MASTERCARD'
    if len(digits) >= 3 and 300 <= int(digits[:3]) <= 305:
        return 'DINERS'
    if len(digits) >= 2 and digits[:2] in ('36', '38', '39'):
        return 'DINERS'
    return 'UNKNOWN'


def passes_luhn(digits: str) -> bool:
    """Valida el dígito de control de la tarjeta mediante el algoritmo de Luhn."""
    if not digits.isdigit():
        return False
    total = 0
    reverse_digits = digits[::-1]
    for index, char in enumerate(reverse_digits):
        num = int(char)
        if index % 2 == 1:
            num *= 2
            if num > 9:
                num -= 9
        total += num
    return total % 10 == 0


def mask_card_number(digits: str) -> str:
    """Enmascara el PAN dejando visibles solo los últimos 4 dígitos."""
    return ('*' * max(0, len(digits) - 4)) + digits[-4:]


def calculate_commission(total_value: Decimal) -> PaymentBreakdown:
    """Calcula 3% de comisión + 19% IVA sobre la comisión + 1.5% retención en la fuente."""
    total = total_value.quantize(CENT, rounding=ROUND_HALF_UP)
    base_commission = (total * COMMISSION_RATE).quantize(CENT, rounding=ROUND_HALF_UP)
    commission_iva = (base_commission * IVA_RATE).quantize(CENT, rounding=ROUND_HALF_UP)
    withholding_tax = (total * WITHHOLDING_TAX_RATE).quantize(CENT, rounding=ROUND_HALF_UP)
    comission_value = (base_commission + commission_iva + withholding_tax).quantize(
        CENT, rounding=ROUND_HALF_UP
    )
    net_amount = (total - comission_value).quantize(CENT, rounding=ROUND_HALF_UP)
    return PaymentBreakdown(
        total_value=total,
        base_commission=base_commission,
        commission_iva=commission_iva,
        withholding_tax=withholding_tax,
        comission_value=comission_value,
        net_amount=net_amount,
    )


def compute_request_hash(payload: Dict[str, Any], card_last4: str) -> str:
    """Genera huella SHA-256 determinística sin almacenar el PAN completo ni el CVV."""
    canonical = {
        'name': payload['name'],
        'surname': payload['surname'],
        'card_last4': card_last4,
        'total_value': str(Decimal(str(payload['total_value'])).quantize(CENT, rounding=ROUND_HALF_UP)),
        'extra_description': payload.get('extra_description', ''),
    }
    encoded = json.dumps(canonical, sort_keys=True, separators=(',', ':')).encode('utf-8')
    return hashlib.sha256(encoded).hexdigest()


def process_payment(
    validated_data: Dict[str, Any],
    idempotency_key: Optional[str] = None,
) -> Tuple[Payment, PaymentBreakdown, bool]:
    """Procesa y persiste el pago en la tabla ``Payment`` garantizando idempotencia."""
    card_digits = str(validated_data['card_number'])
    masked_card = mask_card_number(card_digits)
    card_brand = detect_card_brand(card_digits)
    total_decimal = Decimal(str(validated_data['total_value']))
    breakdown = calculate_commission(total_decimal)
    req_hash = compute_request_hash(validated_data, card_digits[-4:])
    clean_key = idempotency_key.strip() if idempotency_key else None

    if clean_key:
        existing = Payment.objects.filter(idempotency_key=clean_key).first()
        if existing:
            if existing.request_hash != req_hash:
                raise IdempotencyConflictError(
                    'La llave Idempotency-Key ya fue usada con un pago diferente.'
                )
            return existing, calculate_commission(existing.total_value), True

    try:
        with transaction.atomic():
            payment = Payment.objects.create(
                name=validated_data['name'],
                surname=validated_data['surname'],
                card_number=masked_card,
                card_brand=card_brand,
                total_value=breakdown.total_value,
                extra_description=validated_data.get('extra_description', ''),
                comission_value=breakdown.comission_value,
                idempotency_key=clean_key,
                request_hash=req_hash,
            )
            return payment, breakdown, False
    except IntegrityError:
        if clean_key:
            existing = Payment.objects.filter(idempotency_key=clean_key).first()
            if existing:
                if existing.request_hash != req_hash:
                    raise IdempotencyConflictError(
                        'La llave Idempotency-Key ya fue usada con un pago diferente.'
                    )
                return existing, calculate_commission(existing.total_value), True
        raise
