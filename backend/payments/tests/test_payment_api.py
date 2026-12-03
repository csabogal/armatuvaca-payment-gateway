import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from payments.models import Payment


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def auth_client(db) -> APIClient:
    user_model = get_user_model()
    user = user_model.objects.create_user(username='tester', password='SecretPassword123!')
    client = APIClient()
    resp = client.post('/api/token/', {'username': user.username, 'password': 'SecretPassword123!'}, format='json')
    assert resp.status_code == 200
    token = resp.data['access']
    client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
    return client


def _valid_payload(**overrides):
    data = {
        'name': 'Camilo',
        'surname': 'Sabogal',
        'card_number': 4111111111111111,
        'card_cvv': 123,
        'total_value': 100000,
        'extra_description': 'Aporte para la vaca de graduacion',
    }
    data.update(overrides)
    return data


@pytest.mark.django_db
def test_process_payment_requiere_jwt(api_client):
    resp = api_client.post('/api/payment-tc/process', _valid_payload(), format='json')
    assert resp.status_code == 401


@pytest.mark.django_db
def test_process_payment_exitoso_y_enmascarado_en_tabla_payment(auth_client):
    assert Payment._meta.db_table == 'Payment'

    resp = auth_client.post('/api/payment-tc/process', _valid_payload(), format='json')
    assert resp.status_code == 201
    body = resp.json()
    assert body['card_number'] == '************1111'
    assert body['card_brand'] == 'VISA'
    assert body['comission_value'] == '5070.00'
    assert body['breakdown']['base_commission'] == '3000.00'
    assert body['breakdown']['commission_iva'] == '570.00'
    assert body['breakdown']['withholding_tax'] == '1500.00'

    saved = Payment.objects.get(id=body['id'])
    assert saved.card_number == '************1111'
    assert str(saved.comission_value) == '5070.00'


@pytest.mark.django_db
def test_validacion_estricta_de_tipos_y_reglas(auth_client):
    # String en campo numérico debe rechazarse
    resp_str_card = auth_client.post(
        '/api/payment-tc/process',
        _valid_payload(card_number='4111111111111111'),
        format='json',
    )
    assert resp_str_card.status_code == 400
    assert 'card_number' in resp_str_card.json()['errors']

    # Booleano en total_value debe rechazarse
    resp_bool = auth_client.post(
        '/api/payment-tc/process',
        _valid_payload(total_value=True),
        format='json',
    )
    assert resp_bool.status_code == 400

    # Monto menor a 1000 debe rechazarse
    resp_min = auth_client.post(
        '/api/payment-tc/process',
        _valid_payload(total_value=999),
        format='json',
    )
    assert resp_min.status_code == 400

    # CVV distinto de 3 dígitos debe rechazarse
    resp_cvv = auth_client.post(
        '/api/payment-tc/process',
        _valid_payload(card_cvv=12),
        format='json',
    )
    assert resp_cvv.status_code == 400

    # Extra description opcional omitida funciona
    payload_sin_extra = _valid_payload()
    payload_sin_extra.pop('extra_description')
    resp_ok = auth_client.post('/api/payment-tc/process', payload_sin_extra, format='json')
    assert resp_ok.status_code == 201


@pytest.mark.django_db
def test_idempotency_key_evita_doble_cobro_y_detecta_conflicto(auth_client):
    headers = {'HTTP_IDEMPOTENCY_KEY': 'req-uuid-001'}
    first = auth_client.post('/api/payment-tc/process', _valid_payload(), format='json', **headers)
    assert first.status_code == 201
    assert first.json()['idempotent_replay'] is False

    # Reintento idéntico -> 200 con mismo ID y 1 solo registro en BD
    replay = auth_client.post('/api/payment-tc/process', _valid_payload(), format='json', **headers)
    assert replay.status_code == 200
    assert replay.json()['idempotent_replay'] is True
    assert replay.json()['id'] == first.json()['id']
    assert Payment.objects.count() == 1

    # Misma llave con otro monto -> 409 Conflict
    conflict = auth_client.post(
        '/api/payment-tc/process',
        _valid_payload(total_value=250000),
        format='json',
        **headers,
    )
    assert conflict.status_code == 409


@pytest.mark.django_db
def test_listado_pagos_y_documentacion_openapi(auth_client, api_client):
    auth_client.post('/api/payment-tc/process', _valid_payload(), format='json')
    resp = auth_client.get('/api/payments/')
    assert resp.status_code == 200
    assert resp.json()['count'] == 1
    assert resp.json()['total_raised'] == '100000.00'

    assert api_client.get('/api/health/').status_code == 200
    assert api_client.get('/api/docs/').status_code == 200
