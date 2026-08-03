import { Component, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, debounceTime, switchMap, takeUntil } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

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

@Component({
  selector: 'app-customer-detail',
  standalone: true,
  imports: [CommonModule, FormsModule],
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
        <button type="button" (click)="openLedger()"
                class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold self-start">
          View Ledger
        </button>
      </div>

      @if (loadingCustomer()) {
        <div class="py-16 text-center text-gray-500 text-sm">Loading customer...</div>
      } @else if (!customer()) {
        <div class="py-16 text-center text-gray-500 text-sm rounded-2xl bg-white border border-gray-200 shadow-sm">
          Customer not found.
        </div>
      } @else {
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div class="lg:col-span-1 p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
            <h3 class="font-bold text-sm border-b border-gray-200 pb-3">Customer Information</h3>
            <div class="space-y-3 text-xs">
              <div><span class="text-gray-500 block mb-0.5">Company</span><span class="font-semibold text-gray-900">{{ customer()?.company_name }}</span></div>
              <div><span class="text-gray-500 block mb-0.5">Contact Person</span><span class="font-semibold text-gray-900">{{ customer()?.name }}</span></div>
              <div><span class="text-gray-500 block mb-0.5">Mobile</span><span class="font-semibold text-gray-900">{{ customer()?.mobile }}</span></div>
              <div><span class="text-gray-500 block mb-0.5">Email</span><span class="font-semibold text-gray-900">{{ customer()?.email || 'N/A' }}</span></div>
              <div><span class="text-gray-500 block mb-0.5">GST Number</span><span class="font-semibold text-gray-900 font-mono">{{ customer()?.gst_number || 'N/A' }}</span></div>
              <div><span class="text-gray-500 block mb-0.5">Address</span><span class="font-semibold text-gray-900">{{ customer()?.address || 'N/A' }}</span></div>
              <div class="pt-2 border-t border-gray-200">
                <span class="text-gray-500 block mb-0.5">Outstanding Balance</span>
                <span class="font-bold text-lg" [class.text-amber-500]="(customer()?.outstanding_amount || 0) > 0">
                  ₹{{ customer()?.outstanding_amount | number:'1.2-2' }}
                </span>
              </div>
              <div class="pt-2 border-t border-gray-200">
                <span class="text-gray-500 block mb-0.5">Unit Rate (₹ per part)</span>
                @if (canManageCustomerRate()) {
                  <div class="flex items-center gap-2 mt-1">
                    <input type="number" min="0.01" step="0.01" [(ngModel)]="editUnitRate"
                           placeholder="Not set"
                           class="flex-1 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 text-sm font-semibold" />
                    <button type="button" (click)="saveCustomerRate()" [disabled]="savingRate()"
                            class="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50">
                      {{ savingRate() ? 'Saving...' : 'Save' }}
                    </button>
                  </div>
                  <p class="text-[10px] text-gray-500 mt-1">Jobs for this customer skip manual charge entry when a rate is set.</p>
                } @else {
                  <span class="font-semibold text-gray-900">
                    {{ customer()?.unit_rate != null ? ('₹' + (customer()?.unit_rate | number:'1.2-2')) : 'Not set' }}
                  </span>
                }
              </div>
            </div>
          </div>

          <div class="lg:col-span-2 p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 class="font-bold text-sm">Previous Job Cards</h3>
                <p class="text-xs text-gray-500 mt-1">Click a job card to view full details, files, and specifications.</p>
              </div>
              <span class="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 text-xs font-bold border border-emerald-500/20">
                {{ jobsTotal() }} Jobs
              </span>
            </div>

            <input type="text"
                   [(ngModel)]="jobSearchQuery"
                   (ngModelChange)="onJobSearchChange()"
                   placeholder="Search job number, material, status..."
                   class="w-full px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500" />

            @if (loadingJobs()) {
              <div class="py-12 text-center text-gray-500 text-sm">Loading jobs...</div>
            } @else if (!jobs().length) {
              <div class="py-12 text-center text-gray-500 text-sm">No job cards found for this customer.</div>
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
                        <td class="py-3 px-3">
                          <div class="font-bold text-emerald-600">{{ job.job_number }}</div>
                        </td>
                        <td class="py-3 px-3 text-gray-700">{{ formatDate(job.job_date || job.created_at) }}</td>
                        <td class="py-3 px-3 text-gray-700">{{ job.material_name }} / {{ job.thickness_mm }}mm</td>
                        <td class="py-3 px-3 text-gray-700">{{ job.job_qty ?? '—' }}</td>
                        <td class="py-3 px-3">
                          <span class="px-2 py-0.5 text-[9px] font-bold uppercase rounded-lg border bg-gray-50 text-gray-700 border-gray-200">
                            {{ job.status }}
                          </span>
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

  customer = signal<CustomerDetail | null>(null);
  jobs = signal<CustomerJob[]>([]);
  loadingCustomer = signal(true);
  loadingJobs = signal(false);
  jobsTotal = signal(0);
  jobsPage = signal(1);
  jobsLimit = signal(10);
  jobsTotalPages = signal(1);
  jobSearchQuery = '';
  editUnitRate: number | null = null;
  savingRate = signal(false);

  canManageCustomerRate(): boolean {
    return this.auth.hasPermission('customers.rate.manage');
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loadingCustomer.set(false);
      return;
    }

    this.api.get<CustomerDetail>(`customers/${id}`).subscribe({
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
          return this.api.get<CustomerJobsResponse>(`customers/${id}/jobs`, params);
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res) => {
          this.jobs.set(res.jobCards ?? []);
          this.jobsTotal.set(res.total ?? 0);
          this.jobsPage.set(res.page ?? 1);
          this.jobsLimit.set(res.limit ?? 10);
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

    this.jobsReload$.next();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  goBack(): void {
    this.router.navigate(['/customers']);
  }

  openLedger(): void {
    this.router.navigate(['/customers'], { queryParams: { ledger: this.customer()?.id } });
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
    const returnTo = `/customers/${this.customer()?.id}`;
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

  formatDate(value?: string | null): string {
    if (!value) return 'N/A';
    return new Date(value).toLocaleDateString('en-IN');
  }
}
