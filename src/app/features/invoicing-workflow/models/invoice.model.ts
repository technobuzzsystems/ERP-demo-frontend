export interface InvoiceCustomer {
  id: number;
  name: string;
  company_name: string;
  mobile: string;
  email?: string;
  gst_number?: string;
  address?: string;
}

export interface InvoiceJobCard {
  id: number;
  job_number: string;
  job_date?: string;
  material_name: string;
  thickness_mm: number;
  gas_type: string;
  bending_required: boolean;
  with_material: boolean;
  customer_challan_no?: string;
  customer_po_no?: string;
  billing_date?: string;
  status?: string;
  job_qty?: number | null;
  bending_stroke?: number;
  welding_qty?: number;
  buffing_qty?: number;
}

export interface InvoicePayment {
  id: number;
  payment_code: string;
  amount: number;
  payment_date: string;
  payment_mode: string;
  reference_no?: string;
  created_at?: string;
}

export interface InvoiceDetail {
  id?: number;
  job_card_id?: number;
  customer_id?: number;
  invoice_number: string;
  invoice_type: string;
  subtotal: number;
  tax_rate_pct: number;
  tax_amount: number;
  total_amount: number;
  paid_amount?: number;
  balance_due?: number;
  payments?: InvoicePayment[];
  status?: string;
  invoice_date?: string;
  created_at?: string;
  customer?: InvoiceCustomer | null;
  jobCard?: InvoiceJobCard | null;
}

export interface InvoiceListResponse {
  total: number;
  page: number;
  limit: number;
  invoices: InvoiceDetail[];
}

export interface CreateInvoicePayload {
  job_card_id: number;
  customer_id: number;
  invoice_type: string;
  subtotal: number;
  tax_rate_pct?: number;
}
