# Pasarela de Pagos con Tarjeta de Crédito — Armatuvaca

Implementación Full Stack de la prueba técnica de procesamiento de pagos con tarjeta de crédito en **Django + Django REST Framework**, acompañada de un cliente de checkout en **React + TypeScript + Tailwind CSS**.

## Características Implementadas

### Backend (`backend/`)
- **Endpoint principal:** `POST /api/payment-tc/process`
  - Validación estricta de tipos JSON (`string` vs `number`, rechazando booleanos o cadenas en campos numéricos).
  - Persistencia en tabla `Payment` (`models.py` con `db_table = "Payment"`).
  - Enmascarado PCI del número de tarjeta (`************1111`); el `card_cvv` se valida pero nunca se almacena ni se registra en logs.
  - Cálculo financiero con `Decimal` (`ROUND_HALF_UP`):
    - Comisión base: `3%` del valor total.
    - IVA (`19%` Colombia) aplicado únicamente sobre la comisión (`0.57%` del total).
    - Retención en la fuente (`1.5%` del total, Art. 1.3.2.1.8 Decreto 1625 de 2016).
    - Total `comission_value`: `5.07%` del valor ingresado, con desglose completo en la respuesta.
- **Validación de franquicia y Luhn:** soporte para `VISA`, `MASTERCARD` y `DINERS`.
- **Idempotencia (`Idempotency-Key`):** evita cobros duplicados ante reintentos de red (`200 OK` replay) y rechaza reutilización con distinto payload (`409 Conflict`).
- **Autenticación JWT:** endpoints `/api/token/` y `/api/token/refresh/` (`SimpleJWT`).
- **Documentación OpenAPI / Swagger:** disponible en `/api/docs/`.
- **Soporte dual de base de datos:** SQLite por defecto en local y PostgreSQL automático mediante variables de entorno en Docker Compose.

### Frontend (`frontend/`)
- Checkout de aporte grupal conectado al backend Django mediante JWT.
- Detección visual de franquicia y validación Luhn en tiempo real.
- Simulación previa del desglose tributario (`3% + IVA 19% s/comisión + 1.5% retención`).
- Envío con `Idempotency-Key` único por transacción, prueba de replay idempotente e historial de aportes persistidos.

---

## Capturas de Pantalla

### Checkout y Desglose Tributario (`React + Tailwind`)
![Checkout de aportes con detección de franquicia y desglose tributario](docs/screenshots/checkout-ui.png)

### Idempotencia ante Reintentos (`Idempotency-Key`)
![Prueba de replay idempotente sin duplicar cobros](docs/screenshots/idempotencia-replay.png)

### Documentación Interactiva (`OpenAPI / Swagger`)
![Documentación Swagger UI con endpoints JWT y pagos](docs/screenshots/swagger-docs.png)

### Suite de Pruebas Automatizadas (`pytest`)
![Ejecución de pruebas automatizadas en verde](docs/screenshots/tests-pytest.png)

---

## Arranque Rápido con Docker (PostgreSQL + Backend + Frontend)

```bash
docker compose up --build
```

- **Frontend:** `http://localhost:5173`
- **Backend / Swagger:** `http://localhost:8000/api/docs/`

---

## Arranque Local sin Docker (SQLite)

### 1. Backend (Django)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # En Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py ensure_demo_user
python manage.py runserver
```

Credenciales del usuario demo generado por `ensure_demo_user`:
- **Usuario:** `demo_armatuvaca`
- **Contraseña:** `Armatuvaca2026!`

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Abrir `http://localhost:5173`.

---

## Pruebas Automatizadas

```bash
cd backend
pytest -v
```

---

## Ejemplos con `curl`

### 1. Obtener token JWT

```bash
curl -X POST http://127.0.0.1:8000/api/token/ \
  -H "Content-Type: application/json" \
  -d '{"username":"demo_armatuvaca","password":"Armatuvaca2026!"}'
```

### 2. Procesar pago (`POST /api/payment-tc/process`)

```bash
curl -X POST http://127.0.0.1:8000/api/payment-tc/process \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Idempotency-Key: pago-prueba-001" \
  -d '{
    "name": "Camilo",
    "surname": "Sabogal",
    "card_number": 4111111111111111,
    "card_cvv": 123,
    "total_value": 100000,
    "extra_description": "Aporte de prueba"
  }'
```
