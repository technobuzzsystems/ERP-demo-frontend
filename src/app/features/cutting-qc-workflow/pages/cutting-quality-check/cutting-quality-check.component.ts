import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { ArrowLeftIcon, ClipboardCheckIcon, LayersIcon, PackageIcon } from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular';
import { JobCardService } from '../../../job-card/services/job-card.service';
import { JobCardDetail } from '../../../job-card/models/job-card.model';
import { NotificationService } from '../../../../core/services/notification.service';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { CuttingQualityCheckReportComponent } from '../cutting-quality-check-report/cutting-quality-check-report.component';

@Component({
  selector: 'app-cutting-quality-check',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, MatDialogModule, CuttingQualityCheckReportComponent],
  templateUrl: './cutting-quality-check.component.html',
  styleUrl: './cutting-quality-check.component.scss',
})
export class CuttingQualityCheckComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly jobCardService = inject(JobCardService);
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);

  readonly ArrowLeftIcon = ArrowLeftIcon;
  readonly ClipboardCheckIcon = ClipboardCheckIcon;
  readonly LayersIcon = LayersIcon;
  readonly PackageIcon = PackageIcon;

  jobCardId = signal<number | null>(null);
  jobCard = signal<JobCardDetail | null>(null);
  loading = signal(true);
  saving = signal(false);
  completed = signal(false);

  materialName = signal('');
  materials = signal<{ id: number; material_name: string }[]>([]);
  thicknessMm = signal<number | null>(null);
  actualQty = signal<number | null>(null);
  deviationReason = signal('');

  jobQty = computed(() => {
    const job = this.jobCard();
    if (!job) return 0;
    if (job.job_qty != null) return Number(job.job_qty);
    const process = (job.processes || []).find((p) => p.particular === 'Job Qty');
    return process?.required_qty ?? 0;
  });

  qtyMismatch = computed(() => {
    const actual = this.actualQty();
    if (actual === null || Number.isNaN(actual)) return false;
    return actual !== this.jobQty();
  });

  materialMismatch = computed(() => {
    const job = this.jobCard();
    if (!job) return false;
    const reported = this.materialName().trim().toLowerCase();
    if (!reported) return false;
    return reported !== String(job.material_name || '').trim().toLowerCase();
  });

  thicknessMismatch = computed(() => {
    const job = this.jobCard();
    const thickness = this.thicknessMm();
    if (!job || thickness === null || Number.isNaN(thickness)) return false;
    return Math.round(thickness * 100) !== Math.round(Number(job.thickness_mm) * 100);
  });

  hasMismatch = computed(() =>
    this.qtyMismatch() || this.materialMismatch() || this.thicknessMismatch()
  );

  mismatchSummary = computed(() => {
    const parts: string[] = [];
    if (this.materialMismatch()) parts.push('material');
    if (this.thicknessMismatch()) parts.push('thickness');
    if (this.qtyMismatch()) parts.push('quantity');
    return parts.join(', ');
  });

  inspectedByName = computed(() => {
    if (this.completed()) {
      const inspector = this.jobCard()?.qualityCheckInspector;
      if (inspector?.full_name || inspector?.username) {
        return inspector.full_name || inspector.username;
      }
    }
    const user = this.auth.currentUser();
    return user?.full_name || user?.username || '—';
  });

  reportDate = computed(() => {
    const completedAt = this.jobCard()?.cutting_qc_quality_check_at;
    if (this.completed() && completedAt) {
      return completedAt;
    }
    return new Date().toISOString();
  });

  ngOnInit(): void {
    this.loadMaterials();

    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.jobCardId.set(parseInt(id, 10));
        this.loadJobCard();
      }
    });
  }

  loadMaterials(): void {
    this.api.get<{ materials: { id: number; material_name: string }[] }>('materials', { page: 1, limit: 500 }).subscribe({
      next: (res) => {
        const list = res.materials ?? [];
        this.materials.set(list);
        this.ensureMaterialOption(this.materialName());
        const current = this.materialName().trim();
        if (!current && list.length) {
          this.materialName.set(list[0].material_name);
        }
      },
      error: () => this.notification.error('Failed to load materials.'),
    });
  }

  private ensureMaterialOption(name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (this.materials().some((m) => m.material_name === trimmed)) return;
    this.materials.update((list) => [...list, { id: 0, material_name: trimmed }]);
  }

  private populateForm(job: JobCardDetail): void {
    if (job.cutting_qc_quality_check_at) {
      this.materialName.set(job.cutting_qc_material_name || job.material_name || '');
      this.ensureMaterialOption(this.materialName());
      this.thicknessMm.set(
        job.cutting_qc_thickness_mm != null
          ? Number(job.cutting_qc_thickness_mm)
          : job.thickness_mm != null
            ? Number(job.thickness_mm)
            : null
      );
      this.completed.set(true);
      this.actualQty.set(job.cutting_qc_actual_qty ?? null);
      this.deviationReason.set(job.cutting_qc_qty_deviation_reason || '');
      return;
    }

    this.materialName.set(job.cutting_qc_material_name || job.material_name || '');
    this.ensureMaterialOption(this.materialName());
    this.thicknessMm.set(
      job.cutting_qc_thickness_mm != null
        ? Number(job.cutting_qc_thickness_mm)
        : job.thickness_mm != null
          ? Number(job.thickness_mm)
          : null
    );

    if (job.cutting_qc_actual_qty != null) {
      this.actualQty.set(job.cutting_qc_actual_qty);
      this.deviationReason.set(job.cutting_qc_qty_deviation_reason || '');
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
    const material = this.materialName().trim();
    if (!material) {
      this.notification.error('Please enter the material.');
      return;
    }

    const thickness = this.thicknessMm();
    if (thickness === null || Number.isNaN(thickness) || thickness <= 0) {
      this.notification.error('Please enter a valid thickness.');
      return;
    }

    const actual = this.actualQty();
    if (actual === null || Number.isNaN(actual) || actual < 0) {
      this.notification.error('Please enter a valid actual quantity.');
      return;
    }

    if (this.hasMismatch() && !this.deviationReason().trim()) {
      this.notification.error('Please provide a reason when material, thickness, or quantity differs from the job card.');
      return;
    }

    this.saving.set(true);
    this.api.post<JobCardDetail>(`job-cards/${this.jobCardId()}/cutting-quality-check`, {
      material_name: material,
      thickness_mm: thickness,
      actual_qty: actual,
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
              'Quality check completed. Job is blocked due to mismatch — Admin must activate it before the next stage.'
            );
          } else {
            this.notification.success('Quality check report completed.');
          }
        },
        error: (err: { error?: { error?: string } }) => {
          this.notification.error(err?.error?.error || 'Failed to save quality check.');
        },
      });
  }

  openCuttingInspection(): void {
    this.router.navigate(['/production/job-cards', this.jobCardId(), 'cutting-qc']);
  }

  backToList(): void {
    this.router.navigate(['/production/cutting-qc/pending']);
  }

  printReport(): void {
    window.print();
  }
}
