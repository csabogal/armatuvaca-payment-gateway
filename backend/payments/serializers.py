from decimal import Decimal
from typing import Any

from rest_framework import serializers

from payments.models import Payment
from payments.services.payment_service import (
    SUPPORTED_BRANDS,
    detect_card_brand,
    passes_luhn,
)


class StrictStringField(serializers.CharField):
    """Rechaza valores que no sean ``str`` en el JSON de entrada."""

    def to_internal_value(self, data: Any) -> str:
        if not isinstance(data, str):
            raise serializers.ValidationError('Debe ser una cadena de texto (string).')
        return super().to_internal_value(data)


class StrictIntegerField(serializers.IntegerField):
    """Rechaza strings o booleanos en campos numéricos enteros."""

    def to_internal_value(self, data: Any) -> int:
        if isinstance(data, bool) or not isinstance(data, int):
            raise serializers.ValidationError('Debe ser un valor numérico entero (number).')
        return super().to_internal_value(data)


class StrictNumberField(serializers.DecimalField):
    """Rechaza strings o booleanos en montos numéricos."""

    def to_internal_value(self, data: Any) -> Decimal:
        if isinstance(data, bool) or not isinstance(data, (int, float)):
            raise serializers.ValidationError('Debe ser un valor numérico (number).')
        return super().to_internal_value(data)


class PaymentProcessRequestSerializer(serializers.Serializer):
    name = StrictStringField(required=True, allow_blank=False, max_length=120)
    surname = StrictStringField(required=True, allow_blank=False, max_length=120)
    card_number = StrictIntegerField(required=True, min_value=1)
    card_cvv = StrictIntegerField(required=True, min_value=1)
    total_value = StrictNumberField(
        required=True,
        max_digits=14,
        decimal_places=2,
        min_value=Decimal('1000.00'),
    )
    extra_description = StrictStringField(required=False, allow_blank=True, default='')

    def validate_name(self, value: str) -> str:
        clean = value.strip()
        if not clean:
            raise serializers.ValidationError('El nombre no puede estar vacío.')
        return clean

    def validate_surname(self, value: str) -> str:
        clean = value.strip()
        if not clean:
            raise serializers.ValidationError('El apellido no puede estar vacío.')
        return clean

    def validate_card_number(self, value: int) -> int:
        digits = str(value)
        if len(digits) < 16:
            raise serializers.ValidationError('El número de tarjeta debe tener mínimo 16 dígitos.')
        if not passes_luhn(digits):
            raise serializers.ValidationError('El número de tarjeta no supera la validación Luhn.')
        brand = detect_card_brand(digits)
        if brand not in SUPPORTED_BRANDS:
            raise serializers.ValidationError(
                'Franquicia no soportada. Se aceptan únicamente Visa, Mastercard o Diners.'
            )
        return value

    def validate_card_cvv(self, value: int) -> int:
        if len(str(value)) != 3:
            raise serializers.ValidationError('El código CVV debe tener exactamente 3 dígitos.')
        return value


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = [
            'id',
            'name',
            'surname',
            'card_number',
            'card_brand',
            'total_value',
            'extra_description',
            'comission_value',
            'created_at',
        ]
