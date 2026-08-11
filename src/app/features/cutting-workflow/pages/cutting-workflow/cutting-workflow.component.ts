import { Component, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, switchMap, takeUntil } from 'rxjs';
import { NotificationService } from '../../../../core/services/notification.service';
import { CuttingWorkflowService } from '../../services/cutting-workflow.service';
import {
  CUTTING_PAUSE_REASONS,
  CUTTING_WORKFLOW_TABS,
  CuttingWorkflowTab,
  customerLabel,
  drawingLabel,
  priorityBadgeClass,
  stopReasonLabel,
} from '../../constants/cutting-workflow.config';

@Component({
  selector: 'app-cutting-workflow',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cutting-workflow.component.html',
  styleUrl: './cutting-workflow.component.scss',
})
export class CuttingWorkflowComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly workflowService = inject(CuttingWorkflowService);
  private readonly notification = inject(NotificationService);
  private readonly destroy$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<void>();

  readonly tabs = CUTTING_WORKFLOW_TABS;
  readonly pauseReasons = CUTTING_PAUSE_REASONS;
  readonly customerLabel = customerLabel;
  readonly drawingLabel = drawingLabel;
  readonly priorityBadgeClass = priorityBadgeClass;
  readonly stopReasonLabel = stopReasonLabel;

  activeTab = signal<CuttingWorkflowTab>('pending');
  jobCards = signal<any[]>([]);
  loading = signal(false);
  actionLoading = signal(false);
  total = signal(0);
  page = signal(1);
  limit = signal(25);
  limitOptions = [5, 10, 25, 50];
  Math = Math;

  onLimitChange(newLimit: number | string): void {
    this.limit.set(Number(newLimit));
    this.page.set(1);
    this.reload$.next();
  }
  totalPages = signal(1);
  searchQuery = '';

  showStopDialog = signal(false);
  stopTargetJob = signal<any | null>(null);
  stopReason = '';
  stopReasonNote = '';

  ngOnInit(): void {
    const cuttingTab = this.route.snapshot.data['cuttingTab'] as CuttingWorkflowTab | undefined;
    if (cuttingTab) {
      this.activeTab.set(cuttingTab);
    }

    this.reload$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          return this.workflowService.getJobs(this.activeTab(), this.buildQueryParams());
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res) => {
          this.jobCards.set(res.jobCards ?? []);
          this.total.set(res.total ?? 0);
          this.page.set(res.page ?? 1);
          this.limit.set(res.limit ?? 12);
          this.totalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 25))));
          this.loading.set(false);
        },
        error: (err: { error?: { error?: string } }) => {
          this.loading.set(false);
          this.notification.error(err?.error?.error || 'Failed to load cutting jobs.');
        },
      });

    this.search$
      .pipe(debounceTime(300), takeUntil(this.destroy$))
      .subscribe(() => {
        this.page.set(1);
        this.reload$.next();
      });

    this.reload$.next();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  selectTab(tab: CuttingWorkflowTab): void {
    if (this.activeTab() === tab) return;
    this.activeTab.set(tab);
    this.page.set(1);
    this.reload$.next();
  }

  pageTitle(): string {
    return this.tabConfig(this.activeTab())?.label ?? 'Cutting Jobs';
  }

  jobStatusClass(status: string): string {
    const map: Record<string, string> = {
      Pending: 'bg-slate-500/10 text-gray-500 border-slate-500/20',
      Cutting: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
      'Cutting QC': 'bg-sky-500/10 text-sky-400 border-sky-500/20',
      Bending: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
      'Bending QC': 'bg-violet-500/10 text-violet-400 border-violet-500/20',
      Invoicing: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      Dispatch: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
      Completed: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
    };
    return map[status] ?? 'bg-slate-500/10 text-gray-500 border-slate-500/20';
  }

  workflowTabLabel(): string {
    switch (this.activeTab()) {
      case 'pending': return 'Pending';
      case 'in_progress': return 'In Progress';
      case 'stopped': return 'Stopped';
      case 'completed': return 'Completed';
      default: return '';
    }
  }

  onSearchChange(): void {
    this.search$.next();
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.reload$.next();
  }

  tabConfig(tab: CuttingWorkflowTab) {
    return this.tabs.find((item) => item.key === tab);
  }

  currentRoute(): string {
    return this.router.url.split('?')[0];
  }

  confirmStart(job: any): void {
    if (!confirm(`Start cutting job ${job.job_number}?`)) return;
    this.runWorkflow(job, 'start_cutting', 'Job started successfully.');
  }

  openStopDialog(job: any): void {
    this.stopTargetJob.set(job);
    this.stopReason = '';
    this.stopReasonNote = '';
    this.showStopDialog.set(true);
  }

  closeStopDialog(): void {
    this.showStopDialog.set(false);
    this.stopTargetJob.set(null);
    this.stopReason = '';
    this.stopReasonNote = '';
  }

  confirmStop(): void {
    const job = this.stopTargetJob();
    if (!job) return;

    if (!this.stopReason) {
      this.notification.error('Please select a stop reason.');
      return;
    }

    if (this.stopReason === 'Other' && !this.stopReasonNote.trim()) {
      this.notification.error('Please enter details for the stop reason.');
      return;
    }

    this.runWorkflow(
      job,
      'pause_cutting',
      'Job stopped successfully.',
      {
        pause_reason: this.stopReason,
        pause_reason_note: this.stopReason === 'Other' ? this.stopReasonNote.trim() : null,
      },
      () => this.closeStopDialog()
    );
  }

  confirmResume(job: any): void {
    if (!confirm(`Resume job ${job.job_number}?`)) return;
    this.runWorkflow(job, 'resume_cutting', 'Job resumed successfully.');
  }

  confirmComplete(job: any): void {
    if (!confirm(`Mark job ${job.job_number} as cutting complete and send to QC?`)) return;
    this.runWorkflow(job, 'complete_cutting', 'Job sent to Cutting QC for inspection.');
  }

  private runWorkflow(
    job: any,
    action: string,
    successMessage: string,
    payload: Record<string, unknown> = {},
    onSuccess?: () => void
  ): void {
    this.actionLoading.set(true);
    this.workflowService.runAction(job.id, action, payload).subscribe({
      next: () => {
        this.notification.success(successMessage);
        this.actionLoading.set(false);
        onSuccess?.();
        this.reload$.next();
      },
      error: (err: { error?: { error?: string } }) => {
        this.actionLoading.set(false);
        this.notification.error(err?.error?.error || 'Action failed.');
      },
    });
  }

  private buildQueryParams(): Record<string, string | number> {
    const params: Record<string, string | number> = {
      page: this.page(),
      limit: this.limit(),
    };
    if (this.searchQuery.trim()) {
      params['search'] = this.searchQuery.trim();
    }
    return params;
  }
}
