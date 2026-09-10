import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';

interface CostBreakdown {
  sheet_cost: number;
  cutting_cost: number;
  working_cost: number;
  punch_cost: number;
}

interface ProfitFormulas {
  revenue: string;
  cost: string;
  profit: string;
  margin: string;
}

interface ProfitSummary {
  total_revenue: number;
  total_cost: number;
  net_profit: number;
  profit_margin_pct: number;
  invoiced_jobs?: number;
  unbilled_jobs?: number;
  jobs_with_cost?: number;
  cost_breakdown: CostBreakdown;
  formulas?: ProfitFormulas;
}

interface JobAnalysis {
  job_number: string;
  company_name: string;
  status: string;
  job_date?: string;
  invoiced?: boolean;
  revenue: number;
  cost: number;
  profit: number;
  margin_percentage: number;
}

interface ProfitResponse {
  summary: ProfitSummary;
  jobs: JobAnalysis[];
  total: number;
  page: number;
  limit: number;
}

function padDatePart(value: number): string {
  return String(value).padStart(2, '0');
}

function toYmd(date: Date): string {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;
}

function currentMonthRange(): { from: string; to: string } {
  const now = new Date();
  return {
    from: toYmd(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: toYmd(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  };
}

@Component({
  selector: 'app-profit-analysis',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6">

      <div class="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Profitability & Margin Analysis</h2>
          <p class="text-xs text-gray-500 mt-1">
            Billed Tax Invoice value versus factory job cost for the selected period.
          </p>
        </div>
        <div class="relative">
          <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">calendar_month</span>
          <select [(ngModel)]="timePeriod" (ngModelChange)="onTimePeriodChange()"
                  class="pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none appearance-none text-xs font-medium text-gray-700 cursor-pointer focus:border-emerald-500 transition-colors">
            <option value="month">This Month</option>
            <option value="quarter">This Quarter</option>
            <option value="year">This Year</option>
            <option value="all">All Time</option>
          </select>
        </div>
      </div>

      <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2">
        <p class="font-bold text-slate-800 uppercase tracking-wider text-[11px]">How these numbers are calculated</p>
        <ul class="space-y-1.5 leading-relaxed">
          <li><span class="font-semibold text-slate-800">Revenue:</span> {{ data()?.summary?.formulas?.revenue || 'Sum of Tax Invoice taxable amounts (excluding GST) for jobs in this period.' }}</li>
          <li><span class="font-semibold text-slate-800">Production cost:</span> {{ data()?.summary?.formulas?.cost || 'Material + cutting + punch + bending from job charges, or production-report prices if charges are not saved.' }}</li>
          <li><span class="font-semibold text-slate-800">Profit / margin:</span> {{ data()?.summary?.formulas?.profit || 'Revenue − production cost.' }} {{ data()?.summary?.formulas?.margin || '' }}</li>
        </ul>
        <p class="text-[11px] text-slate-500">
          Job cost formula:
          <span class="font-mono text-slate-700">
            Material kg = L × B × thickness × density / 1,000,000;
            Material ₹ = kg × material rate;
            Cutting ₹ = cut length (mm) × thickness × cutting rate;
            Punch ₹ = punch count;
            Total = material + cutting + punch + bending
          </span>
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 text-gray-900">
        <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-2">
          <p class="text-xs text-gray-500 font-semibold uppercase tracking-wider">Billed Revenue (ex-GST)</p>
          <h3 class="text-3xl font-extrabold text-emerald-600">₹{{ formatMoney(data()?.summary?.total_revenue) }}</h3>
          <p class="text-[10px] text-gray-500">
            {{ data()?.summary?.invoiced_jobs || 0 }} invoiced jobs in this period
          </p>
        </div>

        <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-2">
          <p class="text-xs text-gray-500 font-semibold uppercase tracking-wider">Production Cost</p>
          <h3 class="text-3xl font-extrabold text-rose-500">₹{{ formatMoney(data()?.summary?.total_cost) }}</h3>
          <p class="text-[10px] text-gray-500">
            Material + cutting + punch + bending
            @if ((data()?.summary?.unbilled_jobs || 0) > 0) {
              <span> • {{ data()?.summary?.unbilled_jobs }} jobs not invoiced yet</span>
            }
          </p>
        </div>

        <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-2">
          <p class="text-xs text-gray-500 font-semibold uppercase tracking-wider">Gross Profit</p>
          <h3 class="text-3xl font-extrabold" [class.text-teal-600]="(data()?.summary?.net_profit || 0) >= 0" [class.text-rose-600]="(data()?.summary?.net_profit || 0) < 0">
            ₹{{ formatMoney(data()?.summary?.net_profit) }}
            <span class="text-xs font-semibold text-gray-500">({{ (data()?.summary?.profit_margin_pct || 0).toFixed(1) }}% margin)</span>
          </h3>
          <p class="text-[10px] text-gray-500">Revenue minus production cost</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-5">
          <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Cost Component Distribution</h3>
          <p class="text-[11px] text-gray-500 -mt-2">These four lines add up to production cost.</p>

          <div class="space-y-4 text-xs text-gray-500">
            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Material / sheet cost</span>
                <span class="text-gray-900">₹{{ formatMoney(data()?.summary?.cost_breakdown?.sheet_cost) }}</span>
              </div>
              <div class="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div class="bg-amber-500 h-full rounded-full" [style.width]="calcPct(data()?.summary?.cost_breakdown?.sheet_cost) + '%'"></div>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Cutting length cost</span>
                <span class="text-gray-900">₹{{ formatMoney(data()?.summary?.cost_breakdown?.cutting_cost) }}</span>
              </div>
              <div class="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div class="bg-cyan-500 h-full rounded-full" [style.width]="calcPct(data()?.summary?.cost_breakdown?.cutting_cost) + '%'"></div>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Bending / machine & gas</span>
                <span class="text-gray-900">₹{{ formatMoney(data()?.summary?.cost_breakdown?.working_cost) }}</span>
              </div>
              <div class="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div class="bg-indigo-500 h-full rounded-full" [style.width]="calcPct(data()?.summary?.cost_breakdown?.working_cost) + '%'"></div>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Punch / piercing</span>
                <span class="text-gray-900">₹{{ formatMoney(data()?.summary?.cost_breakdown?.punch_cost) }}</span>
              </div>
              <div class="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div class="bg-purple-500 h-full rounded-full" [style.width]="calcPct(data()?.summary?.cost_breakdown?.punch_cost) + '%'"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="lg:col-span-2 p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Job Profitability Ledger</h3>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="text-gray-500 border-b border-gray-200">
                  <th class="py-2.5">Job Card</th>
                  <th class="py-2.5">Customer</th>
                  <th class="py-2.5">Billing</th>
                  <th class="py-2.5 text-right">Revenue (₹)</th>
                  <th class="py-2.5 text-right">Cost (₹)</th>
                  <th class="py-2.5 text-right">Profit</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let job of jobs()" class="border-b border-gray-100 hover:bg-gray-50">
                  <td class="py-3 font-semibold text-emerald-600">{{ job.job_number }}</td>
                  <td class="py-3 font-semibold text-gray-900">{{ job.company_name }}</td>
                  <td class="py-3">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                          [ngClass]="job.invoiced ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">
                      {{ job.invoiced ? 'Invoiced' : 'Not billed' }}
                    </span>
                  </td>
                  <td class="py-3 text-right">₹{{ job.revenue.toFixed(2) }}</td>
                  <td class="py-3 text-right text-rose-500">₹{{ job.cost.toFixed(2) }}</td>
                  <td class="py-3 text-right font-bold" [class.text-emerald-600]="job.profit >= 0" [class.text-rose-600]="job.profit < 0">
                    ₹{{ job.profit.toFixed(2) }}
                    <span class="text-[10px] text-gray-500 font-medium" *ngIf="job.invoiced">
                      ({{ job.margin_percentage.toFixed(1) }}%)
                    </span>
                    <span class="text-[10px] text-gray-400 font-medium" *ngIf="!job.invoiced">
                      (pending invoice)
                    </span>
                  </td>
                </tr>
                <tr *ngIf="!jobs().length && !loading()">
                  <td colspan="6" class="text-center py-6 text-gray-500">No jobs in this period.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div *ngIf="jobsTotal() > 0" class="flex items-center justify-between pt-2 text-xs text-gray-500">
            <span>Showing {{ jobs().length }} of {{ jobsTotal() }} jobs</span>
            <div class="flex items-center gap-2">
              <button type="button"
                      [disabled]="jobsPage() <= 1 || loading()"
                      (click)="goToJobsPage(jobsPage() - 1)"
                      class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">
                Previous
              </button>
              <span>Page {{ jobsPage() }} / {{ jobsTotalPages() }}</span>
              <button type="button"
                      [disabled]="jobsPage() >= jobsTotalPages() || loading()"
                      (click)="goToJobsPage(jobsPage() + 1)"
                      class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

    </div>
  `
})
export class ProfitAnalysisComponent implements OnInit {
  private readonly api = inject(ApiService);

  data = signal<ProfitResponse | null>(null);
  jobs = signal<JobAnalysis[]>([]);
  jobsTotal = signal(0);
  jobsPage = signal(1);
  jobsLimit = signal(20);
  jobsTotalPages = signal(1);
  loading = signal(false);

  timePeriod = 'month';
  startDate = currentMonthRange().from;
  endDate = currentMonthRange().to;

  readonly breakdownTotal = computed(() => {
    const breakdown = this.data()?.summary?.cost_breakdown;
    if (!breakdown) return 0;
    return (breakdown.sheet_cost || 0)
      + (breakdown.cutting_cost || 0)
      + (breakdown.working_cost || 0)
      + (breakdown.punch_cost || 0);
  });

  ngOnInit() {
    this.loadProfitAnalysis();
  }

  onTimePeriodChange() {
    const today = new Date();

    if (this.timePeriod === 'all') {
      this.startDate = '';
      this.endDate = '';
    } else if (this.timePeriod === 'month') {
      const range = currentMonthRange();
      this.startDate = range.from;
      this.endDate = range.to;
    } else if (this.timePeriod === 'quarter') {
      const quarter = Math.floor(today.getMonth() / 3);
      this.startDate = toYmd(new Date(today.getFullYear(), quarter * 3, 1));
      this.endDate = toYmd(today);
    } else if (this.timePeriod === 'year') {
      this.startDate = toYmd(new Date(today.getFullYear(), 0, 1));
      this.endDate = toYmd(today);
    }

    this.jobsPage.set(1);
    this.loadProfitAnalysis();
  }

  loadProfitAnalysis() {
    this.loading.set(true);

    const params: Record<string, string | number> = {
      page: this.jobsPage(),
      limit: this.jobsLimit(),
    };

    if (this.startDate) params['start_date'] = this.startDate;
    if (this.endDate) params['end_date'] = this.endDate;

    this.api.get<ProfitResponse>('reports/profit-analysis', params).subscribe({
      next: res => {
        this.data.set(res);
        this.jobs.set(res.jobs ?? []);
        this.jobsTotal.set(res.total ?? 0);
        this.jobsPage.set(res.page ?? 1);
        this.jobsLimit.set(res.limit ?? 20);
        this.jobsTotalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 20))));
        this.loading.set(false);
      },
      error: err => {
        console.error(err);
        this.loading.set(false);
      }
    });
  }

  goToJobsPage(nextPage: number) {
    if (nextPage < 1 || nextPage > this.jobsTotalPages()) return;
    this.jobsPage.set(nextPage);
    this.loadProfitAnalysis();
  }

  formatMoney(value?: number): string {
    return (Number(value) || 0).toFixed(2);
  }

  calcPct(val?: number): number {
    const total = this.breakdownTotal() || this.data()?.summary?.total_cost || 0;
    if (total === 0 || !val) return 0;
    return Math.min(100, (val / total) * 100);
  }
}
