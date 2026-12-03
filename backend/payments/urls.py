from django.urls import path

from payments.views import HealthCheckView, PaymentListView, PaymentProcessView

urlpatterns = [
    path('health/', HealthCheckView.as_view(), name='health-check'),
    path('payment-tc/process', PaymentProcessView.as_view(), name='payment-process'),
    path('payments/', PaymentListView.as_view(), name='payment-list'),
]
