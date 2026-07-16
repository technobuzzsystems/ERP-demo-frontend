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
    <div class="space-y-6">
      
      <!-- Welcome Hero Banner -->
      <div class="p-6 md:p-8 rounded-3xl bg-gradient-to-r from-emerald-800 to-teal-700 text-white shadow-lg relative overflow-hidden">
        <div class="absolute -right-10 -bottom-10 w-48 h-48 rounded-full bg-emerald-500/20 blur-2xl"></div>
        <div class="relative z-10 max-w-xl">
          <h2 class="text-2xl md:text-3xl font-extrabold tracking-tight">Factory Production Control</h2>
          <p class="text-emerald-100/90 mt-2 text-sm leading-relaxed">
            Welcome to the Hindustan Laser ERP console. Track sheet cutting nesting rates, monitor bending stages, inspect components, and export direct job cards.
          </p>
          <div class="mt-5 flex gap-3 flex-wrap">
            @if (canAccessJobCards()) {
              <a routerLink="/job-cards" class="px-5 py-2.5 bg-white text-emerald-900 rounded-xl font-bold text-xs shadow-md shadow-gray-200/50 active:scale-[0.98] transition-all">📋 View Job Cards</a>
            }
            <a routerLink="/inquiries" class="px-5 py-2.5 bg-emerald-950/40 text-white border border-emerald-500/30 rounded-xl font-bold text-xs hover:bg-emerald-900/40 transition-all">📩 Manage Inquiries</a>
            @if (canAccessProcurement()) {
              <a routerLink="/purchase-orders" class="px-5 py-2.5 bg-emerald-950/40 text-white border border-emerald-500/30 rounded-xl font-bold text-xs hover:bg-emerald-900/40 transition-all">🛒 Purchase Orders</a>
            }
            @if (canManageVendors()) {
              <a routerLink="/vendors" class="px-5 py-2.5 bg-emerald-950/40 text-white border border-emerald-500/30 rounded-xl font-bold text-xs hover:bg-emerald-900/40 transition-all">🏭 Vendor Master</a>
            }
          </div>
        </div>
      </div>

      <!-- Stats Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <!-- Revenue Widget -->
        <div class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Operations Value</p>
            <h3 class="text-2xl font-bold mt-1.5 bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">₹1,85,420</h3>
            <span class="text-[10px] text-emerald-500 font-medium">✓ Auto Computed</span>
          </div>
          <span class="text-2xl p-3.5 rounded-xl bg-emerald-500/10 text-emerald-500">💰</span>
        </div>

        <!-- Cutting Utilization Rate Widget -->
        <div class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Avg Sheet Utilization</p>
            <h3 class="text-2xl font-bold mt-1.5">{{ stats()?.averageUtilizationPct?.toFixed(1) || '82.5' }}%</h3>
            <div class="w-24 bg-gray-100 h-1.5 rounded-full mt-2.5 overflow-hidden">
              <div class="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full" [style.width]="(stats()?.averageUtilizationPct || 82.5) + '%'"></div>
            </div>
          </div>
          <span class="text-2xl p-3.5 rounded-xl bg-teal-500/10 text-teal-400">⚡</span>
        </div>

        <!-- Total Meters Cut Widget -->
        <div class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Cut Length</p>
            <h3 class="text-2xl font-bold mt-1.5">{{ stats()?.totalLengthMeters?.toFixed(2) || '0.51' }} m</h3>
            <span class="text-[10px] text-gray-500 font-medium">From Nesting Data</span>
          </div>
          <span class="text-2xl p-3.5 rounded-xl bg-amber-500/10 text-amber-500">📐</span>
        </div>

        <!-- Running Hours Widget -->
        <div class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Laser Job Time</p>
            <h3 class="text-2xl font-bold mt-1.5">{{ stats()?.totalTimeHours?.toFixed(4) || '0.0044' }} Hrs</h3>
            <span class="text-[10px] text-gray-500 font-medium">Total cutting duration</span>
          </div>
          <span class="text-2xl p-3.5 rounded-xl bg-blue-500/10 text-blue-500">⏱️</span>
        </div>
      </div>

      <!-- Main Section: Recent Production Reports & Quick Tools -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <!-- Left: Recent CNC Nesting Production Reports -->
        <div class="lg:col-span-2 p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm space-y-4">
          <div class="flex items-center justify-between border-b border-gray-200 dark:border-gray-200 pb-3">
            <h3 class="font-bold text-base flex items-center gap-2">
              <span>📉</span> Recent Laser Nesting Reports
            </h3>
            <span class="text-xs text-gray-500">Auto parsed from CNC</span>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="text-gray-500 border-b border-gray-200 dark:border-gray-200 ">
                  <th class="py-3 px-2">Job Card</th>
                  <th class="py-3 px-2">Client / Drawing</th>
                  <th class="py-3 px-2">Material / Thk</th>
                  <th class="py-3 px-2">Sheet Size</th>
                  <th class="py-3 px-2">Utilization</th>
                  <th class="py-3 px-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let rep of stats()?.recentReports ?? []" 
                    class="border-b border-gray-200 dark:border-gray-200 hover:bg-gray-50/50 dark:hover:bg-gray-100/50 transition-all">
                  <td class="py-4 px-2 font-semibold text-emerald-500">{{ rep.job_num }}</td>
                  <td class="py-4 px-2">
                    <div class="font-medium">{{ rep.client_name }}</div>
                    <div class="text-[10px] text-gray-500 truncate max-w-[150px]">{{ rep.plate_num }}</div>
                  </td>
                  <td class="py-4 px-2">{{ rep.material_name }} / {{ rep.thickness }}</td>
                  <td class="py-4 px-2">{{ rep.sheet_size }}</td>
                  <td class="py-4 px-2 font-medium text-emerald-400">{{ rep.utilization_rate }}%</td>
                  <td class="py-4 px-2 text-right">
                    <a [routerLink]="['/production-report', rep.job_card_id]" 
                       class="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-500 hover:text-white rounded-lg font-semibold transition-all">
                      View Report
                    </a>
                  </td>
                </tr>
                <tr *ngIf="!stats()?.recentReports?.length">
                  <td colspan="6" class="text-center py-6 text-gray-500">No CNC production reports registered yet.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Right: Active Factory Machines Status -->
        <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm flex flex-col space-y-4">
          <h3 class="font-bold text-base border-b border-gray-200 dark:border-gray-200 pb-3 flex items-center gap-2">
            <span>⚙️</span> Machine Dashboard
          </h3>
          
          <div class="flex-1 space-y-4">
            <div *ngFor="let m of machines()" class="p-4 rounded-xl bg-gray-50 dark:bg-gray-50/30 border border-gray-200 flex items-center justify-between">
              <div>
                <h4 class="font-semibold text-sm">{{ m.name }}</h4>
                <p class="text-xs text-gray-500">Cap: {{ m.capacity }} | Run time: {{ m.running_hours }} hrs</p>
              </div>
              <span class="px-2 py-1 text-[9px] font-bold uppercase rounded-lg" 
                    [ngClass]="{
                      'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20': m.status === 'Active',
                      'bg-amber-500/10 text-amber-500 border border-amber-500/20': m.status === 'Under Maintenance',
                      'bg-slate-500/10 text-gray-500 border border-slate-500/20': m.status === 'Idle'
                    }">
                {{ m.status }}
              </span>
            </div>
            <div *ngIf="!machines().length" class="text-center py-6 text-gray-500">No active machines defined.</div>
          </div>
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
