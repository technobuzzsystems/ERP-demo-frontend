import { Component, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, debounceTime, switchMap, takeUntil } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { CustomerLedgerModalComponent } from '../../shared/components/customer-ledger-modal/customer-ledger-modal.component';
import { InvoiceDetailsModalComponent } from '../../shared/components/invoice-details-modal/invoice-details-modal.component';

interface CustomerDetail {
  id: number;
  customer_code: string;
  name: string;
  company_name: string;
  contact_person?: string;
  mobile: string;
  email?: string;
  gst_number?: string;
  address?: string;
  outstanding_amount: number;
  unit_rate?: number | null;
  created_at?: string;
}

interface CustomerJob {
  id: number;
  job_number: string;
  status: string;
  material_name: string;
  thickness_mm: number;
  job_date?: string;
  job_qty?: number | null;
  billing_date?: string;
  date_of_dispatch?: string;
  created_at?: string;
}

interface CustomerJobsResponse {
  customer_id: number;
  total: number;
  page: number;
  limit: number;
  jobCards: CustomerJob[];
}

interface LedgerInvoice {
  id: number;
  invoice_number: string;
  invoice_type: string;
  total_amount: number;
  status: string;
}

interface LedgerPayment {
  id: number;
  payment_code?: string;
  amount: number;
  payment_mode: string;
  reference_no?: string;
  payment_date?: string;
}

interface CustomerLedgerResponse {
  invoices: LedgerInvoice[];
  payments: LedgerPayment[];
  pagination?: {
    invoices: { total: number; page: number; limit: number; totalPages: number };
    payments: { total: number; page: number; limit: number; totalPages: number };
  };
}

type CustomerTab = 'info' | 'jobs' | 'invoices';

@Component({
  selector: 'app-customer-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, CustomerLedgerModalComponent, InvoiceDetailsModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <button type="button" (click)="goBack()"
                  class="text-xs text-gray-500 hover:text-gray-900 flex items-center gap-1 mb-2">
            ← Back to Customers
          </button>
          <h2 class="text-xl font-bold">{{ customer()?.company_name || 'Customer Details' }}</h2>
          <p class="text-xs text-gray-500">{{ customer()?.customer_code }} · Contact: {{ customer()?.name }}</p>
        </div>
        @if (customer()) {
          <div class="flex flex-wrap items-center gap-3 self-start">
            <div class="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs">
              <span class="text-gray-500">Outstanding:</span>
              <span class="font-bold text-amber-700 ml-1">₹{{ customer()?.outstanding_amount | number:'1.2-2' }}</span>
            </div>
            <button type="button" (click)="openLedger()"
                    class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm shadow-emerald-600/20 flex items-center gap-2 transition-colors">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
              View Ledger
            </button>
          </div>
        }
      </div>

      @if (loadingCustomer()) {
        <div class="py-16 text-center text-gray-500 text-sm">Loading customer...</div>
      } @else if (!customer()) {
        <div class="py-16 text-center text-gray-500 text-sm rounded-2xl bg-white border border-gray-200 shadow-sm">
          Customer not found.
        </div>
      } @else {
        <div class="rounded-2xl bg-white border border-gray-200 shadow-sm overflow-hidden">
          <div class="flex flex-wrap gap-1 p-2 border-b border-gray-200 bg-gray-50/80">
            @for (tab of tabs; track tab.key) {
              <button type="button" (click)="setActiveTab(tab.key)"
                      class="px-4 py-2 rounded-lg text-xs font-semibold transition-colors"
                      [ngClass]="activeTab() === tab.key
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-gray-600 hover:bg-white hover:text-gray-900'">
                {{ tab.label }}
              </button>
            }
          </div>

          <div class="p-6">
            @if (activeTab() === 'info') {
              <div class="max-w-2xl space-y-4">
                <h3 class="font-bold text-sm border-b border-gray-200 pb-3">Customer Information</h3>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div><span class="text-gray-500 block mb-0.5">Company</span><span class="font-semibold text-gray-900">{{ customer()?.company_name }}</span></div>
                  <div><span class="text-gray-500 block mb-0.5">Contact Person</span><span class="font-semibold text-gray-900">{{ customer()?.name }}</span></div>
                  <div><span class="text-gray-500 block mb-0.5">Mobile</span><span class="font-semibold text-gray-900">{{ customer()?.mobile }}</span></div>
                  <div><span class="text-gray-500 block mb-0.5">Email</span><span class="font-semibold text-gray-900">{{ customer()?.email || 'N/A' }}</span></div>
                  <div><span class="text-gray-500 block mb-0.5">GST Number</span><span class="font-semibold text-gray-900 font-mono">{{ customer()?.gst_number || 'N/A' }}</span></div>
                  <div class="sm:col-span-2"><span class="text-gray-500 block mb-0.5">Address</span><span class="font-semibold text-gray-900">{{ customer()?.address || 'N/A' }}</span></div>
                </div>

                @if (canManageCustomerRate()) {
                  <div class="pt-4 border-t border-gray-200">
                    <span class="text-gray-500 block mb-1 text-xs">Unit Rate (₹ per part)</span>
                    <div class="flex items-center gap-2">
                      <input type="number" min="0.01" step="0.01" [(ngModel)]="editUnitRate"
                             placeholder="Not set"
                             class="flex-1 max-w-xs px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 text-sm font-semibold" />
                      <button type="button" (click)="saveCustomerRate()" [disabled]="savingRate()"
                              class="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50">
                        {{ savingRate() ? 'Saving...' : 'Save Rate' }}
                      </button>
                    </div>
                    <p class="text-[10px] text-gray-500 mt-1">When set, jobs skip manual charge entry after QC.</p>
                  </div>
                }

                @if (payments().length) {
                  <div class="pt-4 border-t border-gray-200">
                    <h4 class="font-bold text-sm mb-3">Recent Payments</h4>
                    <div class="space-y-2">
                      @for (pay of payments(); track pay.id) {
                        <div class="flex justify-between items-center p-3 rounded-xl border border-gray-100 bg-gray-50 text-xs">
                          <div>
                            <p class="font-semibold text-gray-900">₹{{ pay.amount | number:'1.2-2' }}</p>
                            <p class="text-gray-500">{{ pay.payment_mode }} · {{ pay.reference_no || 'No ref' }}</p>
                          </div>
                          <span class="text-gray-500">{{ formatDate(pay.payment_date) }}</span>
                        </div>
                      }
                    </div>
                  </div>
                }
              </div>
            }

            @if (activeTab() === 'jobs') {
              <div class="space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h3 class="font-bold text-sm">Job Cards</h3>
                    <p class="text-xs text-gray-500 mt-1">Click a job card to view full details.</p>
                  </div>
                  <span class="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 text-xs font-bold border border-emerald-500/20">
                    {{ jobsTotal() }} Jobs
                  </span>
                </div>

                <input type="text" [(ngModel)]="jobSearchQuery" (ngModelChange)="onJobSearchChange()"
                       placeholder="Search job number, material, status..."
                       class="w-full px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500" />

                @if (loadingJobs()) {
                  <div class="py-12 text-center text-gray-500 text-sm">Loading jobs...</div>
                } @else if (!jobs().length) {
                  <div class="py-12 text-center text-gray-500 text-sm">No job cards found.</div>
                } @else {
                  <div class="overflow-x-auto">
                    <table class="w-full text-left text-xs border-collapse min-w-[720px]">
                      <thead>
                        <tr class="text-gray-500 border-b border-gray-200">
                          <th class="py-3 px-3">Job Card No</th>
                          <th class="py-3 px-3">Date</th>
                          <th class="py-3 px-3">Material</th>
                          <th class="py-3 px-3">Qty</th>
                          <th class="py-3 px-3">Status</th>
                          <th class="py-3 px-3">Dispatch</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (job of jobs(); track job.id) {
                          <tr class="border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-all"
                              (click)="openJobCard(job.id)">
                            <td class="py-3 px-3 font-bold text-emerald-600">{{ job.job_number }}</td>
                            <td class="py-3 px-3 text-gray-700">{{ formatDate(job.job_date || job.created_at) }}</td>
                            <td class="py-3 px-3 text-gray-700">{{ job.material_name }} / {{ job.thickness_mm }}mm</td>
                            <td class="py-3 px-3 text-gray-700">{{ job.job_qty ?? '—' }}</td>
                            <td class="py-3 px-3">
                              <span class="px-2 py-0.5 text-[9px] font-bold uppercase rounded-lg border bg-gray-50 text-gray-700 border-gray-200">{{ job.status }}</span>
                            </td>
                            <td class="py-3 px-3 text-gray-700">{{ formatDate(job.date_of_dispatch) }}</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                  <div class="flex items-center justify-between pt-2 text-xs text-gray-500">
                    <span>Showing {{ jobs().length }} of {{ jobsTotal() }} jobs</span>
                    <div class="flex items-center gap-2">
                      <button type="button" [disabled]="jobsPage() <= 1 || loadingJobs()" (click)="goJobsPage(jobsPage() - 1)"
                              class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">Previous</button>
                      <span>Page {{ jobsPage() }} / {{ jobsTotalPages() }}</span>
                      <button type="button" [disabled]="jobsPage() >= jobsTotalPages() || loadingJobs()" (click)="goJobsPage(jobsPage() + 1)"
                              class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">Next</button>
                    </div>
                  </div>
                }
              </div>
            }

            @if (activeTab() === 'invoices') {
              <div class="space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h3 class="font-bold text-sm">Invoices</h3>
                    <p class="text-xs text-gray-500 mt-1">All tax and proforma invoices — paid and unpaid.</p>
                  </div>
                  <span class="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 text-xs font-bold border border-emerald-500/20">
                    {{ invoiceTotal() }} Invoices
                  </span>
                </div>

                @if (loadingInvoices()) {
                  <div class="py-12 text-center text-gray-500 text-sm">Loading invoices...</div>
                } @else if (!invoices().length) {
                  <div class="py-12 text-center text-gray-500 text-sm">No invoices for this customer.</div>
                } @else {
                  <div class="space-y-2">
                    @for (inv of invoices(); track inv.id) {
                      <div (click)="openInvoice(inv.id)"
                           class="p-4 rounded-xl border border-gray-200 bg-gray-50 flex justify-between items-center cursor-pointer hover:border-emerald-300 hover:shadow-sm transition-all group">
                        <div>
                          <p class="font-semibold text-gray-900 group-hover:text-emerald-700">{{ inv.invoice_number }}</p>
                          <p class="text-[10px] text-gray-500">{{ inv.invoice_type }}</p>
                        </div>
                        <div class="text-right">
                          <p class="font-semibold text-gray-900">₹{{ inv.total_amount | number:'1.2-2' }}</p>
                          <span class="px-2 py-0.5 text-[9px] font-bold rounded mt-1 inline-block"
                                [ngClass]="{
                                  'bg-emerald-100 text-emerald-700': inv.status === 'Paid',
                                  'bg-amber-100 text-amber-700': inv.status === 'Partially Paid',
                                  'bg-rose-100 text-rose-700': inv.status === 'Unpaid'
                                }">{{ inv.status }}</span>
                        </div>
                      </div>
                    }
                  </div>
                  <div class="flex items-center justify-between pt-2 text-xs text-gray-500">
                    <span>Showing {{ invoices().length }} of {{ invoiceTotal() }}</span>
                    <div class="flex items-center gap-2">
                      <button type="button" [disabled]="invoicePage() <= 1 || loadingInvoices()" (click)="goInvoicePage(invoicePage() - 1)"
                              class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">Previous</button>
                      <span>Page {{ invoicePage() }} / {{ invoiceTotalPages() }}</span>
                      <button type="button" [disabled]="invoicePage() >= invoiceTotalPages() || loadingInvoices()" (click)="goInvoicePage(invoicePage() + 1)"
                              class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">Next</button>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        </div>
      }

      @if (showLedgerModal()) {
        <app-customer-ledger-modal
          [customerId]="customerId"
          [customer]="customer()"
          (close)="closeLedger()"
          (viewInvoice)="openInvoice($event)"
          (paymentRecorded)="onLedgerPaymentRecorded()">
        </app-customer-ledger-modal>
      }

      @if (selectedInvoiceId()) {
        <app-invoice-details-modal
          [invoiceId]="selectedInvoiceId()"
          [customerId]="customerId"
          (close)="closeInvoice()"
          (paymentRecorded)="onInvoicePaymentRecorded()">
        </app-invoice-details-modal>
      }
    </div>
  `,
})
export class CustomerDetailComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly destroy$ = new Subject<void>();
  private readonly jobsReload$ = new Subject<void>();
  private readonly jobSearch$ = new Subject<void>();
  private readonly invoicesReload$ = new Subject<void>();
  customerId = 0;

  readonly tabs: { key: CustomerTab; label: string }[] = [
    { key: 'info', label: 'Customer Information' },
    { key: 'jobs', label: 'Job Cards' },
    { key: 'invoices', label: 'Invoices' },
  ];

  customer = signal<CustomerDetail | null>(null);
  jobs = signal<CustomerJob[]>([]);
  invoices = signal<LedgerInvoice[]>([]);
  payments = signal<LedgerPayment[]>([]);
  loadingCustomer = signal(true);
  loadingJobs = signal(false);
  loadingInvoices = signal(false);
  jobsTotal = signal(0);
  jobsPage = signal(1);
  jobsLimit = signal(10);
  jobsTotalPages = signal(1);
  invoiceTotal = signal(0);
  invoicePage = signal(1);
  invoiceLimit = signal(10);
  invoiceTotalPages = signal(1);
  jobSearchQuery = '';
  editUnitRate: number | null = null;
  savingRate = signal(false);
  activeTab = signal<CustomerTab>('info');

  showLedgerModal = signal(false);

  selectedInvoiceId = signal<number | null>(null);

  canManageCustomerRate(): boolean {
    return this.auth.hasPermission('customers.rate.manage');
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (!idParam) {
      this.loadingCustomer.set(false);
      return;
    }
    this.customerId = parseInt(idParam, 10);

    this.loadCustomer();
    this.setupJobsLoader();
    this.setupInvoicesLoader();
    this.loadRecentPayments();
    this.jobsReload$.next();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  setActiveTab(tab: CustomerTab): void {
    this.activeTab.set(tab);
    if (tab === 'invoices' && !this.invoices().length && !this.loadingInvoices()) {
      this.invoicesReload$.next();
    }
  }

  private loadCustomer(): void {
    this.api.get<CustomerDetail>(`customers/${this.customerId}`).subscribe({
      next: (customer) => {
        this.customer.set(customer);
        this.editUnitRate = customer.unit_rate != null ? Number(customer.unit_rate) : null;
        this.loadingCustomer.set(false);
      },
      error: () => {
        this.loadingCustomer.set(false);
        this.notification.error('Failed to load customer.');
      },
    });
  }

  private loadRecentPayments(): void {
    this.api.get<CustomerLedgerResponse>(`customers/${this.customerId}/ledger`, {
      payment_page: 1,
      invoice_page: 1,
      limit: 5,
    }).subscribe({
      next: (res) => this.payments.set(res.payments ?? []),
      error: () => {},
    });
  }

  private setupJobsLoader(): void {
    this.jobsReload$
      .pipe(
        switchMap(() => {
          this.loadingJobs.set(true);
          const params: Record<string, string | number> = {
            page: this.jobsPage(),
            limit: this.jobsLimit(),
          };
          if (this.jobSearchQuery.trim()) {
            params['search'] = this.jobSearchQuery.trim();
          }
          return this.api.get<CustomerJobsResponse>(`customers/${this.customerId}/jobs`, params);
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res) => {
          this.jobs.set(res.jobCards ?? []);
          this.jobsTotal.set(res.total ?? 0);
          this.jobsPage.set(res.page ?? 1);
          this.jobsTotalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 10))));
          this.loadingJobs.set(false);
        },
        error: () => {
          this.loadingJobs.set(false);
          this.notification.error('Failed to load customer jobs.');
        },
      });

    this.jobSearch$
      .pipe(debounceTime(300), takeUntil(this.destroy$))
      .subscribe(() => {
        this.jobsPage.set(1);
        this.jobsReload$.next();
      });
  }

  private setupInvoicesLoader(): void {
    this.invoicesReload$
      .pipe(
        switchMap(() => {
          this.loadingInvoices.set(true);
          return this.api.get<CustomerLedgerResponse>(`customers/${this.customerId}/ledger`, {
            invoice_page: this.invoicePage(),
            payment_page: 1,
            limit: this.invoiceLimit(),
          });
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res) => {
          this.invoices.set(res.invoices ?? []);
          this.invoiceTotal.set(res.pagination?.invoices?.total ?? 0);
          this.invoicePage.set(res.pagination?.invoices?.page ?? 1);
          this.invoiceTotalPages.set(res.pagination?.invoices?.totalPages ?? 1);
          this.loadingInvoices.set(false);
        },
        error: () => {
          this.loadingInvoices.set(false);
          this.notification.error('Failed to load invoices.');
        },
      });
  }

  goBack(): void {
    this.router.navigate(['/customers']);
  }

  openLedger(): void {
    this.showLedgerModal.set(true);
  }

  closeLedger(): void {
    this.showLedgerModal.set(false);
  }

  onLedgerPaymentRecorded(): void {
    this.loadCustomer();
    this.loadRecentPayments();
    if (this.activeTab() === 'invoices') {
      this.invoicesReload$.next();
    }
  }

  saveCustomerRate(): void {
    const customer = this.customer();
    if (!customer?.id || !this.canManageCustomerRate()) return;

    this.savingRate.set(true);
    this.api.put<CustomerDetail>(`customers/${customer.id}`, {
      unit_rate: this.editUnitRate != null && !Number.isNaN(this.editUnitRate) ? this.editUnitRate : null,
    }).subscribe({
      next: (updated) => {
        this.customer.set(updated);
        this.editUnitRate = updated.unit_rate != null ? Number(updated.unit_rate) : null;
        this.savingRate.set(false);
        this.notification.success('Customer rate saved.');
      },
      error: (err) => {
        this.savingRate.set(false);
        this.notification.error(err?.error?.error || 'Failed to save customer rate.');
      },
    });
  }

  openJobCard(jobId: number): void {
    const returnTo = `/customers/${this.customerId}`;
    if (this.auth.hasPermission('jobcards.create')) {
      this.router.navigate(['/job-cards', jobId], { queryParams: { returnTo } });
      return;
    }
    this.router.navigate(['/production/job-cards', jobId, 'view'], { queryParams: { returnTo } });
  }

  onJobSearchChange(): void {
    this.jobSearch$.next();
  }

  goJobsPage(page: number): void {
    if (page < 1 || page > this.jobsTotalPages()) return;
    this.jobsPage.set(page);
    this.jobsReload$.next();
  }

  goInvoicePage(page: number): void {
    if (page < 1 || page > this.invoiceTotalPages()) return;
    this.invoicePage.set(page);
    this.invoicesReload$.next();
  }

  openInvoice(invoiceId: number): void {
    this.selectedInvoiceId.set(invoiceId);
  }

  closeInvoice(): void {
    this.selectedInvoiceId.set(null);
  }

  onInvoicePaymentRecorded(): void {
    this.loadCustomer();
    this.loadRecentPayments();
    if (this.activeTab() === 'invoices') {
      this.invoicesReload$.next();
    }
  }

  formatDate(value?: string | null): string {
    if (!value) return 'N/A';
    return new Date(value).toLocaleDateString('en-IN');
  }
}
