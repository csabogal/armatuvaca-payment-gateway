import type { PaymentRecord } from '../types/payment';
import { formatCurrency } from '../utils/card';

interface PaymentsHistoryProps {
  payments: PaymentRecord[];
}

export function PaymentsHistory({ payments }: PaymentsHistoryProps) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-stone-900">Aportes registrados en tabla Payment</h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Las tarjetas se almacenan únicamente enmascaradas (PCI-safe).
          </p>
        </div>
        <span className="rounded-full bg-stone-100 px-3 py-1 font-mono text-xs font-semibold text-stone-700">
          {payments.length} recientes
        </span>
      </div>

      {payments.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-stone-200 py-8 text-center text-sm text-stone-500">
          Aún no hay aportes registrados en esta sesión.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
              <tr>
                <th className="py-2.5 pr-4">Pagador</th>
                <th className="py-2.5 pr-4">Franquicia</th>
                <th className="py-2.5 pr-4">Tarjeta</th>
                <th className="py-2.5 pr-4 text-right">Aporte</th>
                <th className="py-2.5 pr-4 text-right">Comisión</th>
                <th className="py-2.5">Nota</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {payments.map((item) => (
                <tr key={item.id} className="hover:bg-stone-50/80">
                  <td className="py-3 pr-4 font-semibold text-stone-900">
                    {item.name} {item.surname}
                  </td>
                  <td className="py-3 pr-4">
                    <span className="rounded-md bg-orange-50 px-2 py-0.5 font-mono text-xs font-semibold text-[#C2410C]">
                      {item.card_brand}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-stone-700">{item.card_number}</td>
                  <td className="py-3 pr-4 text-right font-mono font-semibold text-stone-900">
                    {formatCurrency(item.total_value)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-xs font-semibold text-[#EA580C]">
                    {formatCurrency(item.comission_value)}
                  </td>
                  <td className="py-3 text-xs text-stone-600">{item.extra_description || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
