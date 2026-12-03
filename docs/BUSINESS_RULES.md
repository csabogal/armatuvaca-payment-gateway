# Reglas de Negocio y Cálculos Financieros

## 1. Validación de Entrada (`POST /api/payment-tc/process`)

| Campo | Tipo JSON | Obligatorio | Regla |
|-------|-----------|-------------|-------|
| `name` | `string` | Sí | Texto no vacío |
| `surname` | `string` | Sí | Texto no vacío |
| `card_number` | `number` | Sí | Entero >= 16 dígitos; validación Luhn y franquicia (`VISA`, `MASTERCARD`, `DINERS`) |
| `card_cvv` | `number` | Sí | Entero de exactamente 3 dígitos (`100`–`999`, o 3 dígitos numéricos). Nunca se persiste |
| `total_value` | `number` | Sí | Numérico (`int`/`float`, no `bool` ni `str`), valor mínimo `1000` |
| `extra_description` | `string` | No | Texto opcional (por defecto vacío) |

## 2. Seguridad de Tarjeta

- El número de tarjeta se almacena únicamente enmascarado en la tabla `Payment`, conservando los últimos 4 dígitos y reemplazando los anteriores con `*` (ej. `************1111`).
- `card_cvv` se valida en memoria y nunca se almacena en base de datos ni se registra en logs.

## 3. Cálculo de `comission_value`

Todos los cálculos se ejecutan con `Decimal` y redondeo financiero `ROUND_HALF_UP` a 2 decimales:

1. **Comisión base (3%):** `base = total_value * 0.03`
2. **IVA sobre la comisión (19%, Colombia):** `iva = base * 0.19` (`0.57%` de `total_value`)
3. **Retención en la fuente por pago con tarjeta (1.5%):** conforme al artículo 1.3.2.1.8 del Decreto 1625 de 2016 en Colombia, `retefuente = total_value * 0.015`
4. **Total descuento (`comission_value`):** `base + iva + retefuente` (`5.07%` de `total_value`)

## 4. Idempotencia

- El endpoint soporta el header opcional `Idempotency-Key`.
- Si se recibe la misma llave con idéntico payload (`SHA-256`), retorna la transacción existente (`200 OK`) sin generar un nuevo cobro.
- Si se reutiliza la misma llave con un payload distinto, retorna `409 Conflict`.
