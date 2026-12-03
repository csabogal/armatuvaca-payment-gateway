import type {
  PaymentListResponse,
  PaymentProcessPayload,
  PaymentRecord,
} from '../types/payment';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || '';

export async function obtainJwtToken(username: string, password: string): Promise<string> {
  const resp = await fetch(`${API_BASE}/api/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  if (!resp.ok) {
    throw new Error('Credenciales inválidas para obtener el token JWT.');
  }
  const data = (await resp.json()) as { access: string };
  return data.access;
}

export async function fetchPayments(token: string): Promise<PaymentListResponse> {
  const resp = await fetch(`${API_BASE}/api/payments/`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    throw new Error('No se pudo consultar el historial de aportes.');
  }
  return (await resp.json()) as PaymentListResponse;
}

export async function processCardPayment(
  token: string,
  payload: PaymentProcessPayload,
  idempotencyKey: string,
): Promise<PaymentRecord> {
  const resp = await fetch(`${API_BASE}/api/payment-tc/process`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(payload),
  });

  const data = await resp.json();
  if (!resp.ok) {
    const firstFieldError = data?.errors
      ? Object.entries(data.errors as Record<string, string[]>)
          .map(([field, msgs]) => `${field}: ${Array.isArray(msgs) ? msgs.join(', ') : String(msgs)}`)
          .join(' | ')
      : '';
    throw new Error(firstFieldError || data?.detail || 'No fue posible procesar el pago.');
  }

  return data as PaymentRecord;
}
