import { Component, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, switchMap, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { InvoicePrintComponent } from '../../../invoicing-workflow/components/invoice-print/invoice-print.component';
import { ChallanPrintComponent } from '../../components/challan-print/challan-print.component';
import { InvoiceDetail } from '../../../invoicing-workflow/models/invoice.model';
import { DispatchWorkflowService } from '../../services/dispatch-workflow.service';
import {
  DISPATCH_TABS,
  DispatchTab,
  challanNumber,
  customerLabel,
  dispatchedDate,
  dispatchStatusLabel,
  invoiceAmount,
  invoiceDate,
  invoiceNumber,
} from '../../constants/dispatch-workflow.config';

@Component({
  selector: 'app-dispatch-workflow',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, InvoicePrintComponent, ChallanPrintComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .print-only { display: none; }
    @media print {
      .no-print { display: none !important; }
      .print-only { display: block !important; }
    }
  `],
  templateUrl: './dispatch-workflow.component.html',
  styleUrl: './dispatch-workflow.component.scss',
})
export class DispatchWorkflowComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly workflowService = inject(DispatchWorkflowService);
  private readonly notification = inject(NotificationService);
  private readonly destroy$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<void>();

  readonly tabs = DISPATCH_TABS;
  readonly customerLabel = customerLabel;
  readonly invoiceNumber = invoiceNumber;
  readonly invoiceDate = invoiceDate;
  readonly invoiceAmount = invoiceAmount;
  readonly challanNumber = challanNumber;
  readonly dispatchStatusLabel = dispatchStatusLabel;
  readonly dispatchedDate = dispatchedDate;

  activeTab = signal<DispatchTab>('ready_for_dispatch');
  jobCards = signal<any[]>([]);
  loading = signal(false);
  actionLoading = signal(false);
  total = signal(0);
  page = signal(1);
  limit = signal(10);
  totalPages = signal(1);
  searchQuery = '';

  showChallanDialog = signal(false);
  challanTargetJob = signal<any | null>(null);
  autoGenerateChallan = true;
  challanNumberInput = '';
  challanDate = new Date().toISOString().slice(0, 10);
  vehicleNumber = '';
  driverName = '';
  transporterName = '';
  lrNumber = '';
  challanRemarks = '';

  showInvoiceDialog = signal(false);
  invoiceTargetJob = signal<any | null>(null);
  displayedInvoice = signal<InvoiceDetail | null>(null);
  invoiceLoading = signal(false);
  invoiceDialogMode = signal<'view' | 'print'>('view');

  showChallanPrintDialog = signal(false);
  challanPrintTargetJob = signal<any | null>(null);

  ngOnInit(): void {
    const initialTab = this.route.snapshot.data['dispatchTab'] as DispatchTab | undefined;
    if (initialTab) {
      this.activeTab.set(initialTab);
    }

    this.reload$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          return this.workflowService.getJobs(this.activeTab(), this.buildQueryParams());
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res) => {
          this.jobCards.set(res.jobCards ?? []);
          this.total.set(res.total ?? 0);
          this.page.set(res.page ?? 1);
          this.limit.set(res.limit ?? 10);
          this.totalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 10))));
          this.loading.set(false);
        },
        error: (err: { error?: { error?: string } }) => {
          this.loading.set(false);
          this.notification.error(err?.error?.error || 'Failed to load dispatch jobs.');
        },
      });

    this.search$
      .pipe(debounceTime(300), takeUntil(this.destroy$))
      .subscribe(() => {
        this.page.set(1);
        this.reload$.next();
      });

    this.route.data
      .pipe(takeUntil(this.destroy$))
      .subscribe((data) => {
        const dispatchTab = data['dispatchTab'] as DispatchTab | undefined;
        if (dispatchTab && dispatchTab !== this.activeTab()) {
          this.activeTab.set(dispatchTab);
          this.page.set(1);
          this.searchQuery = '';
          this.reload$.next();
        }
      });

    this.reload$.next();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  canManage(): boolean {
    return this.auth.hasPermission('production.dispatch.manage');
  }

  pageTitle(): string {
    return this.tabConfig(this.activeTab())?.label ?? 'Dispatch';
  }

  pageSubtitle(): string {
    return this.tabConfig(this.activeTab())?.subtitle ?? '';
  }

  tabConfig(tab: DispatchTab) {
    return this.tabs.find((item) => item.key === tab);
  }

  currentRoute(): string {
    return this.router.url.split('?')[0];
  }

  onSearchChange(): void {
    this.search$.next();
  }

  onLimitChange(): void {
    this.page.set(1);
    this.reload$.next();
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.reload$.next();
  }

  openChallanDialog(job: any): void {
    this.challanTargetJob.set(job);
    this.autoGenerateChallan = true;
    this.challanNumberInput = '';
    this.challanDate = new Date().toISOString().slice(0, 10);
    this.vehicleNumber = '';
    this.driverName = '';
    this.transporterName = '';
    this.lrNumber = '';
    this.challanRemarks = '';
    this.showChallanDialog.set(true);
  }

  closeChallanDialog(): void {
    this.showChallanDialog.set(false);
    this.challanTargetJob.set(null);
  }

  saveChallan(): void {
    const job = this.challanTargetJob();
    if (!job) return;

    if (!this.autoGenerateChallan && !this.challanNumberInput.trim()) {
      this.notification.error('Enter a challan number or enable auto-generate.');
      return;
    }
    if (!this.challanDate || !this.vehicleNumber.trim() || !this.driverName.trim() || !this.transporterName.trim()) {
      this.notification.error('Please fill all required challan fields.');
      return;
    }

    this.actionLoading.set(true);
    this.workflowService.createChallan(job.id, {
      auto_generate_challan: this.autoGenerateChallan,
      challan_number: this.autoGenerateChallan ? undefined : this.challanNumberInput.trim(),
      challan_date: this.challanDate,
      vehicle_number: this.vehicleNumber.trim(),
      driver_name: this.driverName.trim(),
      transporter_name: this.transporterName.trim(),
      lr_number: this.lrNumber.trim() || null,
      remarks: this.challanRemarks.trim() || null,
    }).subscribe({
      next: () => {
        this.notification.success('Delivery challan saved. Job moved to Ready to Dispatch.');
        this.actionLoading.set(false);
        this.closeChallanDialog();
        this.reload$.next();
      },
      error: (err: { error?: { error?: string } }) => {
        this.actionLoading.set(false);
        this.notification.error(err?.error?.error || 'Failed to save challan.');
      },
    });
  }

  openInvoiceDialog(job: any, mode: 'view' | 'print'): void {
    const invoiceId = job?.tax_invoice_id || job?.taxInvoice?.id;
    if (!invoiceId) {
      this.notification.error('No invoice found for this job.');
      return;
    }

    this.invoiceTargetJob.set(job);
    this.invoiceDialogMode.set(mode);
    this.invoiceLoading.set(true);
    this.showInvoiceDialog.set(true);
    this.displayedInvoice.set(null);

    this.workflowService.getInvoice(invoiceId).subscribe({
      next: (invoice) => {
        this.displayedInvoice.set(invoice);
        this.invoiceLoading.set(false);
        if (mode === 'print') {
          setTimeout(() => this.printInvoice(), 300);
        }
      },
      error: () => {
        this.invoiceLoading.set(false);
        this.showInvoiceDialog.set(false);
        this.invoiceTargetJob.set(null);
        this.notification.error('Failed to load invoice.');
      },
    });
  }

  closeInvoiceDialog(): void {
    this.showInvoiceDialog.set(false);
    this.invoiceTargetJob.set(null);
    this.displayedInvoice.set(null);
    this.invoiceLoading.set(false);
  }

  openChallanPrintDialog(job: any): void {
    this.challanPrintTargetJob.set(job);
    this.showChallanPrintDialog.set(true);
    setTimeout(() => this.printActiveDialog('challan-print-area'), 300);
  }

  closeChallanPrintDialog(): void {
    this.showChallanPrintDialog.set(false);
    this.challanPrintTargetJob.set(null);
  }

  confirmMarkDispatched(job: any): void {
    if (!confirm('Are you sure you want to dispatch this job?')) return;

    this.actionLoading.set(true);
    this.workflowService.markDispatched(job.id).subscribe({
      next: () => {
        this.notification.success('Job marked as dispatched and moved to Completed.');
        this.actionLoading.set(false);
        this.reload$.next();
      },
      error: (err: { error?: { error?: string } }) => {
        this.actionLoading.set(false);
        this.notification.error(err?.error?.error || 'Failed to mark job as dispatched.');
      },
    });
  }

  printInvoice(): void {
    setTimeout(() => window.print(), 150);
  }

  printChallan(): void {
    this.printActiveDialog('challan-print-area');
  }

  private printActiveDialog(elementId: string): void {
    const element = document.getElementById(elementId);
    if (!element) return;

    const printWindow = window.open('', '_blank', 'width=800,height=600');
    if (!printWindow) {
      this.notification.error('Unable to open print window. Check popup blocker.');
      return;
    }

    printWindow.document.write(`
      <html>
        <head>
          <title>Print</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
            h1 { font-size: 20px; margin-bottom: 8px; }
            h2 { font-size: 16px; margin: 16px 0 8px; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; }
            td { padding: 6px 0; vertical-align: top; }
            .label { color: #555; width: 180px; }
            .value { font-weight: 600; }
            hr { border: none; border-top: 1px solid #ddd; margin: 16px 0; }
          </style>
        </head>
        <body>${element.innerHTML}</body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
  }

  private buildQueryParams(): Record<string, string | number> {
    const params: Record<string, string | number> = {
      page: this.page(),
      limit: this.limit(),
    };
    if (this.searchQuery.trim()) {
      params['search'] = this.searchQuery.trim();
    }
    return params;
  }
}
