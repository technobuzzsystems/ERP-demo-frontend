import { Component, inject, signal, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { PROCUREMENT_PERMISSIONS, canAccessJobCardRegister, isDesignerRole, hasOperationalPermissions } from '../../core/constants/role.constants';
import { Router, RouterLink } from '@angular/router';
import { DesignerDashboardComponent } from './designer-dashboard';
import { OperatorDashboardComponent } from './operator-dashboard';

import { NgApexchartsModule } from 'ng-apexcharts';
import {
  ApexAxisChartSeries,
  ApexChart,
  ApexXAxis,
  ApexDataLabels,
  ApexTooltip,
  ApexStroke,
  ApexGrid,
  ApexFill,
  ApexYAxis
} from 'ng-apexcharts';

export type ChartOptions = {
  series: ApexAxisChartSeries;
  chart: ApexChart;
  xaxis: ApexXAxis;
  yaxis: ApexYAxis | ApexYAxis[];
  stroke: ApexStroke;
  tooltip: ApexTooltip;
  dataLabels: ApexDataLabels;
  grid: ApexGrid;
  fill: ApexFill;
  colors: string[];
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, DesignerDashboardComponent, OperatorDashboardComponent, NgApexchartsModule],
  template: `
    @if (isDesigner()) {
      <app-designer-dashboard></app-designer-dashboard>
    } @else if (isOperator()) {
      <app-operator-dashboard></app-operator-dashboard>
    } @else {
      <div class="space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
        
        <!-- Hero Section (Visible to all in this layout) -->
          <div class="glass-panel overflow-hidden relative">
            <div class="absolute right-0 top-0 w-1/3 h-full bg-gradient-to-l from-primary-50 to-transparent"></div>
            <div class="p-8 relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <h2 class="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Good afternoon, {{ currentUser()?.username || 'Admin' }}</h2>
                @if (hasPermission('production.view') || isAdmin()) {
                  <p class="text-gray-500 font-medium mt-2 max-w-xl">Here is what’s happening with your manufacturing facility today. Production is running at 94% efficiency.</p>
                } @else {
                  <p class="text-gray-500 font-medium mt-2 max-w-xl">Here is the summary of your activities and pending tasks today.</p>
                }
              </div>
              <div class="flex items-center gap-3 flex-wrap">
                @if (canViewCharges()) {
                  <a routerLink="/production/charges"
                     class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-sm shadow-amber-500/25 transition-colors">
                    <span class="material-symbols-outlined text-[20px]">payments</span>
                    Add Charges
                    @if (pendingChargesCount() > 0) {
                      <span class="ml-1 px-2 py-0.5 rounded-full bg-white/20 text-xs font-bold">{{ pendingChargesCount() }}</span>
                    }
                  </a>
                }
                @if (hasPermission('reports.view') || isAdmin()) {
                  <button class="erp-btn-secondary">
                    <span class="material-symbols-outlined text-[18px]">download</span>
                    Download Report
                  </button>
                }
                @if (hasPermission('jobcards.create') || isAdmin()) {
                  <button class="erp-btn-primary">
                    <span class="material-symbols-outlined text-[18px]">add</span>
                    New Job Card
                  </button>
                }
              </div>
          </div>
        </div>

        @if (canViewCharges()) {
          <a routerLink="/production/charges"
             class="glass-panel block p-6 border-2 border-amber-200 bg-gradient-to-r from-amber-50 via-white to-amber-50 hover:border-amber-400 hover:shadow-md transition-all group">
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div class="flex items-start gap-4">
                <div class="w-14 h-14 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/30">
                  <span class="material-symbols-outlined text-[32px]">payments</span>
                </div>
                <div>
                  <h3 class="text-xl font-extrabold text-gray-900 group-hover:text-amber-700 transition-colors">Add Charges</h3>
                  <p class="text-sm text-gray-600 mt-1 max-w-xl">
                    Mark quantity and unit price for completed jobs (Qty × Price) before sending them to invoicing.
                  </p>
                </div>
              </div>
              <div class="flex items-center gap-4 shrink-0">
                <div class="text-center px-5 py-3 rounded-xl bg-white border border-amber-200">
                  <div class="text-3xl font-black text-amber-600">{{ pendingChargesCount() }}</div>
                  <div class="text-[11px] font-bold text-gray-500 uppercase tracking-wider mt-0.5">Jobs Waiting</div>
                </div>
                <span class="hidden md:inline-flex items-center gap-1 text-amber-700 font-bold text-sm group-hover:gap-2 transition-all">
                  Open
                  <span class="material-symbols-outlined text-[20px]">arrow_forward</span>
                </span>
              </div>
            </div>
          </a>
        }

        <!-- KPI Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          
          @if (canViewCharges()) {
            <a routerLink="/production/charges" class="glass-panel p-6 flex flex-col gap-4 hover:border-amber-300 hover:shadow-md transition-all cursor-pointer border-2 border-amber-100">
              <div class="flex items-center justify-between">
                <div class="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                  <span class="material-symbols-outlined">payments</span>
                </div>
                @if (pendingChargesCount() > 0) {
                  <span class="text-xs font-bold text-amber-700 flex items-center gap-1 bg-amber-100 px-2 py-1 rounded-full">Action needed</span>
                }
              </div>
              <div>
                <p class="text-sm font-semibold text-gray-500 mb-1">Pending Charges</p>
                <h3 class="text-3xl font-extrabold text-amber-600">{{ pendingChargesCount() }}</h3>
              </div>
            </a>
          }

          @if (hasPermission('invoices.view') || isAdmin()) {
            <div class="glass-panel p-6 flex flex-col gap-4">
              <div class="flex items-center justify-between">
                <div class="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <span class="material-symbols-outlined">request_quote</span>
                </div>
                <span class="text-xs font-bold text-success flex items-center gap-1 bg-success/10 px-2 py-1 rounded-full">+12.5%</span>
              </div>
              <div>
                <p class="text-sm font-semibold text-gray-500 mb-1">Total Revenue</p>
                <h3 class="text-3xl font-extrabold text-gray-900">{{ (dashboardData()?.totalRevenue || 0) | currency:'INR':'symbol':'1.0-0' }}</h3>
              </div>
            </div>
          }

          @if (hasPermission('jobcards.view') || isAdmin()) {
            <div class="glass-panel p-6 flex flex-col gap-4">
              <div class="flex items-center justify-between">
                <div class="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <span class="material-symbols-outlined">receipt_long</span>
                </div>
                <span class="text-xs font-bold text-success flex items-center gap-1 bg-success/10 px-2 py-1 rounded-full">+8.2%</span>
              </div>
              <div>
                <p class="text-sm font-semibold text-gray-500 mb-1">Active Job Cards</p>
                <h3 class="text-3xl font-extrabold text-gray-900">{{ dashboardData()?.activeJobCards || 0 }}</h3>
              </div>
            </div>
          }

          @if (hasPermission('inquiries.view') || isAdmin()) {
            <div class="glass-panel p-6 flex flex-col gap-4">
              <div class="flex items-center justify-between">
                <div class="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <span class="material-symbols-outlined">contact_support</span>
                </div>
                <span class="text-xs font-bold text-warning flex items-center gap-1 bg-warning/10 px-2 py-1 rounded-full">-2.4%</span>
              </div>
              <div>
                <p class="text-sm font-semibold text-gray-500 mb-1">Pending Inquiries</p>
                <h3 class="text-3xl font-extrabold text-gray-900">{{ dashboardData()?.pendingInquiries || 0 }}</h3>
              </div>
            </div>
          }

          @if (hasPermission('purchase_orders.view') || isAdmin()) {
            <div class="glass-panel p-6 flex flex-col gap-4">
              <div class="flex items-center justify-between">
                <div class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <span class="material-symbols-outlined">speed</span>
                </div>
                <span class="text-xs font-bold text-success flex items-center gap-1 bg-success/10 px-2 py-1 rounded-full">+4.1%</span>
              </div>
              <div>
                <p class="text-sm font-semibold text-gray-500 mb-1">OEE Average</p>
                <h3 class="text-3xl font-extrabold text-gray-900">89%</h3>
              </div>
            </div>
          }
        </div>



        <!-- Main Content Grid -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          <!-- Charts Section & Job Cards (Spans 2 columns) -->
          <div class="lg:col-span-2 space-y-6">
            
            @if (hasPermission('production.view') || isAdmin()) {
              <div class="glass-panel p-6">
                <div class="flex justify-between items-center mb-6">
                  <div>
                    <h3 class="font-bold text-gray-900 text-lg">Production Output vs Targets</h3>
                    <p class="text-sm text-gray-500 mt-1">Weekly performance across all major manufacturing hubs</p>
                  </div>
                  <select class="erp-select !py-2 !w-auto text-sm">
                    <option>This Week</option>
                    <option>Last Week</option>
                    <option>This Month</option>
                  </select>
                </div>
                <div id="chart">
                  <apx-chart
                    [series]="chartOptions.series"
                    [chart]="chartOptions.chart"
                    [xaxis]="chartOptions.xaxis"
                    [stroke]="chartOptions.stroke"
                    [tooltip]="chartOptions.tooltip"
                    [dataLabels]="chartOptions.dataLabels"
                    [grid]="chartOptions.grid"
                    [fill]="chartOptions.fill"
                    [colors]="chartOptions.colors"
                    [yaxis]="chartOptions.yaxis"
                  ></apx-chart>
                </div>
              </div>
            }

            @if (hasPermission('jobcards.view') || isAdmin()) {
              <!-- Active Job Cards Table Mockup -->
              <div class="glass-panel p-0 overflow-hidden">
                <div class="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                  <h3 class="font-bold text-gray-900">Critical Active Jobs</h3>
                  <button class="text-primary-600 font-semibold text-sm hover:text-primary-700 transition-colors">View All</button>
                </div>
                <div class="overflow-x-auto">
                  <table class="w-full text-left border-collapse">
                  <thead>
                    <tr class="bg-white border-b border-gray-100">
                      <th class="py-4 px-6 text-xs font-bold text-gray-500 uppercase tracking-wider">Job ID</th>
                      <th class="py-4 px-6 text-xs font-bold text-gray-500 uppercase tracking-wider">Client</th>
                      <th class="py-4 px-6 text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                      <th class="py-4 px-6 text-xs font-bold text-gray-500 uppercase tracking-wider">Progress</th>
                      <th class="py-4 px-6 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Deadline</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-50">
                    @for (job of dashboardData()?.criticalJobs; track job.job_id) {
                    <tr class="hover:bg-gray-50/50 transition-colors group">
                      <td class="py-4 px-6 font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">#{{ job.job_id }}</td>
                      <td class="py-4 px-6 font-medium text-gray-600">{{ job.client }}</td>
                      <td class="py-4 px-6">
                        <span class="px-2.5 py-1 rounded-md text-xs font-bold border"
                          [ngClass]="{
                            'bg-blue-50 text-blue-700 border-blue-100': job.status !== 'Ready to Dispatch' && job.status !== 'Pending',
                            'bg-emerald-50 text-emerald-700 border-emerald-100': job.status === 'Ready to Dispatch',
                            'bg-amber-50 text-amber-700 border-amber-100': job.status === 'Pending'
                          }">
                          {{ job.status }}
                        </span>
                      </td>
                      <td class="py-4 px-6">
                        <div class="flex items-center gap-3">
                          <div class="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div class="h-full bg-primary-500" [style.width.%]="job.progress"></div>
                          </div>
                          <span class="text-xs font-bold text-gray-600">{{ job.progress }}%</span>
                        </div>
                      </td>
                      <td class="py-4 px-6 text-right font-medium text-gray-900">{{ job.deadline | date:'MMM d, y' }}</td>
                    </tr>
                    }
                    @empty {
                      <tr>
                        <td colspan="5" class="py-8 text-center text-gray-500 font-medium">No critical jobs found.</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
            }
          </div>

          <!-- Side Panel (Spans 1 column) -->
          <div class="space-y-6">
            
            <!-- Quick Actions -->
            <div class="glass-panel p-6">
              <h3 class="font-bold text-gray-900 mb-4">Quick Actions</h3>
              <div class="grid grid-cols-2 gap-3">
                @for (link of getAuthorizedQuickLinks(); track link.route) {
                  <a [routerLink]="link.route"
                     class="flex flex-col items-center justify-center p-4 rounded-xl border transition-colors group cursor-pointer text-center"
                     [ngClass]="link.highlight
                       ? 'border-amber-200 bg-amber-50 hover:bg-amber-100 hover:border-amber-400'
                       : 'border-gray-100 bg-gray-50/50 hover:bg-primary-50 hover:border-primary-200'">
                    <span class="material-symbols-outlined text-[28px] mb-2 transition-colors"
                          [ngClass]="link.highlight ? 'text-amber-600 group-hover:text-amber-700' : 'text-gray-400 group-hover:text-primary-600'">{{ link.icon }}</span>
                    <span class="text-xs font-semibold transition-colors"
                          [ngClass]="link.highlight ? 'text-amber-800 group-hover:text-amber-900' : 'text-gray-700 group-hover:text-primary-700'">{{ link.name }}</span>
                  </a>
                }
              </div>
            </div>

            @if (hasPermission('production.view') || isAdmin()) {
              <!-- Recent Activity Timeline -->
              <div class="glass-panel p-6">
                <h3 class="font-bold text-gray-900 mb-6">Recent Activity</h3>
              <div class="space-y-6 relative before:absolute before:inset-0 before:ml-[11px] before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-300 before:to-transparent">
                
                <!-- Activity Item -->
                <div class="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                  <!-- Icon -->
                  <div class="flex items-center justify-center w-6 h-6 rounded-full border border-white bg-slate-300 group-[.is-active]:bg-emerald-500 text-slate-500 group-[.is-active]:text-emerald-50 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2">
                    <svg class="fill-current" xmlns="http://www.w3.org/2000/svg" width="12" height="12"><path d="M12 10v2H7V8.496a.5.5 0 0 0-.5-.5h-1a.5.5 0 0 0-.5.5V12H0V4.496a.5.5 0 0 1 .206-.4l5.5-4a.5.5 0 0 1 .588 0l5.5 4a.5.5 0 0 1 .206.4V10Z" /></svg>
                  </div>
                  <!-- Card -->
                  <div class="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-4 rounded-xl border border-slate-200 bg-white shadow-sm">
                    <div class="flex items-center justify-between space-x-2 mb-1">
                      <div class="font-bold text-slate-900 text-sm">Job Card Dispatched</div>
                      <time class="font-medium text-xs text-emerald-500">10m ago</time>
                    </div>
                    <div class="text-slate-500 text-xs">Job #JC-2026-889 dispatched to L&T by Ramesh.</div>
                  </div>
                </div>
                
                <!-- Activity Item -->
                <div class="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group">
                  <div class="flex items-center justify-center w-6 h-6 rounded-full border border-white bg-slate-300 text-slate-500 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2">
                    <span class="material-symbols-outlined text-[12px]">build</span>
                  </div>
                  <div class="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-4 rounded-xl border border-slate-200 bg-white shadow-sm">
                    <div class="flex items-center justify-between space-x-2 mb-1">
                      <div class="font-bold text-slate-900 text-sm">Maintenance Alert</div>
                      <time class="font-medium text-xs text-slate-500">2h ago</time>
                    </div>
                    <div class="text-slate-500 text-xs">Laser Cutter #2 scheduled for preventative maintenance.</div>
                  </div>
                </div>

                <!-- Activity Item -->
                <div class="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group">
                  <div class="flex items-center justify-center w-6 h-6 rounded-full border border-white bg-slate-300 text-slate-500 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2">
                    <span class="material-symbols-outlined text-[12px]">draw</span>
                  </div>
                  <div class="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-4 rounded-xl border border-slate-200 bg-white shadow-sm">
                    <div class="flex items-center justify-between space-x-2 mb-1">
                      <div class="font-bold text-slate-900 text-sm">Design Approved</div>
                      <time class="font-medium text-xs text-slate-500">4h ago</time>
                    </div>
                    <div class="text-slate-500 text-xs">Customer approved drawing for JC-2026-892.</div>
                  </div>
                </div>
                
              </div>
            </div>

            }

          </div>
        </div>

      </div>
    }
  `
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  public chartOptions: Partial<ChartOptions> | any;
  public dashboardData = signal<any>(null);
  public pendingChargesCount = signal(0);

  constructor() {
    this.chartOptions = {
      series: [
        {
          name: "Target Output (Tons)",
          type: 'line',
          data: [45, 52, 38, 24, 33, 46, 50]
        },
        {
          name: "Actual Output (Tons)",
          type: 'area',
          data: [42, 48, 35, 29, 39, 45, 55]
        }
      ],
      chart: {
        height: 350,
        type: "line",
        fontFamily: 'Inter, sans-serif',
        toolbar: {
          show: false
        }
      },
      colors: ['#94A3B8', '#059669'],
      stroke: {
        curve: "smooth",
        width: [3, 3],
        dashArray: [5, 0]
      },
      fill: {
        type: "gradient",
        gradient: {
          shadeIntensity: 1,
          inverseColors: false,
          opacityFrom: 0.45,
          opacityTo: 0.05,
          stops: [20, 100]
        }
      },
      dataLabels: {
        enabled: false
      },
      xaxis: {
        categories: [
          "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"
        ],
        axisBorder: { show: false },
        axisTicks: { show: false }
      },
      yaxis: {
        labels: {
          style: {
            colors: '#64748b'
          }
        }
      },
      grid: {
        borderColor: '#f1f5f9',
        strokeDashArray: 4,
        yaxis: {
          lines: { show: true }
        }
      },
      tooltip: {
        theme: 'light',
        y: {
          formatter: function (val: number) {
            return val + " Tons";
          }
        }
      }
    };
  }

  get currentUser() {
    return this.auth.currentUser;
  }

  hasPermission(code: string): boolean {
    return this.auth.hasPermission(code);
  }

  hasAnyPermission(...codes: string[]): boolean {
    return this.auth.hasAnyPermission(...codes);
  }

  isDesigner() {
    return isDesignerRole(this.auth);
  }

  isOperator(): boolean {
    return hasOperationalPermissions(this.auth);
  }

  isAdmin(): boolean {
    const user = this.currentUser();
    return user?.role?.toLowerCase() === 'admin' || user?.role_code?.toLowerCase() === 'admin';
  }

  getAuthorizedQuickLinks() {
    const links = [];
    if (this.canViewCharges()) {
      links.push({ name: 'Add Charges', icon: 'payments', route: '/production/charges', highlight: true });
    }
    if (this.auth.hasPermission('inquiries.view')) {
      links.push({ name: 'Inquiries', icon: 'assignment', route: '/inquiries' });
    }
    if (this.auth.hasPermission('customers.view')) {
      links.push({ name: 'Customers', icon: 'people', route: '/customers' });
    }
    if (this.canAccessJobCards()) {
      links.push({ name: 'Job Cards', icon: 'receipt_long', route: '/job-cards' });
    }
    if (this.auth.hasPermission('machines.view')) {
      links.push({ name: 'Machines', icon: 'precision_manufacturing', route: '/machines' });
    }
    if (this.canManageVendors()) {
      links.push({ name: 'Vendors', icon: 'store', route: '/vendors' });
    }
    if (this.canAccessProcurement()) {
      links.push({ name: 'Purchase Orders', icon: 'shopping_cart', route: '/purchase-orders' });
    }
    return links;
  }

  canAccessProcurement(): boolean {
    return this.auth.hasAnyPermission(...PROCUREMENT_PERMISSIONS);
  }

  canAccessJobCards(): boolean {
    return canAccessJobCardRegister(this.auth);
  }

  canManageVendors(): boolean {
    return this.auth.hasPermission('vendors.view');
  }

  canViewCharges(): boolean {
    return this.isAdmin()
      || this.auth.hasPermission('production.charges.view')
      || this.auth.hasPermission('production.charges.manage')
      || this.auth.hasPermission('production.invoicing.manage');
  }

  ngOnInit() {
    if (!this.isDesigner() && !this.isOperator()) {
      if (this.canViewCharges()) {
        this.fetchPendingChargesCount();
      }
      if (this.hasPermission('production.view') || this.isAdmin()) {
        this.fetchAdminDashboard();
      }
    }
  }

  fetchPendingChargesCount() {
    this.api.get<{ total?: number }>('job-cards', {
      workflow_stage: 'charges',
      page: 1,
      limit: 1,
    }).subscribe({
      next: (res) => this.pendingChargesCount.set(res.total ?? 0),
      error: () => this.pendingChargesCount.set(0),
    });
  }

  fetchAdminDashboard() {
    this.api.get<any>('api/dashboard/admin').subscribe({
      next: (data) => {
        this.dashboardData.set(data);
      },
      error: (err) => console.error('Failed to load admin dashboard:', err)
    });
  }
}
