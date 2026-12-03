export type CardBrand = 'VISA' | 'MASTERCARD' | 'DINERS' | 'UNKNOWN';

export interface PaymentBreakdown {
  base_commission: string;
  commission_iva: string;
  withholding_tax: string;
  comission_value: string;
  net_amount: string;
}

export interface PaymentRecord {
  id: number;
  name: string;
  surname: string;
  card_number: string;
  card_brand: CardBrand;
  total_value: string;
  extra_description: string;
  comission_value: string;
  created_at: string;
  breakdown?: PaymentBreakdown;
  idempotent_replay?: boolean;
}

export interface PaymentListResponse {
  total_raised: string;
  count: number;
  results: PaymentRecord[];
}

export interface PaymentProcessPayload {
  name: string;
  surname: string;
  card_number: number;
  card_cvv: number;
  total_value: number;
  extra_description?: string;
}
