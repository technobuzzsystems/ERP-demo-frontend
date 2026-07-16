import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { InvoiceDetail } from '../../models/invoice.model';

@Component({
  selector: 'app-invoice-print',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './invoice-print.component.html',
  styleUrl: './invoice-print.component.scss',
})
export class InvoicePrintComponent {
  @Input({ required: true }) invoice!: InvoiceDetail;
  @Input() isDraft = false;

  displayDate(value?: string | null): string {
    if (!value) return 'N/A';
    return value.slice(0, 10);
  }

  serviceDescription(): string {
    const job = this.invoice.jobCard;
    if (!job) return 'Laser Cutting & Bending Services';
    const parts = [
      `Laser Cutting - ${job.material_name} ${job.thickness_mm}mm`,
      job.gas_type ? `Gas: ${job.gas_type}` : '',
      job.with_material ? 'With Material' : 'Without Material',
      job.bending_required ? 'Including Bending' : '',
    ].filter(Boolean);
    return parts.join(' | ');
  }

  halfTax(): number {
    return this.invoice.tax_amount / 2;
  }
}
