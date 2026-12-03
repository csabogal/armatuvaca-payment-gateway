import { formatCurrency, previewCommission } from '../utils/card';

interface PaymentBreakdownCardProps {
  totalValue: number;
}

export function PaymentBreakdownCard({ totalValue }: PaymentBreakdownCardProps) {
  const { baseCommission, commissionIva, withholdingTax, comissionValue, netAmount } =
    previewCommission(totalValue);

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-6">
      <h2 className="text-sm font-bold uppercase tracking-wider text-stone-700">
        Desglose Tributario en Vivo
      </h2>
      <p className="mt-1 text-xs text-stone-500">
        Cálculo transparente antes de confirmar el pago (Colombia).
      </p>

      <dl className="mt-5 space-y-3 text-sm">
        <div className="flex items-center justify-between">
          <dt className="text-stone-600">Valor del aporte</dt>
          <dd className="font-mono font-semibold text-stone-900">{formatCurrency(totalValue)}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-stone-600">Comisión procesamiento (3.00%)</dt>
          <dd className="font-mono text-stone-800">{formatCurrency(baseCommission)}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-stone-600">IVA sobre comisión (19% s/ 3%)</dt>
          <dd className="font-mono text-stone-800">{formatCurrency(commissionIva)}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-stone-600">Retención en la fuente (1.50%)</dt>
          <dd className="font-mono text-stone-800">{formatCurrency(withholdingTax)}</dd>
        </div>
        <div className="flex items-center justify-between border-t border-stone-200 pt-3">
          <dt className="font-semibold text-stone-900">comission_value (5.07%)</dt>
          <dd className="font-mono font-bold text-[#EA580C]">{formatCurrency(comissionValue)}</dd>
        </div>
        <div className="flex items-center justify-between border-t border-stone-100 pt-2">
          <dt className="text-xs font-medium text-stone-500">Neto acreditado a la Vaca</dt>
          <dd className="font-mono text-xs font-semibold text-emerald-700">
            {formatCurrency(netAmount)}
          </dd>
        </div>
      </dl>
    </div>
  );
}
