import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-qc-blocked-jobs',
  standalone: true,
  imports: [CommonModule, RouterLink, DatePipe],
  templateUrl: './qc-blocked-jobs.html',
})
export class QcBlockedJobsComponent implements OnInit {
  private api = inject(ApiService);
  private notification = inject(NotificationService);
  private dialog = inject(MatDialog);

  loading = signal(false);
  blockedJobs = signal<any[]>([]);
  unblockingJobId = signal<number | null>(null);

  ngOnInit() {
    this.fetchBlockedJobs();
  }

  fetchBlockedJobs() {
    this.loading.set(true);
    this.api.get<any>('dashboard/admin').subscribe({
      next: (res) => {
        this.blockedJobs.set(res.blockedJobs || []);
        this.loading.set(false);
      },
      error: () => {
        this.notification.error('Failed to load blocked jobs');
        this.loading.set(false);
      }
    });
  }

  activateBlockedJob(job: any) {
    if (!job?.id || this.unblockingJobId()) return;

    this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      disableClose: true,
      data: {
        title: 'Activate Job?',
        message: `Are you sure you want to activate job ${job.job_id}? It will proceed to the next stage.`,
        confirmText: 'Activate',
        cancelText: 'Cancel',
        tone: 'primary',
      } as ConfirmDialogData,
    }).afterClosed().subscribe((confirmed) => {
      if (confirmed) {
        this.unblockingJobId.set(job.id);
        this.api.post(`job-cards/${job.id}/unblock-qc`, {}).subscribe({
          next: () => {
            this.notification.success(`Job activated. It can now proceed to the next stage.`);
            this.unblockingJobId.set(null);
            this.fetchBlockedJobs();
          },
          error: (err: any) => {
            this.unblockingJobId.set(null);
            this.notification.error(err?.error?.error || 'Failed to activate job card.');
          },
        });
      }
    });
  }
}
