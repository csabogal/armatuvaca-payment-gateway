from decimal import Decimal
import logging

from django.db.models import Sum
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from payments.models import Payment
from payments.serializers import PaymentProcessRequestSerializer, PaymentSerializer
from payments.services.payment_service import (
    IdempotencyConflictError,
    process_payment,
)

logger = logging.getLogger(__name__)


class HealthCheckView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(summary='Verificación de estado de la API', responses={200: dict})
    def get(self, request: Request) -> Response:
        return Response({'status': 'ok'}, status=status.HTTP_200_OK)


class PaymentProcessView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        summary='Procesar pago con tarjeta de crédito',
        request=PaymentProcessRequestSerializer,
        parameters=[
            OpenApiParameter(
                name='Idempotency-Key',
                type=str,
                location=OpenApiParameter.HEADER,
                required=False,
                description='Llave única por intento lógico de pago para evitar cobros duplicados.',
            )
        ],
        responses={201: PaymentSerializer, 200: PaymentSerializer, 400: dict, 409: dict},
    )
    def post(self, request: Request) -> Response:
        serializer = PaymentProcessRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {'detail': 'Error de validación en los datos del pago.', 'errors': serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        idempotency_key = request.headers.get('Idempotency-Key')
        try:
            payment, breakdown, replayed = process_payment(
                serializer.validated_data,
                idempotency_key=idempotency_key,
            )
        except IdempotencyConflictError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_409_CONFLICT)

        logger.info(
            'Pago procesado id=%s brand=%s total=%s comission=%s replay=%s',
            payment.id,
            payment.card_brand,
            payment.total_value,
            payment.comission_value,
            replayed,
        )

        payload = PaymentSerializer(payment).data
        payload['breakdown'] = {
            'base_commission': f'{breakdown.base_commission:.2f}',
            'commission_iva': f'{breakdown.commission_iva:.2f}',
            'withholding_tax': f'{breakdown.withholding_tax:.2f}',
            'comission_value': f'{breakdown.comission_value:.2f}',
            'net_amount': f'{breakdown.net_amount:.2f}',
        }
        payload['idempotent_replay'] = replayed

        http_status = status.HTTP_200_OK if replayed else status.HTTP_201_CREATED
        return Response(payload, status=http_status)


class PaymentListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(summary='Listar pagos registrados y total recaudado', responses={200: dict})
    def get(self, request: Request) -> Response:
        queryset = Payment.objects.all()[:25]
        agg = Payment.objects.aggregate(total_raised=Sum('total_value'))
        total_raised = agg['total_raised'] or Decimal('0.00')
        return Response(
            {
                'total_raised': f'{total_raised:.2f}',
                'count': Payment.objects.count(),
                'results': PaymentSerializer(queryset, many=True).data,
            },
            status=status.HTTP_200_OK,
        )
