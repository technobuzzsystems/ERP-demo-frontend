import { Component, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, switchMap, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { JobCardDetail, resolveInvoiceSubtotal } from '../../../job-card/models/job-card.model';
import { InvoicePrintComponent } from '../../components/invoice-print/invoice-print.component';
import { MergeJobCardsModalComponent } from '../../components/merge-job-cards-modal/merge-job-cards-modal.component';
import { INVOICING_TABS, InvoicingTab } from '../../constants/invoicing-workflow.config';
import { InvoiceDetail } from '../../models/invoice.model';
import { InvoicingWorkflowService } from '../../services/invoicing-workflow.service';

@Component({
  selector: 'app-invoicing-workflow',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, InvoicePrintComponent, MergeJobCardsModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .print-only { display: none; }
    @media print {
      .no-print { display: none !important; }
      .print-only { display: block !important; }
    }
  `],
  templateUrl: './invoicing-workflow.component.html',
  styleUrl: './invoicing-workflow.component.scss',
})
export class InvoicingWorkflowComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly workflowService = inject(InvoicingWorkflowService);
  private readonly notification = inject(NotificationService);
  private readonly destroy$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<void>();

  readonly tabs = INVOICING_TABS;

  activeTab = signal<InvoicingTab>('pending');
  jobCards = signal<any[]>([]);
  invoices = signal<InvoiceDetail[]>([]);
  loading = signal(false);
  actionLoading = signal(false);
  total = signal(0);
  page = signal(1);
  limit = signal(25);
  limitOptions = [5, 10, 25, 50];
  Math = Math;

  onLimitChange(newLimit: number | string): void {
    this.limit.set(Number(newLimit));
    this.page.set(1);
    this.reload$.next();
  }
  totalPages = signal(1);
  searchQuery = '';

  showInvoiceDialog = signal(false);
  showInvoiceView = signal(false);
  showMergeModal = signal(false);
  invoiceTargetJob = signal<JobCardDetail | null>(null);
  displayedInvoice = signal<InvoiceDetail | null>(null);
  invoiceIsDraft = signal(false);
  invoiceSubtotal = 0;
  invoiceType = 'Tax Invoice';
  taxRatePct = 18;

  ngOnInit(): void {
    const initialTab = this.route.snapshot.data['invoicingTab'] as InvoicingTab | undefined;
    if (initialTab) {
      this.activeTab.set(initialTab);
    }

    this.reload$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          if (this.activeTab() === 'pending') {
            return this.workflowService.getJobs(this.buildQueryParams());
          }
          return this.workflowService.listInvoices(this.buildQueryParams());
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res: any) => {
          if (this.activeTab() === 'pending') {
            this.jobCards.set(res.jobCards ?? []);
          } else {
            this.invoices.set(res.invoices ?? []);
          }
          this.total.set(res.total ?? 0);
          this.page.set(res.page ?? 1);
          this.limit.set(res.limit ?? 12);
          this.totalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 25))));
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.notification.error(
            this.activeTab() === 'pending'
              ? 'Failed to load invoicing jobs.'
              : 'Failed to load invoices.'
          );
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
        const invoicingTab = data['invoicingTab'] as InvoicingTab | undefined;
        if (invoicingTab && invoicingTab !== this.activeTab()) {
          this.activeTab.set(invoicingTab);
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
    return this.auth.hasPermission('production.invoicing.manage');
  }

  pageTitle(): string {
    return this.tabConfig(this.activeTab())?.label ?? 'Invoicing';
  }

  pageSubtitle(): string {
    return this.tabConfig(this.activeTab())?.subtitle ?? '';
  }

  emptyMessage(): string {
    return this.tabConfig(this.activeTab())?.emptyMessage ?? 'No records found.';
  }

  searchPlaceholder(): string {
    return this.tabConfig(this.activeTab())?.searchPlaceholder ?? 'Search...';
  }

  countLabel(): string {
    return this.tabConfig(this.activeTab())?.countLabel ?? 'Items';
  }

  tabConfig(tab: InvoicingTab) {
    return this.tabs.find((item) => item.key === tab);
  }

  currentRoute(): string {
    return this.router.url.split('?')[0];
  }

  onSearchChange(): void {
    this.search$.next();
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.reload$.next();
  }

  openInvoiceDialog(job: any): void {
    this.actionLoading.set(true);
    this.workflowService.getJobDetail(job.id).subscribe({
      next: (detail) => {
        this.actionLoading.set(false);
        this.invoiceTargetJob.set(detail);
        this.invoiceSubtotal = resolveInvoiceSubtotal(detail);
        this.invoiceType = 'Tax Invoice';
        this.taxRatePct = 18;
        this.showInvoiceDialog.set(true);
      },
      error: () => {
        this.actionLoading.set(false);
        this.notification.error('Failed to load job details for invoice.');
      },
    });
  }

  previewInvoiceForJob(job: any): void {
    this.actionLoading.set(true);
    this.workflowService.getJobDetail(job.id).subscribe({
      next: (detail) => {
        this.actionLoading.set(false);
        this.displayedInvoice.set(this.buildDraftInvoice(detail));
        this.invoiceIsDraft.set(true);
        this.showInvoiceView.set(true);
      },
      error: () => {
        this.actionLoading.set(false);
        this.notification.error('Failed to load job details for invoice preview.');
      },
    });
  }

  previewDraftFromDialog(): void {
    const job = this.invoiceTargetJob();
    if (!job) return;
    this.displayedInvoice.set(this.buildDraftInvoice(job));
    this.invoiceIsDraft.set(true);
    this.showInvoiceView.set(true);
  }

  viewInvoice(invoiceId: number): void {
    this.actionLoading.set(true);
    this.workflowService.getInvoice(invoiceId).subscribe({
      next: (invoice) => {
        this.actionLoading.set(false);
        this.displayedInvoice.set(invoice);
        this.invoiceIsDraft.set(false);
        this.showInvoiceView.set(true);
      },
      error: () => {
        this.actionLoading.set(false);
        this.notification.error('Failed to load invoice.');
      },
    });
  }

  closeInvoiceDialog(): void {
    this.showInvoiceDialog.set(false);
    this.invoiceTargetJob.set(null);
  }

  closeInvoiceView(): void {
    this.showInvoiceView.set(false);
    this.displayedInvoice.set(null);
    this.invoiceIsDraft.set(false);
  }

  estimatedTax(): number {
    return (this.invoiceSubtotal * this.taxRatePct) / 100;
  }

  estimatedTotal(): number {
    return this.invoiceSubtotal + this.estimatedTax();
  }

  draftInvoicePreview(): InvoiceDetail | null {
    const job = this.invoiceTargetJob();
    if (!job) return null;
    return this.buildDraftInvoice(job);
  }

  submitInvoice(): void {
    const job = this.invoiceTargetJob();
    if (!job?.id || !job.customer_id) return;

    if (this.invoiceSubtotal <= 0) {
      this.notification.error('Invoice subtotal must be greater than zero.');
      return;
    }

    this.actionLoading.set(true);
    this.workflowService.createInvoice({
      job_card_id: job.id,
      customer_id: job.customer_id,
      invoice_type: this.invoiceType,
      subtotal: this.invoiceSubtotal,
      tax_rate_pct: this.taxRatePct,
    }).subscribe({
      next: (invoice) => {
        this.actionLoading.set(false);
        this.closeInvoiceDialog();
        this.notification.success(
          `Invoice ${invoice.invoice_number} created. Job ${job.job_number} moved to Dispatch.`
        );
        this.workflowService.getInvoice(invoice.id!).subscribe({
          next: (fullInvoice) => {
            this.displayedInvoice.set(fullInvoice);
            this.invoiceIsDraft.set(false);
            this.showInvoiceView.set(true);
          },
        });
        this.reload$.next();
      },
      error: (err) => {
        this.actionLoading.set(false);
        this.notification.error(err?.error?.error || 'Failed to create invoice.');
      },
    });
  }

  printInvoice(): void {
    setTimeout(() => window.print(), 150);
  }

  openMergeModal(): void {
    this.showMergeModal.set(true);
  }

  closeMergeModal(): void {
    this.showMergeModal.set(false);
  }

  onMergedInvoiceCreated(invoice: InvoiceDetail): void {
    this.showMergeModal.set(false);
    this.displayedInvoice.set(invoice);
    this.invoiceIsDraft.set(false);
    this.showInvoiceView.set(true);
    this.reload$.next();
  }

  private buildDraftInvoice(job: JobCardDetail): InvoiceDetail {
    const subtotal = this.showInvoiceDialog()
      ? this.invoiceSubtotal
      : resolveInvoiceSubtotal(job);
    const taxRate = this.showInvoiceDialog() ? this.taxRatePct : 18;
    const taxAmount = (subtotal * taxRate) / 100;
    const processes = job.processes || [];

    return {
      invoice_number: 'DRAFT',
      invoice_type: this.showInvoiceDialog() ? this.invoiceType : 'Tax Invoice',
      subtotal,
      tax_rate_pct: taxRate,
      tax_amount: taxAmount,
      total_amount: subtotal + taxAmount,
      status: 'Draft',
      invoice_date: new Date().toISOString(),
      customer: job.customer
        ? {
          id: job.customer.id,
          name: job.customer.name,
          company_name: job.customer.company_name,
          mobile: job.customer.mobile,
          email: job.customer.email,
        }
        : null,
      jobCard: {
        id: job.id,
        job_number: job.job_number,
        job_date: job.job_date,
        material_name: job.material_name,
        thickness_mm: Number(job.thickness_mm),
        gas_type: job.gas_type,
        bending_required: job.bending_required,
        with_material: job.with_material,
        customer_challan_no: job.customer_challan_no,
        customer_po_no: job.customer_po_no,
        billing_date: job.billing_date,
        status: job.status,
        job_qty: processes.find((p) => p.particular === 'Job Qty')?.required_qty ?? null,
        bending_stroke: processes.find((p) => p.particular === 'Bending Stroke')?.required_qty ?? 0,
        welding_qty: processes.find((p) => p.particular === 'Welding Qty')?.required_qty ?? 0,
        buffing_qty: processes.find((p) => p.particular === 'Buffing Qty')?.required_qty ?? 0,
      },
    };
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
