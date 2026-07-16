import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { PROCUREMENT_PERMISSIONS, canAccessJobCardRegister } from '../../core/constants/role.constants';
import { extractListItems } from '../../core/utils/api-response.helper';
import { RouterLink } from '@angular/router';

interface DashboardStats {
  totalReports: number;
  totalLengthMeters: number;
  totalTimeHours: number;
  averageUtilizationPct: number;
  recentReports: any[];
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <!-- Page Canvas (from provided HTML) -->
    <div class="space-y-10">
        <div class="grid grid-cols-12 gap-8">
            <!-- Left Main Stack -->
            <div class="col-span-12 xl:col-span-9 space-y-10">
                <!-- Hero Welcome Card -->
                <section class="bg-white rounded-xl border border-border-subtle p-8 shadow-sm flex flex-col md:flex-row justify-between items-center relative overflow-hidden group">
                    <div class="z-10 space-y-4 max-w-lg">
                        <div class="space-y-1">
                            <h2 class="font-headline-lg text-headline-lg text-text-main">👋 Good Morning, Admin</h2>
                            <p class="text-body-md text-secondary leading-relaxed">Your production line is operating at {{ stats()?.averageUtilizationPct?.toFixed(1) || '87' }}% efficiency today. There are 4 machines awaiting job assignment in the bending queue.</p>
                        </div>
                        <div class="flex gap-3 pt-4">
                            @if (canAccessJobCards()) {
                                <a routerLink="/job-cards" class="bg-primary text-white font-label-md text-label-md px-6 py-3 rounded-lg shadow-lg shadow-primary/10 hover:-translate-y-1 transition-all inline-block">View Job Cards</a>
                            }
                            <button class="bg-white text-primary border border-primary/20 font-label-md text-label-md px-6 py-3 rounded-lg hover:bg-surface-container-low transition-all">View Schedule</button>
                        </div>
                    </div>
                    <div class="relative w-64 h-48 mt-8 md:mt-0 z-10 hidden md:block">
                        <img class="w-full h-full object-contain" alt="Dashboard Illustration" src="https://lh3.googleusercontent.com/aida-public/AB6AXuC3m9tnse23O07JHj5uW5eK5FQEgUdppprzyZ709PslsZ_VmPKdnkdOczrOyBheKpGf0Kom4Qk-AYXhoiZVliA4wFaLWjdWrbdEunXhe7Dykn0VJvSNuMPy9lQqnE96d_xAQZJkFA4-JltcZXUXm0fHizigVl4tnOr_KNwt7qTxLJsX1wr3EjRMz3jAAoGpznY-zXuLrFgcMDJBDFoTBzkfDO898Q07FvGh-hBiiZzhjH0NUU7fE0Ir">
                    </div>
                    <div class="absolute -right-20 -bottom-20 w-80 h-80 bg-primary/5 rounded-full blur-3xl group-hover:scale-110 transition-transform duration-700 pointer-events-none"></div>
                </section>

                <!-- KPI Grid -->
                <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <!-- KPI 1 -->
                    <div class="bg-white p-5 rounded-xl border border-border-subtle shadow-sm hover:shadow-md transition-shadow">
                        <div class="flex justify-between items-start mb-2">
                            <span class="material-symbols-outlined text-primary bg-primary/10 p-2 rounded-lg" style="font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; vertical-align: middle;">precision_manufacturing</span>
                            <span class="text-xs font-bold text-primary bg-status-success px-2 py-1 rounded">+12.5%</span>
                        </div>
                        <p class="text-label-sm text-secondary uppercase tracking-tight">Today's Production</p>
                        <h3 class="font-headline-md text-headline-md text-text-main mt-1">1,240 <span class="text-body-sm font-normal text-secondary">units</span></h3>
                        <div class="mt-4 h-8 w-full">
                            <svg class="w-full h-full overflow-visible" viewBox="0 0 100 20">
                                <path d="M0 15 Q 10 5, 20 12 T 40 8 T 60 14 T 80 5 T 100 10" fill="none" stroke="#15803d" stroke-width="2" vector-effect="non-scaling-stroke"></path>
                            </svg>
                        </div>
                    </div>
                    <!-- KPI 2 -->
                    <div class="bg-white p-5 rounded-xl border border-border-subtle shadow-sm hover:shadow-md transition-shadow">
                        <div class="flex justify-between items-start mb-2">
                            <span class="material-symbols-outlined text-primary bg-primary/10 p-2 rounded-lg" style="font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; vertical-align: middle;">timer</span>
                            <span class="text-xs font-bold text-primary bg-status-success px-2 py-1 rounded">+3.2%</span>
                        </div>
                        <p class="text-label-sm text-secondary uppercase tracking-tight">Avg. Machine Uptime</p>
                        <h3 class="font-headline-md text-headline-md text-text-main mt-1">{{ stats()?.averageUtilizationPct?.toFixed(1) || '94.8' }} <span class="text-body-sm font-normal text-secondary">%</span></h3>
                        <div class="mt-4 h-8 w-full">
                            <svg class="w-full h-full overflow-visible" viewBox="0 0 100 20">
                                <path d="M0 10 Q 15 15, 30 5 T 60 12 T 90 8 T 100 15" fill="none" stroke="#15803d" stroke-width="2" vector-effect="non-scaling-stroke"></path>
                            </svg>
                        </div>
                    </div>
                    <!-- KPI 3 -->
                    <div class="bg-white p-5 rounded-xl border border-border-subtle shadow-sm hover:shadow-md transition-shadow">
                        <div class="flex justify-between items-start mb-2">
                            <span class="material-symbols-outlined text-primary bg-primary/10 p-2 rounded-lg" style="font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; vertical-align: middle;">error</span>
                            <span class="text-xs font-bold text-error bg-status-error px-2 py-1 rounded">-4.1%</span>
                        </div>
                        <p class="text-label-sm text-secondary uppercase tracking-tight">Rejection Rate</p>
                        <h3 class="font-headline-md text-headline-md text-text-main mt-1">0.82 <span class="text-body-sm font-normal text-secondary">%</span></h3>
                        <div class="mt-4 h-8 w-full">
                            <svg class="w-full h-full overflow-visible" viewBox="0 0 100 20">
                                <path d="M0 5 Q 25 15, 50 8 T 75 12 T 100 5" fill="none" stroke="#ba1a1a" stroke-width="2" vector-effect="non-scaling-stroke"></path>
                            </svg>
                        </div>
                    </div>
                    <!-- KPI 4 -->
                    <div class="bg-white p-5 rounded-xl border border-border-subtle shadow-sm hover:shadow-md transition-shadow">
                        <div class="flex justify-between items-start mb-2">
                            <span class="material-symbols-outlined text-primary bg-primary/10 p-2 rounded-lg" style="font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; vertical-align: middle;">pending_actions</span>
                            <span class="text-xs font-bold text-secondary bg-surface-container px-2 py-1 rounded">Stable</span>
                        </div>
                        <p class="text-label-sm text-secondary uppercase tracking-tight">Jobs in Queue</p>
                        <h3 class="font-headline-md text-headline-md text-text-main mt-1">42 <span class="text-body-sm font-normal text-secondary">cards</span></h3>
                        <div class="mt-4 h-8 w-full">
                            <svg class="w-full h-full overflow-visible" viewBox="0 0 100 20">
                                <path d="M0 10 H 100" fill="none" stroke="#565e74" stroke-dasharray="4 2" stroke-width="2" vector-effect="non-scaling-stroke"></path>
                            </svg>
                        </div>
                    </div>
                </section>

                <!-- Production Overview & Machine Status Grid -->
                <div class="grid grid-cols-12 gap-8">
                    <!-- Progress Rings -->
                    <div class="col-span-12 lg:col-span-4 bg-white p-6 rounded-xl border border-border-subtle shadow-sm space-y-6">
                        <h4 class="font-headline-sm text-headline-sm text-text-main">Live Operations</h4>
                        <div class="flex flex-col items-center gap-8 py-4">
                            <!-- Ring 1 -->
                            <div class="relative w-32 h-32 flex items-center justify-center">
                                <svg class="w-full h-full transform -rotate-90">
                                    <circle class="text-surface-container-low" cx="64" cy="64" fill="transparent" r="56" stroke="currentColor" stroke-width="8"></circle>
                                    <circle class="text-primary" cx="64" cy="64" fill="transparent" r="56" stroke="currentColor" stroke-dasharray="351.8" stroke-dashoffset="88" stroke-width="8"></circle>
                                </svg>
                                <div class="absolute inset-0 flex flex-col items-center justify-center">
                                    <span class="text-headline-md font-black">75%</span>
                                    <span class="text-[10px] text-secondary font-bold uppercase">Laser Jobs</span>
                                </div>
                            </div>
                            <!-- Ring 2 -->
                            <div class="relative w-32 h-32 flex items-center justify-center">
                                <svg class="w-full h-full transform -rotate-90">
                                    <circle class="text-surface-container-low" cx="64" cy="64" fill="transparent" r="56" stroke="currentColor" stroke-width="8"></circle>
                                    <circle class="text-secondary" cx="64" cy="64" fill="transparent" r="56" stroke="currentColor" stroke-dasharray="351.8" stroke-dashoffset="140" stroke-width="8"></circle>
                                </svg>
                                <div class="absolute inset-0 flex flex-col items-center justify-center">
                                    <span class="text-headline-md font-black">60%</span>
                                    <span class="text-[10px] text-secondary font-bold uppercase">Bending Queue</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Machine Status Cards -->
                    <div class="col-span-12 lg:col-span-8 space-y-4">
                        <div class="flex justify-between items-center mb-2">
                            <h4 class="font-headline-sm text-headline-sm text-text-main">Active Machinery</h4>
                            <button class="text-primary text-label-md font-bold hover:underline">View All</button>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            
                            <div *ngFor="let m of machines(); let i = index" 
                                 class="bg-white p-5 rounded-xl border shadow-sm transition-colors"
                                 [ngClass]="{
                                    'border-border-subtle hover:border-primary/30': m.status !== 'Under Maintenance',
                                    'border-l-4 border-l-error border-y-border-subtle border-r-border-subtle': m.status === 'Under Maintenance'
                                 }">
                                <div class="flex justify-between items-center mb-4">
                                    <div>
                                        <h5 class="font-bold text-on-surface">{{ m.name }}</h5>
                                        <p class="text-xs text-on-surface-variant">Cap: {{ m.capacity }}</p>
                                    </div>
                                    <!-- Dynamic Badge based on status -->
                                    <span *ngIf="m.status === 'Active'" class="bg-status-success text-primary text-[10px] font-bold px-2 py-1 rounded-full flex items-center gap-1">
                                        <span class="w-1.5 h-1.5 bg-primary rounded-full animate-pulse"></span> Running
                                    </span>
                                    <span *ngIf="m.status === 'Idle'" class="bg-surface-container text-secondary text-[10px] font-bold px-2 py-1 rounded-full">
                                        Idle
                                    </span>
                                    <span *ngIf="m.status === 'Under Maintenance'" class="bg-status-error text-error text-[10px] font-bold px-2 py-1 rounded-full">
                                        Maintenance
                                    </span>
                                </div>
                                <div class="space-y-3">
                                    <!-- Fallback Data mapping since API doesn't provide everything -->
                                    <div class="flex justify-between text-xs">
                                        <span class="text-secondary" *ngIf="m.status === 'Active'">Current Job</span>
                                        <span class="text-secondary" *ngIf="m.status === 'Idle'">Next Job</span>
                                        <span class="text-secondary" *ngIf="m.status === 'Under Maintenance'">Expected Up</span>
                                        
                                        <span class="font-mono font-bold" *ngIf="m.status !== 'Under Maintenance'">#JC-2024-0{{ 892 + i }}</span>
                                        <span class="font-bold" *ngIf="m.status === 'Under Maintenance'">2:45 PM</span>
                                    </div>
                                    <div class="space-y-1">
                                        <div class="flex justify-between text-[10px] font-bold"
                                             [ngClass]="m.status === 'Under Maintenance' ? 'text-error' : 'text-secondary'">
                                            <span *ngIf="m.status !== 'Under Maintenance'">UTILIZATION</span>
                                            <span *ngIf="m.status === 'Under Maintenance'">HEALTH - Critical</span>
                                            <span *ngIf="m.status !== 'Under Maintenance'">{{ m.status === 'Active' ? (88 - i*12) : 0 }}%</span>
                                        </div>
                                        <div class="w-full h-2 bg-surface-container-low rounded-full overflow-hidden">
                                            <div class="h-full rounded-full"
                                                 [ngClass]="{
                                                     'bg-primary': m.status === 'Active',
                                                     'bg-secondary opacity-20': m.status === 'Idle',
                                                     'bg-error': m.status === 'Under Maintenance'
                                                 }"
                                                 [style.width.%]="m.status === 'Active' ? (88 - i*12) : (m.status === 'Under Maintenance' ? 15 : 0)">
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            <!-- If no machines -->
                            <div *ngIf="!machines().length" class="col-span-12 text-center py-6 text-secondary">
                                No active machines found in the factory floor.
                            </div>
                            
                        </div>
                    </div>
                </div>

                <!-- Recent Jobs Table -->
                <section class="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
                    <div class="px-6 py-4 border-b border-border-subtle flex justify-between items-center">
                        <h4 class="font-headline-sm text-headline-sm text-text-main">Recent Production Jobs</h4>
                        <div class="flex gap-2">
                            <button class="p-2 border border-outline-variant rounded-lg hover:bg-surface-container-low transition-colors">
                                <span class="material-symbols-outlined text-[20px]" style="font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; vertical-align: middle;">filter_list</span>
                            </button>
                            <button class="p-2 border border-outline-variant rounded-lg hover:bg-surface-container-low transition-colors">
                                <span class="material-symbols-outlined text-[20px]" style="font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; vertical-align: middle;">download</span>
                            </button>
                        </div>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left border-collapse">
                            <thead class="bg-surface-container-low text-on-surface-variant text-[10px] font-black uppercase tracking-widest">
                                <tr>
                                    <th class="px-6 py-4">Job Card</th>
                                    <th class="px-6 py-4">Customer</th>
                                    <th class="px-6 py-4">Material / Thk</th>
                                    <th class="px-6 py-4">Machine</th>
                                    <th class="px-6 py-4">Status</th>
                                    <th class="px-6 py-4">Progress</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-border-subtle">
                                <tr *ngFor="let rep of stats()?.recentReports ?? []; let i = index" class="hover:bg-surface-container-lowest transition-colors group cursor-pointer" [routerLink]="['/production-report', rep.job_card_id]">
                                    <td class="px-6 py-4 font-mono text-sm font-bold text-primary">{{ rep.job_num }}</td>
                                    <td class="px-6 py-4">
                                        <div class="flex items-center gap-2">
                                            <div class="w-6 h-6 rounded bg-surface-container-high flex items-center justify-center text-[10px] font-bold uppercase text-on-surface">{{ rep.client_name | slice:0:2 }}</div>
                                            <span class="text-sm font-medium text-on-surface">{{ rep.client_name }}</span>
                                        </div>
                                    </td>
                                    <td class="px-6 py-4 text-sm text-secondary">{{ rep.material_name }} / {{ rep.thickness }}</td>
                                    <td class="px-6 py-4 text-sm text-secondary">Laser 0{{ (i % 3) + 1 }}</td>
                                    <td class="px-6 py-4">
                                        <span class="px-2 py-1 rounded-full text-[10px] font-bold"
                                              [ngClass]="i % 3 === 0 ? 'bg-status-success text-primary' : 'bg-surface-container text-secondary'">
                                            {{ i % 3 === 0 ? 'In Progress' : 'Queued' }}
                                        </span>
                                    </td>
                                    <td class="px-6 py-4">
                                        <div class="flex items-center gap-3">
                                            <div class="flex-1 h-1.5 bg-surface-container-low rounded-full">
                                                <div class="h-full rounded-full" 
                                                     [ngClass]="i % 3 === 0 ? 'bg-primary' : 'bg-secondary opacity-20'"
                                                     [style.width.%]="i % 3 === 0 ? (72 - i*5) : 0"></div>
                                            </div>
                                            <span class="text-xs font-bold text-on-surface">{{ i % 3 === 0 ? (72 - i*5) : 0 }}%</span>
                                        </div>
                                    </td>
                                </tr>
                                <tr *ngIf="!stats()?.recentReports?.length">
                                    <td colspan="6" class="px-6 py-8 text-center text-secondary">No recent production jobs found.</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
            
            <!-- Right Utility Sidebar -->
            <div class="col-span-12 xl:col-span-3 space-y-8">
                <!-- Today's Targets -->
                <section class="bg-white p-6 rounded-xl border border-border-subtle shadow-sm">
                    <h4 class="font-headline-sm text-headline-sm text-text-main mb-6">Today's Targets</h4>
                    <div class="space-y-6">
                        <div class="space-y-2">
                            <div class="flex justify-between items-center">
                                <span class="text-label-md text-secondary">Laser Cutting</span>
                                <span class="text-label-md font-bold text-on-surface">840/1000m</span>
                            </div>
                            <div class="w-full h-2 bg-surface-container-low rounded-full overflow-hidden">
                                <div class="h-full bg-primary rounded-full w-[84%]"></div>
                            </div>
                        </div>
                        <div class="space-y-2">
                            <div class="flex justify-between items-center">
                                <span class="text-label-md text-secondary">Sheet Bending</span>
                                <span class="text-label-md font-bold text-on-surface">320/500 units</span>
                            </div>
                            <div class="w-full h-2 bg-surface-container-low rounded-full overflow-hidden">
                                <div class="h-full bg-primary rounded-full w-[64%]"></div>
                            </div>
                        </div>
                        <div class="space-y-2">
                            <div class="flex justify-between items-center">
                                <span class="text-label-md text-secondary">Dispatch Target</span>
                                <span class="text-label-md font-bold text-on-surface">12/15 lots</span>
                            </div>
                            <div class="w-full h-2 bg-surface-container-low rounded-full overflow-hidden">
                                <div class="h-full bg-primary rounded-full w-[80%]"></div>
                            </div>
                        </div>
                    </div>
                    <div class="mt-8 pt-6 border-t border-border-subtle">
                        <button class="w-full py-3 bg-surface-container-low text-primary font-bold text-label-md rounded-lg hover:bg-surface-container-high transition-colors">Adjust Daily Quota</button>
                    </div>
                </section>

                <!-- Machine Health Summary -->
                <section class="bg-white p-6 rounded-xl border border-border-subtle shadow-sm">
                    <h4 class="font-headline-sm text-headline-sm text-text-main mb-6">Health Alerts</h4>
                    <div class="space-y-4">
                        <div class="p-4 bg-status-error border border-error/10 rounded-lg flex gap-4">
                            <span class="material-symbols-outlined text-error" style="font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; vertical-align: middle;">warning</span>
                            <div>
                                <p class="text-sm font-bold text-on-error-container leading-tight">VMC 03 Overheating</p>
                                <p class="text-[11px] text-error mt-1">Sensor detected 85°C. Cooling cycle initiated automatically.</p>
                            </div>
                        </div>
                        <div class="p-4 bg-surface-container-low border border-outline-variant/30 rounded-lg flex gap-4">
                            <span class="material-symbols-outlined text-secondary" style="font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; vertical-align: middle;">info</span>
                            <div>
                                <p class="text-sm font-bold text-on-secondary-container leading-tight">Laser 02 Maintenance</p>
                                <p class="text-[11px] text-on-secondary-container mt-1">Scheduled filter cleaning in 4 operating hours.</p>
                            </div>
                        </div>
                        <div class="p-4 bg-status-success border border-primary/10 rounded-lg flex gap-4">
                            <span class="material-symbols-outlined text-primary" style="font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; vertical-align: middle;">check_circle</span>
                            <div>
                                <p class="text-sm font-bold text-primary leading-tight">Network Calibration</p>
                                <p class="text-[11px] text-primary mt-1">All IoT sensors calibrated successfully at 08:00 AM.</p>
                            </div>
                        </div>
                    </div>
                </section>

                <!-- Quick Support Contact -->
                <section class="bg-primary p-6 rounded-xl shadow-xl shadow-primary/20 relative overflow-hidden">
                    <div class="relative z-10 text-white space-y-2">
                        <h5 class="font-bold">Need Tech Support?</h5>
                        <p class="text-xs opacity-80">Our specialized engineers are available 24/7 for machinery emergencies.</p>
                        <button class="bg-white text-primary px-4 py-2 rounded-lg font-bold text-xs mt-4 flex items-center gap-2">
                            <span class="material-symbols-outlined text-sm" style="font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; vertical-align: middle;">support_agent</span>
                            Call Engineering
                        </button>
                    </div>
                    <span class="material-symbols-outlined absolute -right-4 -bottom-4 text-[100px] text-white/10 rotate-12" style="font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; vertical-align: middle;">engineering</span>
                </section>
            </div>
        </div>
    </div>
  `
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  stats = signal<DashboardStats | null>(null);
  machines = signal<any[]>([]);

  canAccessProcurement(): boolean {
    return this.auth.hasAnyPermission(...PROCUREMENT_PERMISSIONS);
  }

  canAccessJobCards(): boolean {
    return canAccessJobCardRegister(this.auth);
  }

  canManageVendors(): boolean {
    return this.auth.hasPermission('vendors.view');
  }

  ngOnInit() {
    this.loadStats();
    this.loadMachines();
  }

  loadStats() {
    this.api.get<DashboardStats>('production-reports/analytics/summary').subscribe({
      next: res => this.stats.set(res),
      error: err => console.error(err)
    });
  }

  loadMachines() {
    this.api.get<{ machines?: unknown[] } | unknown[]>('machines').subscribe({
      next: res => this.machines.set(extractListItems(res)),
      error: err => {
        console.error(err);
        this.machines.set([]);
      }
    });
  }
}
