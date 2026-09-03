import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';

interface CostBreakdown {
  sheet_cost: number;
  cutting_cost: number;
  working_cost: number;
  punch_cost: number;
}

interface ProfitSummary {
  total_revenue: number;
  total_cost: number;
  net_profit: number;
  profit_margin_pct: number;
  cost_breakdown: CostBreakdown;
}

interface JobAnalysis {
  job_number: string;
  company_name: string;
  status: string;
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

@Component({
  selector: 'app-profit-analysis',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      
      <!-- Top Title & Filter -->
      <div class="flex justify-between items-center">
        <div>
          <h2 class="text-xl font-bold">Profitability & Margin Analysis</h2>
          <p class="text-xs text-gray-500">Summarize factory revenue against material sheet costs, gas, labor, and machine rates.</p>
        </div>
        <div>
          <div class="relative">
            <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">calendar_month</span>
            <select [(ngModel)]="timePeriod" (ngModelChange)="onTimePeriodChange()" class="pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none appearance-none text-xs font-medium text-gray-700 cursor-pointer focus:border-emerald-500 transition-colors">
              <option value="all">All Time</option>
              <option value="month">This Month</option>
              <option value="quarter">This Quarter</option>
              <option value="year">This Year</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Financial KPI Cards -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 text-gray-900">
        <!-- Revenue Card -->
        <div class="p-6 rounded-2xl bg-gray-50/40 bg-white border border-gray-200 shadow-sm rounded-2xl border border-gray-200 space-y-2">
          <p class="text-xs text-gray-500 font-semibold uppercase tracking-wider">Total Cumulative Revenue</p>
          <h3 class="text-3xl font-extrabold text-emerald-400">₹{{ data()?.summary?.total_revenue?.toFixed(2) || '0.00' }}</h3>
          <p class="text-[10px] text-gray-500">Accumulated from issued invoices</p>
        </div>

        <!-- Costs Card -->
        <div class="p-6 rounded-2xl bg-gray-50/40 bg-white border border-gray-200 shadow-sm rounded-2xl border border-gray-200 space-y-2">
          <p class="text-xs text-gray-500 font-semibold uppercase tracking-wider">Accumulated Cost of Production</p>
          <h3 class="text-3xl font-extrabold text-rose-400">₹{{ data()?.summary?.total_cost?.toFixed(2) || '0.00' }}</h3>
          <p class="text-[10px] text-gray-500">Sheet metal, cutting, punch, and gas</p>
        </div>

        <!-- Profit Margin Card -->
        <div class="p-6 rounded-2xl bg-gray-50/40 bg-white border border-gray-200 shadow-sm rounded-2xl border border-gray-200 space-y-2">
          <p class="text-xs text-gray-500 font-semibold uppercase tracking-wider">Net Margin Performance</p>
          <h3 class="text-3xl font-extrabold text-teal-400">
            ₹{{ data()?.summary?.net_profit?.toFixed(2) || '0.00' }}
            <span class="text-xs font-semibold text-gray-500">({{ data()?.summary?.profit_margin_pct?.toFixed(1) || '0.0' }}% margin)</span>
          </h3>
          <p class="text-[10px] text-gray-500">Calculated after overhead allowances</p>
        </div>
      </div>

      <!-- Detail Breakdowns Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <!-- Left: Cost Breakdowns Widget (ColSpan 1) -->
        <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl border border-gray-200 space-y-5">
          <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Cost Component Distribution</h3>
          
          <div class="space-y-4 text-xs text-gray-500">
            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Material Sheet Steel Cost:</span>
                <span class="text-gray-900">₹{{ data()?.summary?.cost_breakdown?.sheet_cost?.toFixed(2) || '0.00' }}</span>
              </div>
              <div class="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div class="bg-amber-500 h-full rounded-full" [style.width]="calcPct(data()?.summary?.cost_breakdown?.sheet_cost) + '%'"></div>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Cutting Length Fee:</span>
                <span class="text-gray-900">₹{{ data()?.summary?.cost_breakdown?.cutting_cost?.toFixed(2) || '0.00' }}</span>
              </div>
              <div class="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div class="bg-cyan-500 h-full rounded-full" [style.width]="calcPct(data()?.summary?.cost_breakdown?.cutting_cost) + '%'"></div>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Machine Hours & Gas Cost:</span>
                <span class="text-gray-900">₹{{ data()?.summary?.cost_breakdown?.working_cost?.toFixed(2) || '0.00' }}</span>
              </div>
              <div class="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div class="bg-indigo-500 h-full rounded-full" [style.width]="calcPct(data()?.summary?.cost_breakdown?.working_cost) + '%'"></div>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Punch Counts & Piercing:</span>
                <span class="text-gray-900">₹{{ data()?.summary?.cost_breakdown?.punch_cost?.toFixed(2) || '0.00' }}</span>
              </div>
              <div class="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div class="bg-purple-500 h-full rounded-full" [style.width]="calcPct(data()?.summary?.cost_breakdown?.punch_cost) + '%'"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right: Job-level Profitability Table (ColSpan 2) -->
        <div class="lg:col-span-2 p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl border border-gray-200 space-y-4">
          <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Job Profitability Ledger</h3>
          
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="text-gray-500 border-b border-gray-200 pb-2">
                  <th class="py-2.5">Job Card ID</th>
                  <th class="py-2.5">Client Account</th>
                  <th class="py-2.5 text-right">Revenue (₹)</th>
                  <th class="py-2.5 text-right">Production Cost (₹)</th>
                  <th class="py-2.5 text-right">Net Margin</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let job of jobs()" class="border-b border-gray-200 /40 hover:bg-gray-100/10">
                  <td class="py-3 font-semibold text-emerald-500">{{ job.job_number }}</td>
                  <td class="py-3 font-semibold text-gray-900">{{ job.company_name }}</td>
                  <td class="py-3 text-right">₹{{ job.revenue.toFixed(2) }}</td>
                  <td class="py-3 text-right text-rose-400">₹{{ job.cost.toFixed(2) }}</td>
                  <td class="py-3 text-right font-bold text-emerald-400">
                    ₹{{ job.profit.toFixed(2) }}
                    <span class="text-[10px] text-gray-500 font-medium">({{ job.margin_percentage.toFixed(1) }}%)</span>
                  </td>
                </tr>
                <tr *ngIf="!jobs().length">
                  <td colspan="5" class="text-center py-6 text-gray-500">No operations reported.</td>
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

  timePeriod = 'all';
  startDate = '';
  endDate = '';

  ngOnInit() {
    this.loadProfitAnalysis();
  }

  onTimePeriodChange() {
    const today = new Date();
    
    if (this.timePeriod === 'all') {
      this.startDate = '';
      this.endDate = '';
    } else if (this.timePeriod === 'month') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      this.startDate = firstDay.toISOString().split('T')[0];
      this.endDate = today.toISOString().split('T')[0];
    } else if (this.timePeriod === 'quarter') {
      const quarter = Math.floor(today.getMonth() / 3);
      const firstDay = new Date(today.getFullYear(), quarter * 3, 1);
      this.startDate = firstDay.toISOString().split('T')[0];
      this.endDate = today.toISOString().split('T')[0];
    } else if (this.timePeriod === 'year') {
      const firstDay = new Date(today.getFullYear(), 0, 1);
      this.startDate = firstDay.toISOString().split('T')[0];
      this.endDate = today.toISOString().split('T')[0];
    }
    
    this.jobsPage.set(1);
    this.loadProfitAnalysis();
  }

  loadProfitAnalysis() {
    this.loading.set(true);
    
    const params: any = {
      page: this.jobsPage(),
      limit: this.jobsLimit(),
    };
    
    if (this.startDate) params.start_date = this.startDate;
    if (this.endDate) params.end_date = this.endDate;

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

  calcPct(val?: number): number {
    const total = this.data()?.summary?.total_cost || 0;
    if (total === 0 || !val) return 0;
    return (val / total) * 100;
  }
}
