from django.db import models


class Payment(models.Model):
    """Registro de pago procesado con tarjeta de crédito (PAN enmascarado)."""

    name = models.CharField(max_length=120)
    surname = models.CharField(max_length=120)
    card_number = models.CharField(max_length=32)
    card_brand = models.CharField(max_length=20, default='UNKNOWN')
    total_value = models.DecimalField(max_digits=14, decimal_places=2)
    extra_description = models.TextField(blank=True, default='')
    comission_value = models.DecimalField(max_digits=14, decimal_places=2)
    idempotency_key = models.CharField(max_length=128, unique=True, null=True, blank=True)
    request_hash = models.CharField(max_length=64, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'Payment'
        ordering = ['-created_at']

    def __str__(self) -> str:
        return f'{self.name} {self.surname} - {self.card_number} (${self.total_value})'
