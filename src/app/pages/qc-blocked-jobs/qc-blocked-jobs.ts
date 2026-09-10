import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-variance-rework-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title class="!text-base !font-bold">Variance / Rework Required</h2>
    <mat-dialog-content class="!text-sm !flex !flex-col !gap-3">
      <p>Job Card #{{ data.job.job_id }} has been blocked due to: {{ data.job.reason }}</p>
      
      <div class="flex flex-col gap-1">
        <label class="text-xs font-semibold text-gray-700">Rework Quantity Required:</label>
        <input type="number" [(ngModel)]="reworkQty" class="border rounded p-2 text-sm w-full" />
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-xs font-semibold text-gray-700">Material Source / Action:</label>
        <select [(ngModel)]="materialSource" class="border rounded p-2 text-sm w-full">
          <option value="Scrap">Use Scrap Material</option>
          <option value="Fresh Sheet">Use Fresh Sheet</option>
          <option value="Short Close">Short Close (Accept Variance)</option>
        </select>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end" class="!gap-2">
      <button mat-button (click)="close()">Cancel</button>
      <button mat-flat-button color="primary" (click)="submit()">Submit & Activate</button>
    </mat-dialog-actions>
  `,
})
export class VarianceReworkDialogComponent implements OnInit {
  data = inject(MAT_DIALOG_DATA);
  dialogRef = inject(MatDialogRef);
  materialSource = 'Scrap';
  reworkQty = 0;

  ngOnInit() {
    // Admin manually types rework quantity based on the reason/report
  }

  submit() {
    this.dialogRef.close({ material_source: this.materialSource, rework_qty: this.reworkQty });
  }
  close() {
    this.dialogRef.close(null);
  }
}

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

    // The API maps qc_block_stage to 'stage' and cutting_qc_actual_qty to 'reported_qty'
    // It doesn't return job_qty directly here, but we can assume if it's 'Cutting QC' and has a mismatch reason
    const isCuttingMismatch = job.stage === 'Cutting QC' && job.reason && job.reason.includes('Variance');
    
    // We will just open the Variance dialog for any Cutting QC block to be safe,
    // or rely on the stage and reported_qty
    if (job.stage === 'Cutting QC') {
      this.dialog.open(VarianceReworkDialogComponent, {
        width: '450px',
        disableClose: true,
        data: { job }
      }).afterClosed().subscribe((result) => {
        if (result) {
          this.unblockingJobId.set(job.id);
          this.api.post(`job-cards/${job.id}/unblock-qc`, result).subscribe({
            next: () => {
              this.notification.success(`Job activated successfully.`);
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
      return;
    }

    this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      disableClose: true,
      data: {
        title: 'Activate Job',
        message: `Are you sure you want to activate Job Card #${job.job_number}? This will unblock it and move it to the appropriate stage.`,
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
