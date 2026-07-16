import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { JobCardDetail } from '../../job-card/models/job-card.model';
import { CreateInvoicePayload, InvoiceDetail, InvoiceListResponse } from '../models/invoice.model';

export interface InvoicingWorkflowResponse {
  total: number;
  page: number;
  limit: number;
  jobCards: any[];
}

@Injectable({ providedIn: 'root' })
export class InvoicingWorkflowService {
  private readonly api = inject(ApiService);

  getJobs(params: Record<string, string | number> = {}): Observable<InvoicingWorkflowResponse> {
    return this.api.get<InvoicingWorkflowResponse>('job-cards', {
      workflow_stage: 'invoicing',
      ...params,
    });
  }

  getJobDetail(id: number): Observable<JobCardDetail> {
    return this.api.get<JobCardDetail>(`job-cards/${id}`);
  }

  listInvoices(params: Record<string, string | number> = {}): Observable<InvoiceListResponse> {
    return this.api.get<InvoiceListResponse>('invoices', params);
  }

  getInvoice(id: number): Observable<InvoiceDetail> {
    return this.api.get<InvoiceDetail>(`invoices/${id}`);
  }

  createInvoice(payload: CreateInvoicePayload): Observable<InvoiceDetail> {
    return this.api.post<InvoiceDetail>('invoices', payload);
  }
}
