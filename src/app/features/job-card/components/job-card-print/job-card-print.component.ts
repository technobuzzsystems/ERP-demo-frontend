import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { JobCardDetail } from '../../models/job-card.model';

@Component({
  selector: 'app-job-card-print',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './job-card-print.component.html',
  styleUrl: './job-card-print.component.scss',
})
export class JobCardPrintComponent {
  @Input({ required: true }) jobCard!: JobCardDetail;

  getProcessQty(particular: string, field: 'required_qty' | 'actual_qty' = 'required_qty'): number | string {
    const process = this.jobCard.processes?.find((p) => p.particular === particular);
    if (!process) return field === 'actual_qty' ? '' : 0;
    return process[field] ?? (field === 'actual_qty' ? '' : 0);
  }

  getProcessRemark(particular: string): string {
    return this.jobCard.processes?.find((p) => p.particular === particular)?.remark || '---';
  }

  displayDate(value?: string | null): string {
    if (!value) return '';
    return value;
  }

  billDisplay(): string {
    if (this.jobCard.our_bill_challan) return this.jobCard.our_bill_challan;
    if (this.jobCard.bill_number) return this.jobCard.bill_number;
    if (this.jobCard.invoice_number) return this.jobCard.invoice_number;
    return 'N/A';
  }

  billDateDisplay(): string {
    return this.displayDate(this.jobCard.bill_date || this.jobCard.billing_date || this.jobCard.invoice_date) || 'N/A';
  }
}
