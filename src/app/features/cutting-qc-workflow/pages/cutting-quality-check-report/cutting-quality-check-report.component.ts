import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ClipboardCheckIcon, LayersIcon, PackageIcon, PrinterIcon, ArrowLeftIcon } from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular';
import { JobCardService } from '../../../job-card/services/job-card.service';
import { JobCardDetail } from '../../../job-card/models/job-card.model';

@Component({
  selector: 'app-cutting-quality-check-report',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  templateUrl: './cutting-quality-check-report.component.html',
  styleUrl: './cutting-quality-check-report.component.scss',
})
export class CuttingQualityCheckReportComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly jobCardService = inject(JobCardService);

  readonly PrinterIcon = PrinterIcon;
  readonly ArrowLeftIcon = ArrowLeftIcon;
  readonly ClipboardCheckIcon = ClipboardCheckIcon;
  readonly LayersIcon = LayersIcon;
  readonly PackageIcon = PackageIcon;

  jobCard = signal<JobCardDetail | null>(null);
  loading = signal(true);

  jobQty = computed(() => {
    const job = this.jobCard();
    if (!job) return 0;
    if (job.job_qty != null) return Number(job.job_qty);
    const process = (job.processes || []).find((p) => p.particular === 'Job Qty');
    return process?.required_qty ?? 0;
  });

  materialName = computed(() => {
    const job = this.jobCard();
    return job?.cutting_qc_material_name || job?.material_name || '—';
  });

  thicknessMm = computed(() => {
    const job = this.jobCard();
    const value = job?.cutting_qc_thickness_mm ?? job?.thickness_mm;
    return value != null ? Number(value) : null;
  });

  actualQty = computed(() => this.jobCard()?.cutting_qc_actual_qty ?? null);

  deviationReason = computed(() => this.jobCard()?.cutting_qc_qty_deviation_reason || '');

  qtyMismatch = computed(() => {
    const actual = this.actualQty();
    if (actual === null) return false;
    return actual !== this.jobQty();
  });

  inspectedByName = computed(() => {
    const inspector = this.jobCard()?.qualityCheckInspector;
    return inspector?.full_name || inspector?.username || '—';
  });

  reportDate = computed(() => this.jobCard()?.cutting_qc_quality_check_at || null);

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('jobCardId');
      if (id) {
        this.loadJobCard(parseInt(id, 10));
      }
    });
  }

  loadJobCard(id: number): void {
    this.loading.set(true);
    this.jobCardService.getById(id).subscribe({
      next: (job) => {
        this.jobCard.set(job);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }

  printReport(): void {
    window.print();
  }

  goBack(): void {
    this.location.back();
  }
}
