import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchPayments, obtainJwtToken, processCardPayment } from './api/payments';
import { CardPreview } from './components/CardPreview';
import { PaymentBreakdownCard } from './components/PaymentBreakdownCard';
import { PaymentsHistory } from './components/PaymentsHistory';
import type { PaymentRecord } from './types/payment';
import { detectCardBrand, formatCurrency, onlyDigits, passesLuhn } from './utils/card';

const GOAL_AMOUNT = 1000000;
const DEMO_USER = 'demo_armatuvaca';
const DEMO_PASS = 'Armatuvaca2026!';

function generateKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `vaca-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function App() {
  const [token, setToken] = useState<string>('');
  const [authStatus, setAuthStatus] = useState<'connecting' | 'authenticated' | 'error'>('connecting');
  const [authError, setAuthError] = useState<string>('');

  const [name, setName] = useState('Camilo');
  const [surname, setSurname] = useState('Sabogal');
  const [cardInput, setCardInput] = useState('4111111111111111');
  const [cvvInput, setCvvInput] = useState('123');
  const [totalInput, setTotalInput] = useState('100000');
  const [extraDescription, setExtraDescription] = useState('Aporte a la vaca de lanzamiento');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateKey());
  const [lastIdempotencyKey, setLastIdempotencyKey] = useState<string>('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [lastReceipt, setLastReceipt] = useState<PaymentRecord | null>(null);
  const [history, setHistory] = useState<PaymentRecord[]>([]);
  const [totalRaised, setTotalRaised] = useState<number>(0);

  const cardDigits = useMemo(() => onlyDigits(cardInput).slice(0, 19), [cardInput]);
  const cardBrand = useMemo(() => detectCardBrand(cardDigits), [cardDigits]);
  const isLuhnValid = useMemo(() => passesLuhn(cardDigits), [cardDigits]);
  const numericTotal = useMemo(() => Number(totalInput) || 0, [totalInput]);

  const loadHistory = useCallback(async (jwt: string) => {
    const data = await fetchPayments(jwt);
    setHistory(data.results);
    setTotalRaised(Number(data.total_raised) || 0);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const jwt = await obtainJwtToken(DEMO_USER, DEMO_PASS);
        if (!active) return;
        setToken(jwt);
        setAuthStatus('authenticated');
        await loadHistory(jwt);
      } catch (err) {
        if (!active) return;
        setAuthStatus('error');
        setAuthError(err instanceof Error ? err.message : 'Error al conectar con la API');
      }
    })();
    return () => {
      active = false;
    };
  }, [loadHistory]);

  const progressPct = Math.min(100, Math.round((totalRaised / GOAL_AMOUNT) * 100));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError('');

    if (!token) {
      setSubmitError('Sin sesión JWT activa. Verifica que el backend Django esté corriendo.');
      return;
    }

    const cvvDigits = onlyDigits(cvvInput);
    if (cardDigits.length < 16) {
      setSubmitError('El número de tarjeta debe tener mínimo 16 dígitos.');
      return;
    }
    if (cvvDigits.length !== 3) {
      setSubmitError('El CVV debe tener exactamente 3 dígitos.');
      return;
    }
    if (numericTotal < 1000) {
      setSubmitError('El valor mínimo del aporte es $1.000.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await processCardPayment(
        token,
        {
          name: name.trim(),
          surname: surname.trim(),
          card_number: Number(cardDigits),
          card_cvv: Number(cvvDigits),
          total_value: numericTotal,
          extra_description: extraDescription.trim(),
        },
        idempotencyKey,
      );
      setLastReceipt(result);
      await loadHistory(token);
      if (!result.idempotent_replay) {
        setLastIdempotencyKey(idempotencyKey);
        setIdempotencyKey(generateKey());
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Error al procesar el pago.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetrySameKey() {
    if (!lastReceipt || !token || !lastIdempotencyKey) return;
    setSubmitError('');
    setSubmitting(true);
    try {
      const result = await processCardPayment(
        token,
        {
          name: lastReceipt.name,
          surname: lastReceipt.surname,
          card_number: Number(cardDigits),
          card_cvv: Number(cvvInput),
          total_value: Number(lastReceipt.total_value),
          extra_description: lastReceipt.extra_description,
        },
        lastIdempotencyKey,
      );
      setLastReceipt(result);
      await loadHistory(token);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Error en reintento idempotente.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillTestCard() {
    setCardInput('4111111111111111');
    setCvvInput('123');
    setTotalInput('100000');
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EA580C] font-extrabold text-white">
              A
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-stone-900">
                Armatuvaca
              </span>
              <span className="block text-xs text-stone-500">
                Pasarela de Aportes con Tarjeta de Crédito
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/api/docs/"
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              Swagger API
            </a>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                authStatus === 'authenticated'
                  ? 'bg-emerald-50 text-emerald-800'
                  : authStatus === 'error'
                    ? 'bg-red-50 text-red-700'
                    : 'bg-amber-50 text-amber-800'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  authStatus === 'authenticated'
                    ? 'bg-emerald-500'
                    : authStatus === 'error'
                      ? 'bg-red-500'
                      : 'bg-amber-500'
                }`}
              />
              {authStatus === 'authenticated'
                ? 'JWT Activo'
                : authStatus === 'error'
                  ? 'API desconectada'
                  : 'Autenticando...'}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {/* Banner de progreso de la Vaca */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#EA580C]">
                Vaca Activa
              </span>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-stone-900">
                Fondo de Celebración &amp; Lanzamiento
              </h1>
            </div>
            <div className="text-right">
              <span className="font-mono text-2xl font-bold text-stone-900">
                {formatCurrency(totalRaised)}
              </span>
              <span className="block text-xs text-stone-500">
                de {formatCurrency(GOAL_AMOUNT)} ({progressPct}%)
              </span>
            </div>
          </div>
          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-[#EA580C] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {authError && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {authError} — Asegúrate de ejecutar <code>python manage.py ensure_demo_user</code> y levantar Django en el puerto 8000.
            </p>
          )}
        </section>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Columna izquierda: Formulario de pago */}
          <section className="rounded-2xl border border-stone-200 bg-white p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-stone-900">Datos del Aporte</h2>
                <p className="text-xs text-stone-500">
                  Validación estricta de tipos, Luhn y máscara PCI en servidor.
                </p>
              </div>
              <button
                type="button"
                onClick={fillTestCard}
                className="cursor-pointer rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-[#C2410C] hover:bg-orange-100"
              >
                Usar tarjeta de prueba
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="block text-xs font-semibold text-stone-700">
                    Nombre
                  </label>
                  <input
                    id="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="surname" className="block text-xs font-semibold text-stone-700">
                    Apellido
                  </label>
                  <input
                    id="surname"
                    type="text"
                    required
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="card_number" className="block text-xs font-semibold text-stone-700">
                    Número de tarjeta (mín. 16 dígitos)
                  </label>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      cardDigits.length >= 16
                        ? isLuhnValid && cardBrand !== 'UNKNOWN'
                          ? 'text-emerald-700'
                          : 'text-red-600'
                        : 'text-stone-400'
                    }`}
                  >
                    {cardDigits.length}/16+ · {cardBrand}
                  </span>
                </div>
                <input
                  id="card_number"
                  type="text"
                  inputMode="numeric"
                  required
                  value={cardInput}
                  onChange={(e) => setCardInput(onlyDigits(e.target.value).slice(0, 19))}
                  placeholder="4111111111111111"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-orange-500/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="card_cvv" className="block text-xs font-semibold text-stone-700">
                    CVV (3 dígitos)
                  </label>
                  <input
                    id="card_cvv"
                    type="password"
                    inputMode="numeric"
                    maxLength={3}
                    required
                    value={cvvInput}
                    onChange={(e) => setCvvInput(onlyDigits(e.target.value).slice(0, 3))}
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="total_value" className="block text-xs font-semibold text-stone-700">
                    Valor a pagar (mín. $1.000)
                  </label>
                  <input
                    id="total_value"
                    type="number"
                    min={1000}
                    step="0.01"
                    required
                    value={totalInput}
                    onChange={(e) => setTotalInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="extra_description" className="block text-xs font-semibold text-stone-700">
                  Descripción adicional (opcional)
                </label>
                <input
                  id="extra_description"
                  type="text"
                  value={extraDescription}
                  onChange={(e) => setExtraDescription(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-orange-500/20"
                />
              </div>

              <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-stone-600">
                <span className="font-semibold text-stone-800">Idempotency-Key:</span>{' '}
                <code className="font-mono text-[11px]">{idempotencyKey}</code>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
                >
                  {submitError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting || authStatus !== 'authenticated'}
                  className="cursor-pointer rounded-xl bg-[#EA580C] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? 'Procesando aporte...' : `Pagar ${formatCurrency(numericTotal)}`}
                </button>
                {lastReceipt && (
                  <button
                    type="button"
                    onClick={handleRetrySameKey}
                    disabled={submitting}
                    className="cursor-pointer rounded-xl border border-stone-300 bg-white px-4 py-3 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    Probar replay idempotente
                  </button>
                )}
              </div>
            </form>
          </section>

          {/* Columna derecha: Tarjeta interactiva, desglose y comprobante */}
          <aside className="space-y-6 lg:col-span-5">
            <CardPreview
              cardDigits={cardDigits}
              holderName={`${name} ${surname}`}
              brand={cardBrand}
            />

            <PaymentBreakdownCard totalValue={numericTotal} />

            {lastReceipt && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    {lastReceipt.idempotent_replay ? 'Replay Idempotente (200 OK)' : 'Pago Aprobado (201 Created)'}
                  </span>
                  <span className="font-mono text-xs font-semibold text-emerald-700">
                    #{lastReceipt.id}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-stone-900">
                  {lastReceipt.name} {lastReceipt.surname} · {lastReceipt.card_brand}
                </p>
                <p className="mt-1 font-mono text-xs text-stone-700">
                  Tarjeta guardada: <strong>{lastReceipt.card_number}</strong>
                </p>
                <p className="mt-1 font-mono text-xs text-stone-700">
                  comission_value: <strong>{formatCurrency(lastReceipt.comission_value)}</strong>
                </p>
              </div>
            )}
          </aside>
        </div>

        <PaymentsHistory payments={history} />
      </main>
    </div>
  );
}
