import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  challanNumber,
  customerLabel,
  invoiceNumber,
} from '../../constants/dispatch-workflow.config';

export interface ChallanJobData {
  job_number?: string;
  challan_number?: string | null;
  our_bill_challan?: string | null;
  challan_date?: string | null;
  vehicle_number?: string | null;
  driver_name?: string | null;
  transporter_name?: string | null;
  lr_number?: string | null;
  challan_remarks?: string | null;
  customer?: { company_name?: string; name?: string } | null;
  taxInvoice?: { invoice_number?: string } | null;
  deliveryChallanInvoice?: { invoice_number?: string } | null;
}

@Component({
  selector: 'app-challan-print',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './challan-print.component.html',
  styleUrl: './challan-print.component.scss',
})
export class ChallanPrintComponent {
  @Input({ required: true }) job!: ChallanJobData;
  @Input() challanInvoiceNumber?: string | null;

  displayChallanNumber(): string {
    if (this.challanInvoiceNumber) return this.challanInvoiceNumber;
    return challanNumber(this.job);
  }

  displayCustomer(): string {
    return customerLabel(this.job);
  }

  displayInvoiceNumber(): string {
    return invoiceNumber(this.job);
  }
}
