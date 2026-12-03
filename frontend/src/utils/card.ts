import type { CardBrand } from '../types/payment';

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function detectCardBrand(digits: string): CardBrand {
  if (!digits) return 'UNKNOWN';
  if (digits.startsWith('4')) return 'VISA';
  if (digits.length >= 2) {
    const prefix2 = Number(digits.slice(0, 2));
    if (prefix2 >= 51 && prefix2 <= 55) return 'MASTERCARD';
  }
  if (digits.length >= 4) {
    const prefix4 = Number(digits.slice(0, 4));
    if (prefix4 >= 2221 && prefix4 <= 2720) return 'MASTERCARD';
  }
  if (digits.length >= 3) {
    const prefix3 = Number(digits.slice(0, 3));
    if (prefix3 >= 300 && prefix3 <= 305) return 'DINERS';
  }
  if (digits.length >= 2 && ['36', '38', '39'].includes(digits.slice(0, 2))) {
    return 'DINERS';
  }
  return 'UNKNOWN';
}

export function passesLuhn(digits: string): boolean {
  if (digits.length < 16 || !/^\d+$/.test(digits)) return false;
  let total = 0;
  for (let i = digits.length - 1, alt = false; i >= 0; i--, alt = !alt) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    total += n;
  }
  return total % 10 === 0;
}

export function formatCardDisplay(digits: string): string {
  const padded = digits.padEnd(16, '•');
  return padded.replace(/(.{4})/g, '$1 ').trim();
}

export function formatCurrency(amount: number | string): string {
  const num = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(num)) return '$0';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function previewCommission(totalValue: number) {
  const safe = Number.isFinite(totalValue) && totalValue > 0 ? totalValue : 0;
  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const baseCommission = round2(safe * 0.03);
  const commissionIva = round2(baseCommission * 0.19);
  const withholdingTax = round2(safe * 0.015);
  const comissionValue = round2(baseCommission + commissionIva + withholdingTax);
  const netAmount = round2(safe - comissionValue);
  return { baseCommission, commissionIva, withholdingTax, comissionValue, netAmount };
}
