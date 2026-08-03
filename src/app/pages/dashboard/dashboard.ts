import { Component, inject, signal, computed, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { isDesignerRole, hasOperationalPermissions, canViewJobCharges } from '../../core/constants/role.constants';
import { Router, RouterLink } from '@angular/router';
import { DesignerDashboardComponent } from './designer-dashboard';
import { OperatorDashboardComponent } from './operator-dashboard';

interface JobCardItem {
  id: number;
  job_id: string;
  client: string;
  status: string;
  progress: number;
  material: string;
  operator: string;
  priority: string;
  deadline: string;
}

interface PipelineStage {
  key: string;
  label: string;
  count: number;
  icon: string;
  route: string;
  statusParam?: string;
  color: string;
  jobNumbers: string[];
  jobs: JobCardItem[];
}

interface Workstation {
  id: number;
  code: string;
  name: string;
  type: string;
  capacity: string;
  status: string;
  runningJobNumber: string | null;
  runningJobId: number | null;
  clientName: string | null;
  material: string | null;
  operator: string;
}

interface MaterialStat {
  material: string;
  count: number;
  percentage: number;
}

interface DashboardData {
  totalRevenue: number;
  paidRevenue: number;
  activeJobCards: number;
  pendingChargesCount: number;
  pendingInquiries: number;
  totalCustomers: number;
  activeMachines: number;
  oeePercentage: number;
  jobsInCutting: number;
  jobsInBending: number;
  jobsReadyDispatch: number;
  totalCompletedJobs: number;
  pipeline: PipelineStage[];
  workstations: Workstation[];
  materialDistribution: MaterialStat[];
  criticalJobs: JobCardItem[];
  recentActivities: Array<{
    id: string;
    title: string;
    description: string;
    time: string;
    type: string;
    icon: string;
  }>;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, DesignerDashboardComponent, OperatorDashboardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isDesigner()) {
      <app-designer-dashboard></app-designer-dashboard>
    } @else if (isOperator()) {
      <app-operator-dashboard></app-operator-dashboard>
    } @else {
      <div class="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-300">
        
        <!-- Top Hero & Facility Status Banner -->
        <div class="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs relative overflow-hidden">
          <div class="absolute right-0 top-0 w-80 h-full bg-gradient-to-l from-emerald-50/50 via-slate-50/20 to-transparent pointer-events-none"></div>
          
          <div class="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div class="flex items-center gap-2.5 mb-1.5 flex-wrap">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                  <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  Live Facility Operations
                </span>
                <span class="text-slate-300 hidden sm:inline">•</span>
                <span class="text-xs text-slate-500 font-medium">{{ todayFormatted }}</span>
              </div>

              <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Facility Overview
              </h1>
              
              <p class="text-slate-500 text-xs sm:text-sm font-medium mt-1 max-w-2xl leading-relaxed">
                @if (hasPermission('production.view') || isAdmin()) {
                  Live status: <strong class="font-semibold text-slate-800">{{ dashboardData()?.activeJobCards || 0 }}</strong> active jobs in progress •
                  <strong class="font-semibold text-slate-800">{{ (dashboardData()?.pendingChargesCount || pendingChargesCount()) }}</strong> awaiting unit charges •
                  Facility efficiency at <strong class="font-semibold text-emerald-700">{{ dashboardData()?.oeePercentage || 92 }}%</strong>.
                } @else {
                  Real-time summary of shop floor operations, job queues, and pending tasks.
                }
              </p>
            </div>

            <!-- Header Action Buttons -->
            <div class="flex items-center gap-2.5 flex-wrap shrink-0">
              @if (canViewCharges() && (dashboardData()?.pendingChargesCount || pendingChargesCount()) > 0) {
                <a routerLink="/production/charges"
                   class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 text-xs font-semibold transition-all cursor-pointer shadow-xs">
                  <span class="material-symbols-outlined text-[18px] text-amber-600">payments</span>
                  <span>Add Charges</span>
                  <span class="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 text-[11px] font-bold">
                    {{ dashboardData()?.pendingChargesCount || pendingChargesCount() }}
                  </span>
                </a>
              }

              @if (hasPermission('jobcards.create') || isAdmin()) {
                <button type="button" (click)="navigateToNewJob()"
                        class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm shadow-emerald-600/20 transition-all cursor-pointer">
                  <span class="material-symbols-outlined text-[18px]">add</span>
                  <span>New Job Card</span>
                </button>
              }
            </div>
          </div>
        </div>

        <!-- Core KPI Statistics Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          
          <!-- Card 1: Active Job Cards -->
          @if (hasPermission('jobcards.view') || isAdmin()) {
            <a routerLink="/job-cards"
               class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Job Cards</span>
                <div class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100 group-hover:bg-emerald-100 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">receipt_long</span>
                </div>
              </div>

              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {{ dashboardData()?.activeJobCards || 0 }}
                </div>
                <div class="flex items-center gap-2 mt-1.5 text-[11px] text-slate-500">
                  <span class="font-semibold text-emerald-700">{{ dashboardData()?.jobsInCutting || 0 }}</span> in Cutting •
                  <span class="font-semibold text-blue-700">{{ dashboardData()?.jobsInBending || 0 }}</span> in Bending
                </div>
              </div>
            </a>
          }

          <!-- Card 2: Total Revenue -->
          @if (hasPermission('invoices.view') || isAdmin()) {
            <div class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Invoiced</span>
                <div class="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-100">
                  <span class="material-symbols-outlined text-[20px]">payments</span>
                </div>
              </div>

              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  ₹{{ (dashboardData()?.totalRevenue || 0) | number:'1.0-0' }}
                </div>
                <div class="flex items-center gap-1.5 mt-1.5 text-[11px] text-slate-500">
                  <span class="text-emerald-700 font-semibold">₹{{ (dashboardData()?.paidRevenue || 0) | number:'1.0-0' }}</span> collected
                </div>
              </div>
            </div>
          }

          <!-- Card 3: Pending Inquiries -->
          @if (hasPermission('inquiries.view') || isAdmin()) {
            <a routerLink="/inquiries"
               class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-purple-300 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pending Inquiries</span>
                <div class="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center border border-purple-100 group-hover:bg-purple-100 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">contact_support</span>
                </div>
              </div>

              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {{ dashboardData()?.pendingInquiries || 0 }}
                </div>
                <div class="mt-1.5 text-[11px] text-slate-500 font-medium">
                  Awaiting review & estimation
                </div>
              </div>
            </a>
          }

          <!-- Card 4: Jobs Ready / Dispatch -->
          @if (hasPermission('production.view') || isAdmin()) {
            <div class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Ready for Dispatch</span>
                <div class="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center border border-teal-100">
                  <span class="material-symbols-outlined text-[20px]">local_shipping</span>
                </div>
              </div>

              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {{ dashboardData()?.jobsReadyDispatch || 0 }}
                </div>
                <div class="flex items-center gap-1.5 mt-1.5 text-[11px] text-slate-500">
                  <span>Facility Efficiency:</span>
                  <span class="font-bold text-emerald-700">{{ dashboardData()?.oeePercentage || 92 }}%</span>
                </div>
              </div>
            </div>
          }

        </div>

        <!-- Production Workflow Pipeline with Direct Navigation to Job Cards -->
        @if (hasPermission('production.view') || isAdmin()) {
          <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 class="text-sm sm:text-base font-bold text-slate-900">Production Workflow Pipeline</h2>
                <p class="text-xs text-slate-400 mt-0.5">Click any stage to view matching job cards in the Job Cards screen</p>
              </div>

              <div class="flex items-center gap-2">
                <a routerLink="/job-cards"
                   class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer">
                  <span>View All Job Cards</span>
                  <span class="material-symbols-outlined text-[14px]">arrow_forward</span>
                </a>
              </div>
            </div>

            <!-- 8 Pipeline Stage Cards -->
            <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
              @for (stage of dashboardData()?.pipeline; track stage.key) {
                <div (click)="navigateToStageJobCards(stage)"
                     class="p-3 rounded-xl border border-slate-200/80 bg-slate-50/40 hover:bg-emerald-50/40 hover:border-emerald-300 hover:shadow-sm transition-all text-left flex flex-col justify-between cursor-pointer select-none relative group">
                  
                  <div class="flex items-center justify-between w-full mb-2">
                    <span class="material-symbols-outlined text-[18px] text-slate-400 group-hover:text-emerald-700 transition-colors">
                      {{ stage.icon }}
                    </span>
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold"
                          [ngClass]="{
                            'bg-amber-100 text-amber-800': stage.key === 'charges' && stage.count > 0,
                            'bg-emerald-100 text-emerald-800': stage.count > 0 && stage.key !== 'charges',
                            'bg-slate-200/70 text-slate-600': stage.count === 0
                          }">
                      {{ stage.count }}
                    </span>
                  </div>

                  <div>
                    <div class="flex items-center justify-between">
                      <h4 class="text-xs font-bold text-slate-800 leading-tight group-hover:text-emerald-700 transition-colors">
                        {{ stage.label }}
                      </h4>
                      <span class="material-symbols-outlined text-[14px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                        chevron_right
                      </span>
                    </div>
                    
                    @if (stage.jobNumbers && stage.jobNumbers.length > 0) {
                      <div class="mt-1.5 flex flex-wrap gap-1">
                        <span (click)="navigateToJobSearch(stage.jobNumbers[0], stage, $event)"
                              title="Search this job card"
                              class="text-[10px] font-bold text-emerald-700 bg-emerald-100/90 hover:bg-emerald-200 px-1.5 py-0.5 rounded truncate max-w-full cursor-pointer transition-colors shadow-2xs">
                          {{ stage.jobNumbers[0] }}
                        </span>
                        @if (stage.jobNumbers.length > 1) {
                          <span class="text-[9px] text-slate-400 font-semibold self-center">+{{ stage.jobNumbers.length - 1 }} more</span>
                        }
                      </div>
                    } @else {
                      <p class="text-[10px] text-slate-400 mt-1">0 jobs</p>
                    }
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- Main Middle Section: Filtered Active Jobs & Workstation Statuses (2 cols) vs Material Mix & Activity (1 col) -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          <!-- Left 2 Columns: Selected Stage Jobs Table & Workstations -->
          <div class="lg:col-span-2 space-y-6">
            
            <!-- Live Active Jobs Table (Filtered by selected stage or showing all) -->
            @if (hasPermission('jobcards.view') || isAdmin()) {
              <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div class="flex items-center gap-2">
                      <h3 class="font-bold text-slate-900 text-sm sm:text-base">
                        @if (selectedStage()) {
                          {{ selectedStage()?.label }} Jobs
                        } @else {
                          Live Active Jobs
                        }
                      </h3>
                      <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                        {{ displayedJobs().length }}
                      </span>
                    </div>
                    <p class="text-xs text-slate-400 mt-0.5">
                      @if (selectedStage()) {
                        Showing job cards currently at the <strong>{{ selectedStage()?.label }}</strong> stage.
                      } @else {
                        Real-time status of all jobs currently on the shop floor.
                      }
                    </p>
                  </div>

                  <div class="flex items-center gap-3">
                    @if (selectedStage()) {
                      <button type="button" (click)="openStageWorkflow(selectedStage()!)"
                              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-all cursor-pointer">
                        <span>Go to {{ selectedStage()?.label }} Queue</span>
                        <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
                      </button>
                    } @else {
                      <a routerLink="/job-cards"
                         class="text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer">
                        View All in Register →
                      </a>
                    }
                  </div>
                </div>

                <div class="overflow-x-auto border border-slate-100 rounded-xl">
                  <table class="w-full text-left text-xs border-collapse min-w-[620px]">
                    <thead>
                      <tr class="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200/80">
                        <th class="py-3 px-4">Job Number</th>
                        <th class="py-3 px-4">Client</th>
                        <th class="py-3 px-4">Material</th>
                        <th class="py-3 px-4 text-center">Status</th>
                        <th class="py-3 px-4">Progress</th>
                        <th class="py-3 px-4 text-right">Target Date</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      @for (job of displayedJobs(); track job.id) {
                        <tr class="hover:bg-emerald-50/30 transition-colors cursor-pointer"
                            (click)="openJobCard(job.id)">
                          <td class="py-3 px-4 font-semibold text-emerald-700 hover:text-emerald-800">
                            {{ job.job_id }}
                          </td>
                          <td class="py-3 px-4 text-slate-800 font-medium truncate max-w-[150px]">
                            {{ job.client }}
                          </td>
                          <td class="py-3 px-4 text-slate-500 text-[11px]">
                            {{ job.material }}
                          </td>
                          <td class="py-3 px-4 text-center">
                            <span class="px-2.5 py-0.5 text-[10px] font-semibold uppercase rounded-md"
                                  [ngClass]="{
                                    'bg-emerald-100 text-emerald-800 border border-emerald-200': job.status === 'Ready to Dispatch' || job.status === 'Completed',
                                    'bg-blue-100 text-blue-800 border border-blue-200': job.status === 'Cutting' || job.status === 'Bending',
                                    'bg-indigo-100 text-indigo-800 border border-indigo-200': job.status.includes('QC'),
                                    'bg-amber-100 text-amber-800 border border-amber-200': job.status === 'Pending' || job.status === 'Charges'
                                  }">
                              {{ job.status }}
                            </span>
                          </td>
                          <td class="py-3 px-4 min-w-[120px]">
                            <div class="flex items-center gap-2">
                              <div class="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div class="h-full bg-emerald-500 rounded-full transition-all duration-500" [style.width.%]="job.progress"></div>
                              </div>
                              <span class="text-[11px] font-semibold text-slate-600">{{ job.progress }}%</span>
                            </div>
                          </td>
                          <td class="py-3 px-4 text-right text-slate-500">
                            {{ formatDate(job.deadline) }}
                          </td>
                        </tr>
                      } @empty {
                        <tr>
                          <td colspan="6" class="py-10 text-center text-slate-400 text-xs">
                            @if (selectedStage()) {
                              No active jobs in <strong>{{ selectedStage()?.label }}</strong> stage right now.
                            } @else {
                              No active jobs currently in production.
                            }
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            }

            <!-- Workstation & Machine Health Live Monitor -->
            @if (hasPermission('machines.view') || hasPermission('production.view') || isAdmin()) {
              <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
                <div class="flex items-center justify-between">
                  <div>
                    <h3 class="font-bold text-slate-900 text-sm sm:text-base">Workstation & Machine Status</h3>
                    <p class="text-xs text-slate-400 mt-0.5">Live shop floor machine status and currently executing job cards</p>
                  </div>
                  <a routerLink="/machines" class="text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors">
                    Manage Machines →
                  </a>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  @for (machine of dashboardData()?.workstations; track machine.id) {
                    <div class="p-4 rounded-xl border border-slate-200/70 bg-slate-50/40 hover:border-emerald-300 transition-all flex flex-col justify-between">
                      <div class="flex items-start justify-between gap-2 mb-3">
                        <div class="flex items-center gap-2.5">
                          <div class="w-8 h-8 rounded-lg flex items-center justify-center border"
                               [ngClass]="{
                                 'bg-emerald-50 text-emerald-700 border-emerald-200': machine.status === 'Active',
                                 'bg-slate-100 text-slate-600 border-slate-200': machine.status !== 'Active'
                               }">
                            <span class="material-symbols-outlined text-[18px]">
                              {{ machine.type === 'Laser' ? 'precision_manufacturing' : 'hardware' }}
                            </span>
                          </div>
                          <div>
                            <h4 class="font-bold text-xs text-slate-900 leading-tight">{{ machine.name }}</h4>
                            <span class="text-[10px] text-slate-400">{{ machine.capacity }}</span>
                          </div>
                        </div>

                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                              [ngClass]="{
                                'bg-emerald-100 text-emerald-800 border border-emerald-200': machine.status === 'Active',
                                'bg-slate-100 text-slate-700 border border-slate-200': machine.status !== 'Active'
                              }">
                          <span class="w-1.5 h-1.5 rounded-full"
                                [ngClass]="machine.status === 'Active' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'"></span>
                          {{ machine.status }}
                        </span>
                      </div>

                      <!-- Current Running Job or Idle -->
                      <div class="pt-2.5 border-t border-slate-200/60 text-xs">
                        @if (machine.runningJobNumber) {
                          <div class="flex items-center justify-between text-[11px] mb-1">
                            <span class="text-slate-400">Running Job:</span>
                            <button type="button"
                                    (click)="openJobCard(machine.runningJobId || 0)"
                                    class="font-bold text-emerald-700 hover:underline cursor-pointer">
                              {{ machine.runningJobNumber }}
                            </button>
                          </div>
                          <div class="flex items-center justify-between text-[11px] text-slate-600">
                            <span class="truncate max-w-[140px] font-medium">{{ machine.clientName || 'Customer' }}</span>
                            <span class="text-slate-500 text-[10px]">{{ machine.material }}</span>
                          </div>
                          <div class="mt-1.5 text-[10px] text-slate-400 flex items-center gap-1">
                            <span class="material-symbols-outlined text-[13px]">person</span>
                            <span>Operator: {{ machine.operator }}</span>
                          </div>
                        } @else {
                          <div class="py-2 text-center text-slate-400 text-xs flex items-center justify-center gap-1">
                            <span class="material-symbols-outlined text-[14px]">done_all</span>
                            <span>Idle • Ready for next job queue</span>
                          </div>
                        }
                      </div>
                    </div>
                  }
                </div>
              </div>
            }

          </div>

          <!-- Right 1 Column: Material Processing Breakdown & Live Activity Stream -->
          <div class="space-y-6">
            
            <!-- Material Processing Distribution Analytics -->
            @if (hasPermission('production.view') || isAdmin()) {
              <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
                <div>
                  <h3 class="font-bold text-slate-900 text-sm">Material Mix</h3>
                  <p class="text-xs text-slate-400 mt-0.5">Top materials processed across cutting & bending</p>
                </div>

                <div class="space-y-3.5">
                  @for (mat of dashboardData()?.materialDistribution; track mat.material) {
                    <div class="space-y-1.5">
                      <div class="flex items-center justify-between text-xs font-semibold">
                        <span class="text-slate-700 truncate max-w-[170px]">{{ mat.material }}</span>
                        <div class="flex items-center gap-2">
                          <span class="text-slate-400 text-[11px]">{{ mat.count }} jobs</span>
                          <span class="text-emerald-700 font-bold">{{ mat.percentage }}%</span>
                        </div>
                      </div>
                      <div class="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div class="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-700"
                             [style.width.%]="mat.percentage"></div>
                      </div>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- Dynamic Recent Activities Feed -->
            @if (hasPermission('production.view') || isAdmin()) {
              <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
                <div class="flex items-center justify-between">
                  <h3 class="font-bold text-slate-900 text-sm">Recent Activity</h3>
                  <span class="text-[11px] font-semibold text-slate-400">Live Log</span>
                </div>

                <div class="divide-y divide-slate-100">
                  @for (activity of dashboardData()?.recentActivities; track activity.id) {
                    <div class="py-3 flex items-start gap-3">
                      <div class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border"
                           [ngClass]="{
                             'bg-emerald-50 text-emerald-600 border-emerald-100': activity.type === 'success',
                             'bg-blue-50 text-blue-600 border-blue-100': activity.type === 'invoice',
                             'bg-purple-50 text-purple-600 border-purple-100': activity.type === 'inquiry',
                             'bg-slate-50 text-slate-600 border-slate-200': activity.type === 'general' || activity.type === 'info'
                           }">
                        <span class="material-symbols-outlined text-[16px]">{{ activity.icon }}</span>
                      </div>
                      <div class="flex-1 min-w-0">
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-xs font-semibold text-slate-900 truncate">{{ activity.title }}</span>
                          <span class="text-[10px] text-slate-400 shrink-0 font-medium">{{ activity.time }}</span>
                        </div>
                        <p class="text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">
                          {{ activity.description }}
                        </p>
                      </div>
                    </div>
                  } @empty {
                    <div class="py-6 text-center text-slate-400 text-xs">
                      No recent activities logged today.
                    </div>
                  }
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

  public dashboardData = signal<DashboardData | null>(null);
  public pendingChargesCount = signal(0);
  public selectedStageKey = signal<string | null>(null);

  public selectedStage = computed(() => {
    const key = this.selectedStageKey();
    if (!key) return null;
    const stages = this.dashboardData()?.pipeline || [];
    return stages.find(s => s.key === key) || null;
  });

  public displayedJobs = computed(() => {
    const stage = this.selectedStage();
    if (stage && stage.jobs) {
      return stage.jobs;
    }
    return this.dashboardData()?.criticalJobs || [];
  });

  get todayFormatted(): string {
    return new Date().toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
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

  canViewCharges(): boolean {
    return canViewJobCharges(this.auth);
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

  navigateToNewJob() {
    this.router.navigate(['/job-cards/new']);
  }

  navigateToStageJobCards(stage: PipelineStage) {
    const status = stage.statusParam || stage.label;
    this.router.navigate(['/job-cards'], {
      queryParams: { status }
    });
  }

  navigateToJobSearch(jobNumber: string, stage: PipelineStage, event: MouseEvent) {
    event.stopPropagation();
    this.router.navigate(['/job-cards'], {
      queryParams: { search: jobNumber }
    });
  }

  selectStage(stage: PipelineStage) {
    if (this.selectedStageKey() === stage.key) {
      // Toggle off if already selected
      this.selectedStageKey.set(null);
    } else {
      this.selectedStageKey.set(stage.key);
    }
  }

  clearStageFilter() {
    this.selectedStageKey.set(null);
  }

  openStageWorkflow(stage: PipelineStage) {
    if (stage.route) {
      this.router.navigateByUrl(stage.route);
    }
  }

  openJobCard(jobId: number) {
    if (!jobId) return;
    if (this.auth.hasPermission('jobcards.create')) {
      this.router.navigate(['/job-cards', jobId]);
      return;
    }
    this.router.navigate(['/production/job-cards', jobId, 'view']);
  }

  formatDate(value?: string | null): string {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric'
    });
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
    this.api.get<DashboardData>('dashboard/admin').subscribe({
      next: (data) => {
        this.dashboardData.set(data);
      },
      error: (err) => console.error('Failed to load admin dashboard:', err)
    });
  }
}
