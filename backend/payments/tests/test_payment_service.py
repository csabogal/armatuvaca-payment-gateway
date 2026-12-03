from decimal import Decimal

from payments.services.payment_service import (
    calculate_commission,
    detect_card_brand,
    mask_card_number,
    passes_luhn,
)


def test_mask_card_number_preserva_ultimos_4_digitos():
    assert mask_card_number('4111111111111111') == '************1111'


def test_detect_card_brand_franquicias_soportadas():
    assert detect_card_brand('4111111111111111') == 'VISA'
    assert detect_card_brand('5500000000000004') == 'MASTERCARD'
    assert detect_card_brand('2221000000000009') == 'MASTERCARD'
    assert detect_card_brand('3000000000000004') == 'DINERS'
    assert detect_card_brand('3600000000000008') == 'DINERS'
    assert detect_card_brand('6011000000000004') == 'UNKNOWN'


def test_passes_luhn():
    assert passes_luhn('4111111111111111') is True
    assert passes_luhn('4111111111111112') is False


def test_calculate_commission_precision_decimal():
    # Para $100.000 COP:
    # 3% base = 3.000,00
    # 19% IVA s/comisión = 570,00
    # 1.5% retención en la fuente = 1.500,00
    # Total comission_value = 5.070,00
    res = calculate_commission(Decimal('100000'))
    assert res.base_commission == Decimal('3000.00')
    assert res.commission_iva == Decimal('570.00')
    assert res.withholding_tax == Decimal('1500.00')
    assert res.comission_value == Decimal('5070.00')
    assert res.net_amount == Decimal('94930.00')
