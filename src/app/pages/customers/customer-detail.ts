import { Component, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, debounceTime, switchMap, takeUntil } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { InvoicePrintComponent } from '../../features/invoicing-workflow/components/invoice-print/invoice-print.component';
import { InvoiceDetail } from '../../features/invoicing-workflow/models/invoice.model';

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
  imports: [CommonModule, FormsModule, InvoicePrintComponent],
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
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div class="w-full max-w-4xl p-6 rounded-2xl bg-white border border-gray-200 shadow-xl flex flex-col max-h-[90vh]">
            <div class="flex items-center justify-between border-b border-gray-200 pb-3 mb-5 shrink-0">
              <div>
                <h3 class="font-bold text-lg text-emerald-600">Account Ledger: {{ customer()?.company_name }}</h3>
                <p class="text-xs text-gray-500">
                  Outstanding: ₹{{ customer()?.outstanding_amount | number:'1.2-2' }} · Contact: {{ customer()?.mobile }}
                </p>
              </div>
              <button type="button" (click)="closeLedger()" class="text-gray-400 hover:text-gray-800 p-2 rounded-lg hover:bg-gray-100 transition-colors">✕</button>
            </div>

            <div class="text-xs overflow-y-auto flex-1 pr-2">
              <div class="space-y-3 max-w-2xl mx-auto">
                <h4 class="font-bold text-gray-900 border-b border-gray-200 pb-1.5 flex justify-between sticky top-0 bg-white z-10 pt-1">
                  <span>Unpaid Invoices</span>
                  <span class="text-[10px] text-emerald-500 font-medium">Outstanding Debit</span>
                </h4>
                <div class="space-y-2">
                  @for (inv of ledgerInvoices(); track inv.id) {
                    <div (click)="openInvoice(inv.id)"
                         class="p-3 bg-gray-50 rounded-xl border border-gray-200 flex justify-between items-center cursor-pointer hover:border-emerald-300 hover:shadow-sm transition-all group">
                      <div>
                        <p class="font-semibold text-gray-900 group-hover:text-emerald-700">{{ inv.invoice_number }}</p>
                        <p class="text-[10px] text-gray-500">{{ inv.invoice_type }}</p>
                      </div>
                      <div class="text-right">
                        <p class="font-semibold text-gray-900">₹{{ inv.total_amount | number:'1.2-2' }}</p>
                        <span class="px-1.5 py-0.5 text-[8px] font-bold rounded mt-1 inline-block"
                              [ngClass]="{
                                'bg-emerald-100 text-emerald-700': inv.status === 'Paid',
                                'bg-amber-100 text-amber-700': inv.status === 'Partially Paid',
                                'bg-rose-100 text-rose-700': inv.status === 'Unpaid'
                              }">{{ inv.status }}</span>
                      </div>
                    </div>
                  }
                  @if (ledgerLoading()) {
                    <p class="text-gray-500 text-center py-4">Loading invoices...</p>
                  } @else if (!ledgerInvoices().length) {
                    <p class="text-gray-500 text-center py-4">No unpaid invoices.</p>
                  }
                </div>
                @if (ledgerInvoiceTotal() > 0) {
                  <div class="flex items-center justify-between pt-1 text-[10px] text-gray-500">
                    <span>{{ ledgerInvoiceTotal() }} invoices</span>
                    <div class="flex gap-1">
                      <button type="button" [disabled]="ledgerInvoicePage() <= 1 || ledgerLoading()" (click)="goLedgerInvoicePage(ledgerInvoicePage() - 1)"
                              class="px-2 py-1 border border-gray-200 rounded disabled:opacity-40 hover:bg-gray-100">Prev</button>
                      <span class="flex items-center px-1">{{ ledgerInvoicePage() }}/{{ ledgerInvoiceTotalPages() }}</span>
                      <button type="button" [disabled]="ledgerInvoicePage() >= ledgerInvoiceTotalPages() || ledgerLoading()" (click)="goLedgerInvoicePage(ledgerInvoicePage() + 1)"
                              class="px-2 py-1 border border-gray-200 rounded disabled:opacity-40 hover:bg-gray-100">Next</button>
                    </div>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>
      }

      @if (showInvoiceModal()) {
        <div class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div class="w-full max-w-5xl bg-gray-100 border border-gray-300 shadow-2xl rounded-2xl flex flex-col max-h-[95vh] overflow-hidden">
            <div class="bg-white px-5 py-4 border-b border-gray-200 flex items-center justify-between shrink-0">
              <h3 class="font-bold text-lg text-gray-900">Invoice Details</h3>
              <button type="button" (click)="closeInvoice()" class="text-gray-400 hover:text-gray-800 p-2 rounded-lg hover:bg-gray-100">✕</button>
            </div>
            <div class="flex flex-col lg:flex-row flex-1 overflow-hidden">
              <div class="flex-1 overflow-y-auto bg-gray-100 p-4 relative flex justify-center">
                @if (invoiceLoading()) {
                  <div class="absolute inset-0 flex items-center justify-center bg-gray-100/80 z-10">
                    <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
                  </div>
                }
                @if (selectedInvoice(); as inv) {
                  <div class="w-full origin-top transform scale-[0.85] sm:scale-90 md:scale-95 pb-20">
                    <app-invoice-print [invoice]="inv"></app-invoice-print>
                  </div>
                }
              </div>
              <div class="w-full lg:w-[350px] bg-white border-l border-gray-200 flex flex-col shrink-0">
                <div class="p-5 border-b border-gray-200 bg-gray-50/50 text-sm">
                  <p class="flex justify-between py-1 text-gray-600">
                    <span>Total:</span>
                    <span class="font-semibold">₹{{ selectedInvoice()?.total_amount | number:'1.2-2' }}</span>
                  </p>
                  <p class="flex justify-between py-1 text-gray-600">
                    <span>Status:</span>
                    <span class="font-semibold">{{ selectedInvoice()?.status }}</span>
                  </p>
                </div>
                @if (selectedInvoice()?.status !== 'Paid') {
                  <div class="p-5 flex-1 overflow-y-auto">
                    <h4 class="font-bold text-gray-900 mb-4">Record Payment</h4>
                    <form (ngSubmit)="submitPayment()" class="space-y-4 text-sm">
                      <div>
                        <label class="block text-gray-600 mb-1">Amount (₹)</label>
                        <input type="number" [(ngModel)]="paymentAmount" name="paymentAmount" required min="0.01" step="0.01"
                               class="w-full p-2.5 rounded-xl border border-gray-300 outline-none focus:border-emerald-500" />
                      </div>
                      <div>
                        <label class="block text-gray-600 mb-1">Payment Mode</label>
                        <select [(ngModel)]="paymentMode" name="paymentMode" class="w-full p-2.5 rounded-xl border border-gray-300 outline-none">
                          <option value="Cash">Cash</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                          <option value="UPI">UPI</option>
                          <option value="Cheque">Cheque</option>
                        </select>
                      </div>
                      <div>
                        <label class="block text-gray-600 mb-1">Reference (optional)</label>
                        <input type="text" [(ngModel)]="paymentReference" name="paymentReference"
                               class="w-full p-2.5 rounded-xl border border-gray-300 outline-none" />
                      </div>
                      <button type="submit" [disabled]="paymentSubmitting() || !paymentAmount"
                              class="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl font-bold">
                        {{ paymentSubmitting() ? 'Saving...' : 'Confirm Payment' }}
                      </button>
                    </form>
                  </div>
                } @else {
                  <div class="p-5 text-center text-emerald-600 font-semibold text-sm">Fully paid</div>
                }
              </div>
            </div>
          </div>
        </div>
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
  private customerId = 0;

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
  ledgerInvoices = signal<LedgerInvoice[]>([]);
  ledgerLoading = signal(false);
  ledgerInvoicePage = signal(1);
  ledgerInvoiceTotal = signal(0);
  ledgerInvoiceTotalPages = signal(1);
  readonly ledgerLimit = 10;

  selectedInvoice = signal<InvoiceDetail | null>(null);
  showInvoiceModal = signal(false);
  invoiceLoading = signal(false);
  paymentSubmitting = signal(false);
  paymentAmount: number | '' = '';
  paymentMode = 'Cash';
  paymentReference = '';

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
    this.ledgerInvoicePage.set(1);
    this.showLedgerModal.set(true);
    this.loadLedger();
  }

  closeLedger(): void {
    this.showLedgerModal.set(false);
    this.ledgerInvoices.set([]);
  }

  private loadLedger(): void {
    this.ledgerLoading.set(true);
    this.api.get<CustomerLedgerResponse>(`customers/${this.customerId}/ledger`, {
      invoice_page: this.ledgerInvoicePage(),
      limit: this.ledgerLimit,
      unpaid_only: 'true',
    }).subscribe({
      next: (res) => {
        this.ledgerInvoices.set(res.invoices ?? []);
        this.ledgerInvoiceTotal.set(res.pagination?.invoices?.total ?? 0);
        this.ledgerInvoiceTotalPages.set(res.pagination?.invoices?.totalPages ?? 1);
        this.ledgerLoading.set(false);
      },
      error: () => {
        this.ledgerLoading.set(false);
        this.notification.error('Failed to load ledger details.');
      },
    });
  }

  goLedgerInvoicePage(page: number): void {
    if (page < 1 || page > this.ledgerInvoiceTotalPages()) return;
    this.ledgerInvoicePage.set(page);
    this.loadLedger();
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
    this.showInvoiceModal.set(true);
    this.invoiceLoading.set(true);
    this.selectedInvoice.set(null);
    this.paymentAmount = '';
    this.paymentReference = '';

    this.api.get<InvoiceDetail>(`invoices/${invoiceId}`).subscribe({
      next: (inv) => {
        this.selectedInvoice.set(inv);
        this.paymentAmount = inv.status === 'Paid' ? '' : Number(inv.total_amount);
        this.invoiceLoading.set(false);
      },
      error: () => {
        this.notification.error('Failed to load invoice.');
        this.invoiceLoading.set(false);
        this.showInvoiceModal.set(false);
      },
    });
  }

  closeInvoice(): void {
    this.showInvoiceModal.set(false);
    this.selectedInvoice.set(null);
    this.paymentAmount = '';
    this.paymentReference = '';
  }

  submitPayment(): void {
    const inv = this.selectedInvoice();
    if (!inv || !this.paymentAmount) return;

    this.paymentSubmitting.set(true);
    this.api.post('payments', {
      invoice_id: inv.id,
      customer_id: this.customerId,
      amount: Number(this.paymentAmount),
      payment_mode: this.paymentMode,
      reference_no: this.paymentReference,
      payment_date: new Date().toISOString().split('T')[0],
    }).subscribe({
      next: () => {
        this.notification.success('Payment recorded successfully.');
        this.paymentSubmitting.set(false);
        this.closeInvoice();
        this.loadCustomer();
        this.loadRecentPayments();
        if (this.showLedgerModal()) {
          this.loadLedger();
        }
        if (this.activeTab() === 'invoices') {
          this.invoicesReload$.next();
        }
      },
      error: (err) => {
        this.notification.error(err?.error?.error || 'Failed to record payment.');
        this.paymentSubmitting.set(false);
      },
    });
  }

  formatDate(value?: string | null): string {
    if (!value) return 'N/A';
    return new Date(value).toLocaleDateString('en-IN');
  }
}
