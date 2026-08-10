import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { ArrowLeftIcon, ClipboardCheckIcon, PackageIcon, RepeatIcon } from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular';
import { JobCardService } from '../../../job-card/services/job-card.service';
import { JobCardDetail } from '../../../job-card/models/job-card.model';
import { NotificationService } from '../../../../core/services/notification.service';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-bending-quality-check',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  templateUrl: './bending-quality-check.component.html',
  styleUrl: './bending-quality-check.component.scss',
})
export class BendingQualityCheckComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly jobCardService = inject(JobCardService);
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);
  private readonly auth = inject(AuthService);

  readonly ArrowLeftIcon = ArrowLeftIcon;
  readonly ClipboardCheckIcon = ClipboardCheckIcon;
  readonly PackageIcon = PackageIcon;
  readonly RepeatIcon = RepeatIcon;

  jobCardId = signal<number | null>(null);
  jobCard = signal<JobCardDetail | null>(null);
  loading = signal(true);
  saving = signal(false);
  completed = signal(false);

  actualStrokes = signal<number | null>(null);
  deviationReason = signal('');

  jobStrokes = computed(() => {
    const job = this.jobCard();
    if (!job) return 0;
    if (job.bending_strokes != null) return Number(job.bending_strokes);
    const process = (job.processes || []).find((p) => p.particular === 'Bending Stroke');
    return process?.required_qty ?? 0;
  });

  strokeMismatch = computed(() => {
    const actual = this.actualStrokes();
    if (actual === null || Number.isNaN(actual)) return false;
    return actual !== this.jobStrokes();
  });

  inspectedByName = computed(() => {
    if (this.completed()) {
      const inspector = this.jobCard()?.bendingQualityCheckInspector;
      if (inspector?.full_name || inspector?.username) {
        return inspector.full_name || inspector.username;
      }
    }
    const user = this.auth.currentUser();
    return user?.full_name || user?.username || '—';
  });

  reportDate = computed(() => {
    const completedAt = this.jobCard()?.bending_qc_quality_check_at;
    if (this.completed() && completedAt) return completedAt;
    return new Date().toISOString();
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.jobCardId.set(parseInt(id, 10));
        this.loadJobCard();
      }
    });
  }

  private populateForm(job: JobCardDetail): void {
    if (job.bending_qc_quality_check_at) {
      this.completed.set(true);
      this.actualStrokes.set(job.bending_qc_actual_strokes ?? null);
      this.deviationReason.set(job.bending_qc_stroke_deviation_reason || '');
      return;
    }

    if (job.bending_qc_actual_strokes != null) {
      this.actualStrokes.set(job.bending_qc_actual_strokes);
      this.deviationReason.set(job.bending_qc_stroke_deviation_reason || '');
    }
  }

  loadJobCard(): void {
    this.loading.set(true);
    this.jobCardService.getById(this.jobCardId()!).subscribe({
      next: (job) => {
        this.jobCard.set(job);
        this.populateForm(job);
        this.loading.set(false);
      },
      error: () => {
        this.notification.error('Failed to load job card.');
        this.loading.set(false);
      },
    });
  }

  submitQualityCheck(): void {
    const actual = this.actualStrokes();
    if (actual === null || Number.isNaN(actual) || actual < 0) {
      this.notification.error('Please enter a valid actual stroke count.');
      return;
    }

    if (this.strokeMismatch() && !this.deviationReason().trim()) {
      this.notification.error('Please provide a reason when actual strokes differ from job strokes.');
      return;
    }

    this.saving.set(true);
    this.api.post<JobCardDetail>(`job-cards/${this.jobCardId()}/bending-quality-check`, {
      actual_strokes: actual,
      deviation_reason: this.deviationReason().trim() || null,
    })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (job) => {
          this.jobCard.set(job);
          this.populateForm(job);
          this.completed.set(true);
          if (job.is_qc_blocked) {
            this.notification.success(
              'Bending quality check completed. Job is blocked due to mismatch — Admin must activate it before the next stage.'
            );
          } else {
            this.notification.success('Bending quality check report completed.');
          }
        },
        error: (err: { error?: { error?: string } }) => {
          this.notification.error(err?.error?.error || 'Failed to save quality check.');
        },
      });
  }

  openBendingInspection(): void {
    this.router.navigate(['/production/job-cards', this.jobCardId(), 'bending-qc']);
  }

  backToList(): void {
    this.router.navigate(['/production/bending-qc/pending']);
  }

  printReport(): void {
    window.print();
  }
}
