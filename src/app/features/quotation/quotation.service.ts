import { Injectable, inject } from '@angular/core';
import { ApiService } from '../../core/services/api.service';

export interface QuotationItem {
  id?: number;
  sr_no?: number;
  particular: string;
  quantity: number;
  unit: string;
  rate: number;
  amount?: number;
  report_filename?: string | null;
  material_weight_kg?: number | null;
  material_cost?: number | null;
  cutting_cost?: number | null;
  punch_cost?: number | null;
  bending_cost?: number | null;
}

export interface QuotationReportItem {
  sr_no: number;
  report_filename: string;
  status: 'Pending' | 'Processing' | 'Processed' | 'Failed';
  error?: string | null;
  particular?: string;
  quantity?: number;
  unit?: string;
  rate?: number;
  amount?: number;
  material_weight_kg?: number | null;
  material_cost?: number | null;
  cutting_cost?: number | null;
  punch_cost?: number | null;
  bending_cost?: number | null;
  total_job_cost?: number | null;
  warnings?: string[];
}

export interface Quotation {
  id: number;
  quotation_number: string;
  quotation_date: string;
  customer_id: number | null;
  inquiry_id?: number | null;
  customer_name: string;
  customer_address: string;
  customer_gst_number: string;
  status: string;
  payment_terms: string;
  notes: string;
  terms_and_conditions: string;
  extra_amount: number;
  taxable_amount: number;
  tax_rate_pct: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  round_off: number;
  grand_total: number;
  job_card_id?: number | null;
  job_number?: string | null;
  report_filename?: string;
  material_weight_kg?: number | null;
  material_cost?: number | null;
  cutting_cost?: number | null;
  punch_cost?: number | null;
  bending_cost?: number | null;
  items: QuotationItem[];
  reports?: QuotationReportItem[];
}

export interface JobCardOption {
  id: number;
  job_number: string;
  job_date?: string;
  status?: string;
  material_name?: string;
  thickness_mm?: number | null;
  customer_id: number;
  customer_name: string;
}

export interface ReportCalculation {
  job_card_id?: number | null;
  job_number?: string;
  customer_id: number | null;
  inquiry_id?: number | null;
  customer_name: string;
  customer_address: string;
  customer_gst_number: string;
  report_filename: string;
  particular: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
  material_weight_kg: number;
  material_cost: number;
  cutting_cost: number;
  punch_cost: number;
  bending_cost: number;
  total_job_cost: number;
  formulas?: Record<string, string | null>;
  warnings?: string[];
  items?: QuotationItem[];
  reports?: QuotationReportItem[];
}

export interface QuotationPayload {
  customer_id: number | null;
  inquiry_id?: number | null;
  quotation_date: string;
  customer_name: string;
  customer_address: string;
  customer_gst_number: string;
  payment_terms: string;
  notes: string;
  terms_and_conditions: string;
  extra_amount: number;
  report_filename?: string | null;
  material_weight_kg?: number | null;
  material_cost?: number | null;
  cutting_cost?: number | null;
  punch_cost?: number | null;
  bending_cost?: number | null;
  items: QuotationItem[];
}

@Injectable({ providedIn: 'root' })
export class QuotationService {
  private readonly api = inject(ApiService);

  searchJobCards(search: string) {
    return this.api.get<{ jobCards: JobCardOption[] }>('quotations/job-cards', { search });
  }

  calculate(
    customerId: number | null,
    file: File,
    options?: {
      bendingCost?: number;
      customerProvidesMaterial?: boolean;
      inquiryId?: number | null;
      cuttingRate?: number | string | null;
      materialName?: string | null;
      thicknessMm?: number | string | null;
    }
  ) {
    const body = new FormData();
    if (customerId != null) {
      body.append('customer_id', String(customerId));
    }
    if (options?.inquiryId != null) {
      body.append('inquiry_id', String(options.inquiryId));
    }
    if (options?.cuttingRate != null && options.cuttingRate !== '') {
      body.append('cutting_rate', String(options.cuttingRate));
    }
    if (options?.materialName != null && String(options.materialName).trim() !== '') {
      body.append('material_name', String(options.materialName).trim());
    }
    if (options?.thicknessMm != null && String(options.thicknessMm).trim() !== '') {
      body.append('thickness_mm', String(options.thicknessMm).trim());
    }
    body.append('bending_cost', String(options?.bendingCost || 0));
    body.append('customer_provides_material', options?.customerProvidesMaterial ? 'true' : 'false');
    body.append('file', file);
    return this.api.uploadFile<ReportCalculation>('quotations/calculate', body);
  }

  calculateMultiple(
    customerId: number | null,
    files: File[],
    options?: {
      bendingCost?: number;
      customerProvidesMaterial?: boolean;
      inquiryId?: number | null;
      cuttingRate?: number | string | null;
    }
  ) {
    const body = new FormData();
    if (customerId != null) {
      body.append('customer_id', String(customerId));
    }
    if (options?.inquiryId != null) {
      body.append('inquiry_id', String(options.inquiryId));
    }
    if (options?.cuttingRate != null && options.cuttingRate !== '') {
      body.append('cutting_rate', String(options.cuttingRate));
    }
    body.append('bending_cost', String(options?.bendingCost || 0));
    body.append('customer_provides_material', options?.customerProvidesMaterial ? 'true' : 'false');
    body.append('multi', 'true');
    files.forEach((f) => body.append('files', f));
    return this.api.uploadFile<ReportCalculation>('quotations/calculate', body);
  }

  createFromReport(fields: {
    customer_id: number | null;
    inquiry_id?: number | null;
    customer_name: string;
    customer_address: string;
    customer_gst_number: string;
    quotation_date: string;
    payment_terms: string;
    notes: string;
    terms_and_conditions: string;
    extra_amount: number;
    bending_cost: number;
    customer_provides_material: boolean;
    cutting_rate?: number | string | null;
    items?: QuotationItem[];
  }, filesOrFile: File | File[]) {
    const body = new FormData();
    if (fields.customer_id != null) {
      body.append('customer_id', String(fields.customer_id));
    }
    if (fields.inquiry_id != null) {
      body.append('inquiry_id', String(fields.inquiry_id));
    }
    if (fields.cutting_rate != null && fields.cutting_rate !== '') {
      body.append('cutting_rate', String(fields.cutting_rate));
    }
    body.append('customer_name', fields.customer_name || '');
    body.append('customer_address', fields.customer_address || '');
    body.append('customer_gst_number', fields.customer_gst_number || '');
    body.append('quotation_date', fields.quotation_date);
    body.append('payment_terms', fields.payment_terms || '');
    body.append('notes', fields.notes || '');
    body.append('terms_and_conditions', fields.terms_and_conditions || '');
    body.append('extra_amount', String(fields.extra_amount || 0));
    body.append('bending_cost', String(fields.bending_cost || 0));
    body.append('customer_provides_material', fields.customer_provides_material ? 'true' : 'false');
    if (fields.items && fields.items.length > 0) {
      body.append('items', JSON.stringify(fields.items));
    }
    const fileList = Array.isArray(filesOrFile) ? filesOrFile : (filesOrFile ? [filesOrFile] : []);
    if (fileList.length === 1) {
      body.append('file', fileList[0]);
    } else {
      fileList.forEach((f) => body.append('files', f));
    }
    return this.api.uploadFile<Quotation>('quotations/from-report', body);
  }

  list(params?: { search?: string; status?: string }) {
    return this.api.get<{ quotations: Quotation[] }>('quotations', params);
  }

  get(id: number) {
    return this.api.get<Quotation>(`quotations/${id}`);
  }

  defaults() {
    return this.api.get<{ payment_terms: string; terms_and_conditions: string; tax_rate_pct: number; materials?: string[] }>('quotations/defaults');
  }

  create(body: QuotationPayload) {
    return this.api.post<Quotation>('quotations', body);
  }

  update(id: number, body: QuotationPayload) {
    return this.api.put<Quotation>(`quotations/${id}`, body);
  }

  setStatus(id: number, status: string) {
    return this.api.patch<Quotation>(`quotations/${id}/status`, { status });
  }

  remove(id: number) {
    return this.api.delete<{ message: string }>(`quotations/${id}`);
  }
}
