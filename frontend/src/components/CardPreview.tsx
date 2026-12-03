import type { CardBrand } from '../types/payment';
import { formatCardDisplay } from '../utils/card';

interface CardPreviewProps {
  cardDigits: string;
  holderName: string;
  brand: CardBrand;
}

function BrandBadge({ brand }: { brand: CardBrand }) {
  if (brand === 'VISA') {
    return (
      <span className="inline-flex items-center rounded-md bg-white/95 px-2.5 py-1 text-xs font-extrabold tracking-wider text-[#1A1F71]">
        VISA
      </span>
    );
  }
  if (brand === 'MASTERCARD') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-white/95 px-2.5 py-1 text-xs font-bold text-[#1C1917]">
        <svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true">
          <circle cx="7" cy="6" r="5" fill="#EB001B" />
          <circle cx="13" cy="6" r="5" fill="#F79E1B" fillOpacity="0.9" />
        </svg>
        MASTERCARD
      </span>
    );
  }
  if (brand === 'DINERS') {
    return (
      <span className="inline-flex items-center rounded-md bg-white/95 px-2.5 py-1 text-xs font-bold tracking-wide text-[#004A97]">
        DINERS CLUB
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-stone-600 px-2.5 py-1 text-[11px] font-medium text-stone-300">
      TARJETA
    </span>
  );
}

export function CardPreview({ cardDigits, holderName, brand }: CardPreviewProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#1C1917] p-6 text-stone-100 shadow-lg">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg width="28" height="20" viewBox="0 0 28 20" fill="none" aria-hidden="true">
            <rect x="0.5" y="0.5" width="27" height="19" rx="3.5" fill="#D6B56E" stroke="#B69145" />
            <path d="M9 1V19M19 1V19M1 7H9M19 7H27M1 13H9M19 13H27" stroke="#8C6D2E" strokeWidth="1" />
          </svg>
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-400">
            Crédito
          </span>
        </div>
        <BrandBadge brand={brand} />
      </div>

      <p className="mt-8 font-mono text-lg font-semibold tracking-[0.18em] text-white sm:text-xl">
        {formatCardDisplay(cardDigits)}
      </p>

      <div className="mt-6 flex items-end justify-between gap-4">
        <div>
          <span className="block text-[10px] uppercase tracking-widest text-stone-400">Titular</span>
          <span className="mt-0.5 block text-sm font-semibold uppercase tracking-wide text-stone-100">
            {holderName.trim() || 'NOMBRE DEL PAGADOR'}
          </span>
        </div>
        <div className="text-right">
          <span className="block text-[10px] uppercase tracking-widest text-stone-400">Seguridad</span>
          <span className="mt-0.5 block font-mono text-xs text-orange-400">CVV protegido</span>
        </div>
      </div>
    </div>
  );
}
