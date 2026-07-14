import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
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
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      
      <!-- Top Title -->
      <div>
        <h2 class="text-xl font-bold">Profitability & Margin Analysis</h2>
        <p class="text-xs text-slate-400">Summarize factory revenue against material sheet costs, gas, labor, and machine rates.</p>
      </div>

      <!-- Financial KPI Cards -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 text-slate-100">
        <!-- Revenue Card -->
        <div class="p-6 rounded-2xl bg-slate-900/40 glass-panel border border-white/5 space-y-2">
          <p class="text-xs text-slate-400 font-semibold uppercase tracking-wider">Total Cumulative Revenue</p>
          <h3 class="text-3xl font-extrabold text-emerald-400">₹{{ data()?.summary?.total_revenue?.toFixed(2) || '0.00' }}</h3>
          <p class="text-[10px] text-slate-500">Accumulated from issued invoices</p>
        </div>

        <!-- Costs Card -->
        <div class="p-6 rounded-2xl bg-slate-900/40 glass-panel border border-white/5 space-y-2">
          <p class="text-xs text-slate-400 font-semibold uppercase tracking-wider">Accumulated Cost of Production</p>
          <h3 class="text-3xl font-extrabold text-rose-400">₹{{ data()?.summary?.total_cost?.toFixed(2) || '0.00' }}</h3>
          <p class="text-[10px] text-slate-500">Sheet metal, cutting, punch, and gas</p>
        </div>

        <!-- Profit Margin Card -->
        <div class="p-6 rounded-2xl bg-slate-900/40 glass-panel border border-white/5 space-y-2">
          <p class="text-xs text-slate-400 font-semibold uppercase tracking-wider">Net Margin Performance</p>
          <h3 class="text-3xl font-extrabold text-teal-400">
            ₹{{ data()?.summary?.net_profit?.toFixed(2) || '0.00' }}
            <span class="text-xs font-semibold text-slate-400">({{ data()?.summary?.profit_margin_pct?.toFixed(1) || '0.0' }}% margin)</span>
          </h3>
          <p class="text-[10px] text-slate-500">Calculated after overhead allowances</p>
        </div>
      </div>

      <!-- Detail Breakdowns Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <!-- Left: Cost Breakdowns Widget (ColSpan 1) -->
        <div class="p-6 rounded-2xl glass-panel border border-white/5 space-y-5">
          <h3 class="font-bold text-sm text-slate-200 border-b border-slate-800 pb-3">Cost Component Distribution</h3>
          
          <div class="space-y-4 text-xs text-slate-400">
            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Material Sheet Steel Cost:</span>
                <span class="text-slate-200">₹{{ data()?.summary?.cost_breakdown?.sheet_cost?.toFixed(2) || '0.00' }}</span>
              </div>
              <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div class="bg-amber-500 h-full rounded-full" [style.width]="calcPct(data()?.summary?.cost_breakdown?.sheet_cost) + '%'"></div>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Cutting Length Fee:</span>
                <span class="text-slate-200">₹{{ data()?.summary?.cost_breakdown?.cutting_cost?.toFixed(2) || '0.00' }}</span>
              </div>
              <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div class="bg-cyan-500 h-full rounded-full" [style.width]="calcPct(data()?.summary?.cost_breakdown?.cutting_cost) + '%'"></div>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Machine Hours & Gas Cost:</span>
                <span class="text-slate-200">₹{{ data()?.summary?.cost_breakdown?.working_cost?.toFixed(2) || '0.00' }}</span>
              </div>
              <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div class="bg-indigo-500 h-full rounded-full" [style.width]="calcPct(data()?.summary?.cost_breakdown?.working_cost) + '%'"></div>
              </div>
            </div>

            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Punch Counts & Piercing:</span>
                <span class="text-slate-200">₹{{ data()?.summary?.cost_breakdown?.punch_cost?.toFixed(2) || '0.00' }}</span>
              </div>
              <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div class="bg-purple-500 h-full rounded-full" [style.width]="calcPct(data()?.summary?.cost_breakdown?.punch_cost) + '%'"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right: Job-level Profitability Table (ColSpan 2) -->
        <div class="lg:col-span-2 p-6 rounded-2xl glass-panel border border-white/5 space-y-4">
          <h3 class="font-bold text-sm text-slate-200 border-b border-slate-800 pb-3">Job Profitability Ledger</h3>
          
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="text-slate-400 border-b border-slate-800 pb-2">
                  <th class="py-2.5">Job Card ID</th>
                  <th class="py-2.5">Client Account</th>
                  <th class="py-2.5 text-right">Revenue (₹)</th>
                  <th class="py-2.5 text-right">Production Cost (₹)</th>
                  <th class="py-2.5 text-right">Net Margin</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let job of jobs()" class="border-b border-slate-800/40 hover:bg-slate-800/10">
                  <td class="py-3 font-semibold text-emerald-500">{{ job.job_number }}</td>
                  <td class="py-3 font-semibold text-slate-300">{{ job.company_name }}</td>
                  <td class="py-3 text-right">₹{{ job.revenue.toFixed(2) }}</td>
                  <td class="py-3 text-right text-rose-400">₹{{ job.cost.toFixed(2) }}</td>
                  <td class="py-3 text-right font-bold text-emerald-400">
                    ₹{{ job.profit.toFixed(2) }}
                    <span class="text-[10px] text-slate-500 font-medium">({{ job.margin_percentage.toFixed(1) }}%)</span>
                  </td>
                </tr>
                <tr *ngIf="!jobs().length">
                  <td colspan="5" class="text-center py-6 text-slate-500">No operations reported.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div *ngIf="jobsTotal() > 0" class="flex items-center justify-between pt-2 text-xs text-slate-400">
            <span>Showing {{ jobs().length }} of {{ jobsTotal() }} jobs</span>
            <div class="flex items-center gap-2">
              <button type="button"
                      [disabled]="jobsPage() <= 1 || loading()"
                      (click)="goToJobsPage(jobsPage() - 1)"
                      class="px-3 py-1.5 rounded-lg border border-slate-700 disabled:opacity-40 hover:bg-slate-800">
                Previous
              </button>
              <span>Page {{ jobsPage() }} / {{ jobsTotalPages() }}</span>
              <button type="button"
                      [disabled]="jobsPage() >= jobsTotalPages() || loading()"
                      (click)="goToJobsPage(jobsPage() + 1)"
                      class="px-3 py-1.5 rounded-lg border border-slate-700 disabled:opacity-40 hover:bg-slate-800">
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

  ngOnInit() {
    this.loadProfitAnalysis();
  }

  loadProfitAnalysis() {
    this.loading.set(true);
    this.api.get<ProfitResponse>('reports/profit-analysis', {
      page: this.jobsPage(),
      limit: this.jobsLimit(),
    }).subscribe({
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
