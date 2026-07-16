import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../../../core/services/api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { JobCardPrintComponent } from '../../../job-card/components/job-card-print/job-card-print.component';
import { ATTACHMENT_TYPE_OPTIONS, JobCardAttachment } from '../../../job-card/models/job-card.model';
import { environment } from '../../../../../environments/environment';

@Component({
  selector: 'app-job-card-manage',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, JobCardPrintComponent],
  styles: [`
    .print-only { display: none; }
    @media print {
      .no-print { display: none !important; }
      .print-only { display: block !important; }
    }
  `],
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between no-print border-b border-gray-200 pb-4">
        <div>
          <button type="button" (click)="goBack()" class="text-xs text-gray-500 hover:text-white flex items-center gap-1 mb-2">
            ← Back to jobs
          </button>
          <h2 class="text-xl font-bold flex items-center gap-3">
            <span>Manage Job:</span>
            <span class="text-emerald-500 font-semibold">{{ jobCard()?.job_number }}</span>
            <span *ngIf="jobCard()?.id" class="text-xs text-gray-500 font-mono">#{{ jobCard()?.id }}</span>
          </h2>
        </div>
        <div class="flex gap-2">
          <a *ngIf="hasProductionReport()"
             [routerLink]="['/production-report', jobCard()?.id]"
             class="px-4 py-2.5 rounded-xl text-xs border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 font-semibold transition-all">
            View Nesting Report
          </a>
          <button type="button" (click)="printDocument()"
                  class="px-4 py-2.5 rounded-xl text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-all">
            Print Job Card
          </button>
        </div>
      </div>

      <div *ngIf="jobCard() as card" class="grid grid-cols-1 lg:grid-cols-3 gap-6 no-print">
        <div class="lg:col-span-2 space-y-6">
          <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 space-y-4">
            <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3 flex justify-between">
              <span>Shopfloor Checklist Progress</span>
              <span class="text-[10px] text-amber-500 font-medium">Operator Update Required</span>
            </h3>

            <div class="overflow-x-auto text-xs">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="text-gray-500 border-b border-gray-200 ">
                    <th class="py-2.5">Particular Process</th>
                    <th class="py-2.5 text-center">Required Qty</th>
                    <th class="py-2.5 text-center">Actual Qty</th>
                    <th class="py-2.5">Operator Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let proc of processes()" class="border-b border-gray-200 /40">
                    <td class="py-3 font-semibold text-gray-900">{{ proc.particular }}</td>
                    <td class="py-3 text-center font-bold text-gray-500">{{ proc.required_qty }}</td>
                    <td class="py-3 text-center">
                      <input type="number"
                             [(ngModel)]="proc.actual_qty"
                             class="w-16 p-1.5 rounded bg-zinc-950 border border-gray-200 outline-none focus:border-emerald-500 font-semibold text-center text-emerald-400">
                    </td>
                    <td class="py-3">
                      <input type="text"
                             [(ngModel)]="proc.remark"
                             class="w-full p-1.5 rounded bg-zinc-950 border border-gray-200 outline-none focus:border-emerald-500 text-gray-900"
                             placeholder="Add note...">
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 pt-3 border-t border-gray-200 ">
              <div>
                <label class="text-xs text-gray-500 mr-2">Transition Stage:</label>
                <select [(ngModel)]="workbenchStatus"
                        class="p-2.5 rounded-lg bg-zinc-950 border border-gray-200 text-xs text-gray-900 outline-none">
                  <option value="Pending">Pending</option>
                  <option value="Cutting">Cutting</option>
                  <option value="Cutting QC">Cutting QC</option>
                  <option value="Bending">Bending</option>
                  <option value="Bending QC">Bending QC</option>
                  <option value="Invoicing">Invoicing</option>
                  <option value="Dispatch">Dispatch</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              <button type="button"
                      [disabled]="saving()"
                      (click)="saveProgress()"
                      class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white rounded-xl shadow-lg transition-all disabled:opacity-50">
                Save Progress
              </button>
            </div>
          </div>

          <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 space-y-4">
            <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3 flex items-center gap-2">
              <span>Register CNC Nesting Production Report</span>
            </h3>

            <form (ngSubmit)="submitNestingReport()" class="space-y-4 text-xs">
              <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label class="block text-gray-500 mb-1">Sheet Size (W x H)</label>
                  <input type="text" [(ngModel)]="nestSheetSize" name="nestSheetSize" required
                         class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none"
                         placeholder="e.g. 2000 x 1000">
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Cutting Size</label>
                  <input type="text" [(ngModel)]="nestCuttingSize" name="nestCuttingSize"
                         class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none"
                         placeholder="e.g. 102 x 121">
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Sheet Count</label>
                  <input type="number" [(ngModel)]="nestNumSheets" name="nestNumSheets" required
                         class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none">
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Plate Name/Num</label>
                  <input type="text" [(ngModel)]="nestPlateNum" name="nestPlateNum"
                         class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none"
                         placeholder="e.g. Base Bracket Nest">
                </div>
              </div>

              <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label class="block text-gray-500 mb-1">Utilization Rate (%)</label>
                  <input type="number" step="0.1" [(ngModel)]="nestUtilRate" name="nestUtilRate" required
                         class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none">
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Scrap Rate (%)</label>
                  <input type="number" step="0.1" [(ngModel)]="nestScrapRate" name="nestScrapRate"
                         class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none">
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Cut Length (meters)</label>
                  <input type="number" step="0.001" [(ngModel)]="nestCutLength" name="nestCutLength" required
                         class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none">
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Punch Count</label>
                  <input type="number" [(ngModel)]="nestPunchNum" name="nestPunchNum" required
                         class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none">
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label class="block text-gray-500 mb-1">Sheet Price (₹/m²)</label>
                  <input type="number" step="0.001" [(ngModel)]="nestSheetPrice" name="nestSheetPrice"
                         class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none">
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Cutting Price (₹/m)</label>
                  <input type="number" step="0.001" [(ngModel)]="nestCuttingPrice" name="nestCuttingPrice"
                         class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none">
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Punch Price (₹/punch)</label>
                  <input type="number" step="0.001" [(ngModel)]="nestPunchPrice" name="nestPunchPrice"
                         class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none">
                </div>
              </div>

              <button type="submit"
                      [disabled]="submittingReport()"
                      class="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 font-bold rounded-xl text-white shadow-lg shadow-emerald-950/20 active:scale-[0.98] transition-all disabled:opacity-50">
                Publish Production Nesting Report
              </button>
            </form>
          </div>
        </div>

        <div class="space-y-6">
          <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 space-y-4">
            <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Uploaded Files</h3>

            <div *ngIf="!hasUploadedFiles(card)" class="text-xs text-gray-500">
              No files uploaded for this job card yet.
            </div>

            <div *ngIf="card.drawing?.filename"
                 class="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white/50 px-3 py-2.5 text-xs">
              <div class="min-w-0">
                <span class="text-emerald-400 font-semibold">Drawing</span>
                <span class="text-gray-500 mx-2">·</span>
                <span class="text-gray-900 break-all">{{ card.drawing.filename }}</span>
              </div>
              <a *ngIf="card.drawing.file_path"
                 [href]="fileUrl(card.drawing.file_path)"
                 target="_blank"
                 rel="noopener noreferrer"
                 class="shrink-0 text-emerald-400 hover:text-emerald-300 font-semibold">
                Download
              </a>
            </div>

            <div *ngFor="let file of card.attachments"
                 class="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white/50 px-3 py-2.5 text-xs">
              <div class="min-w-0">
                <span class="text-emerald-400 font-semibold">{{ attachmentTypeLabel(file) }}</span>
                <span class="text-gray-500 mx-2">·</span>
                <span class="text-gray-900 break-all">{{ file.filename }}</span>
                <span *ngIf="file.file_size" class="text-gray-500 ml-2">({{ formatFileSize(file.file_size) }})</span>
              </div>
              <a [href]="fileUrl(file.file_path)"
                 target="_blank"
                 rel="noopener noreferrer"
                 class="shrink-0 text-emerald-400 hover:text-emerald-300 font-semibold">
                Download
              </a>
            </div>
          </div>

          <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 space-y-4">
            <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Job Card Specifications</h3>
            <div class="space-y-3 text-xs text-gray-500">
              <div class="flex justify-between border-b border-gray-200 /40 pb-2 gap-3">
                <span>Client:</span>
                <span class="font-semibold text-gray-900 text-right">{{ card.customer?.company_name || card.customer?.name || 'N/A' }}</span>
              </div>
              <div class="flex justify-between border-b border-gray-200 /40 pb-2 gap-3">
                <span>Drawing Name:</span>
                <span class="font-semibold text-gray-900 font-mono text-right break-all">{{ card.drawing?.filename || 'N/A' }}</span>
              </div>
              <div class="flex justify-between border-b border-gray-200 /40 pb-2 gap-3">
                <span>Programmer:</span>
                <span class="font-semibold text-gray-900">{{ card.programmer_name || 'N/A' }}</span>
              </div>
              <div class="flex justify-between border-b border-gray-200 /40 pb-2 gap-3">
                <span>Material Type:</span>
                <span class="font-semibold text-gray-900">{{ card.material_name }}</span>
              </div>
              <div class="flex justify-between border-b border-gray-200 /40 pb-2 gap-3">
                <span>Thickness:</span>
                <span class="font-semibold text-gray-900">{{ card.thickness_mm }} mm</span>
              </div>
              <div class="flex justify-between border-b border-gray-200 /40 pb-2 gap-3">
                <span>Assist Gas:</span>
                <span class="font-semibold text-gray-900">{{ card.gas_type }}</span>
              </div>
              <div class="flex justify-between border-b border-gray-200 /40 pb-2 gap-3">
                <span>Machine Operator:</span>
                <span class="font-semibold text-gray-900">{{ card.machineOperatorUser?.full_name || card.machine_operator || 'Unassigned' }}</span>
              </div>
              <div class="flex justify-between gap-3">
                <span>Bending Operator:</span>
                <span class="font-semibold text-gray-900">{{ card.bending_required ? (card.bendingOperatorUser?.full_name || card.bending_operator || 'Unassigned') : 'No Bending' }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div *ngIf="jobCard() as card" class="print-only">
        <app-job-card-print [jobCard]="card"></app-job-card-print>
      </div>
    </div>
  `,
})
export class JobCardManageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);

  jobCard = signal<any | null>(null);
  processes = signal<any[]>([]);
  productionReport = signal<any | null>(null);
  saving = signal(false);
  submittingReport = signal(false);

  workbenchStatus = 'Pending';

  nestPlateNum = '';
  nestSheetSize = '2000 x 1000';
  nestCuttingSize = '102.000 x 121.446';
  nestNumSheets = 1;
  nestUtilRate = 82.5;
  nestScrapRate = 17.5;
  nestCutLength = 0.508;
  nestPunchNum = 4;
  nestSheetPrice = 1850;
  nestCuttingPrice = 25.4;
  nestPunchPrice = 4;

  ngOnInit(): void {
    this.loadJobCard();
  }

  loadJobCard(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.api.get<any>(`job-cards/${id}`).subscribe({
      next: (res) => {
        this.jobCard.set(res);
        this.processes.set((res.processes || []).map((proc: any) => ({ ...proc })));
        this.workbenchStatus = res.status || 'Pending';
        this.loadProductionReport(Number(id));
      },
      error: () => this.notification.error('Failed to load job card.'),
    });
  }

  loadProductionReport(jobCardId: number): void {
    this.api.get<any>(`production-reports/job-card/${jobCardId}`).subscribe({
      next: (report) => {
        this.productionReport.set(report);
        this.nestPlateNum = report.plate_num || '';
        this.nestSheetSize = report.sheet_size || this.nestSheetSize;
        this.nestCuttingSize = report.cutting_size || this.nestCuttingSize;
        this.nestNumSheets = report.num_of_sheets ?? this.nestNumSheets;
        this.nestUtilRate = Number(report.utilization_rate ?? this.nestUtilRate);
        this.nestScrapRate = Number(report.scrap_rate ?? this.nestScrapRate);
        this.nestCutLength = Number(report.cut_length_m ?? this.nestCutLength);
        this.nestPunchNum = report.punch_num ?? this.nestPunchNum;
        this.nestSheetPrice = Number(report.sheet_price ?? this.nestSheetPrice);
        this.nestCuttingPrice = Number(report.cutting_price ?? this.nestCuttingPrice);
        this.nestPunchPrice = Number(report.punch_price ?? this.nestPunchPrice);
      },
      error: () => this.productionReport.set(null),
    });
  }

  saveProgress(): void {
    const job = this.jobCard();
    if (!job?.id) return;

    this.saving.set(true);
    this.api.put<any>(`job-cards/${job.id}/process`, {
      processes: this.processes().map((proc) => ({
        id: proc.id,
        actual_qty: proc.actual_qty,
        remark: proc.remark,
      })),
      status: this.workbenchStatus,
    }).subscribe({
      next: (res) => {
        this.jobCard.set(res);
        this.processes.set((res.processes || []).map((proc: any) => ({ ...proc })));
        this.workbenchStatus = res.status || this.workbenchStatus;
        this.saving.set(false);
        this.notification.success('Progress saved successfully.');
      },
      error: () => {
        this.saving.set(false);
        this.notification.error('Failed to save progress.');
      },
    });
  }

  submitNestingReport(): void {
    const job = this.jobCard();
    if (!job?.id) return;

    const nestingData = [
      { type: 'plate', x: 0, y: 0, w: 600, h: 400 },
      { type: 'circle', cx: 150, cy: 150, r: 45, label: 'Part #1' },
      { type: 'circle', cx: 350, cy: 100, r: 35, label: 'Part #2' },
      { type: 'circle', cx: 350, cy: 280, r: 40, label: 'Part #3' },
    ];

    const cuttingPriceTotal = this.nestCutLength * this.nestCuttingPrice;
    const punchPriceTotal = this.nestPunchNum * this.nestPunchPrice;
    const totalPrice = this.nestSheetPrice + cuttingPriceTotal + punchPriceTotal + 3.55;

    this.submittingReport.set(true);
    this.api.post<any>('production-reports', {
      job_card_id: job.id,
      build_time: new Date(),
      trade_name: 'HINDUSTAN LASER',
      job_num: job.job_number,
      client_name: job.customer?.company_name || job.customer?.name,
      plate_num: this.nestPlateNum || 'Parsed Layout',
      material_name: job.material_name,
      thickness: `${job.thickness_mm}mm`,
      sheet_size: this.nestSheetSize,
      cutting_size: this.nestCuttingSize,
      num_of_sheets: this.nestNumSheets,
      utilization_rate: this.nestUtilRate,
      scrap_rate: this.nestScrapRate,
      waste_weight_kg: 5.42,
      cut_length_m: this.nestCutLength,
      cutting_time_seconds: 10,
      punch_num: this.nestPunchNum,
      punch_time_seconds: 2,
      total_time_seconds: 16,
      sheet_price: this.nestSheetPrice,
      cutting_price: cuttingPriceTotal,
      working_price: 3.55,
      punch_price: punchPriceTotal,
      total_price: totalPrice,
      nesting_layout_data: nestingData,
    }).subscribe({
      next: (report) => {
        this.productionReport.set(report);
        this.submittingReport.set(false);
        this.notification.success('CNC Nesting Production Report published successfully!');
        this.loadJobCard();
      },
      error: (err) => {
        this.submittingReport.set(false);
        this.notification.error(err?.error?.error || 'Failed to publish nesting report.');
      },
    });
  }

  hasProductionReport(): boolean {
    return Boolean(this.productionReport());
  }

  printDocument(): void {
    window.print();
  }

  goBack(): void {
    const returnTo = this.route.snapshot.queryParamMap.get('returnTo');
    this.router.navigateByUrl(returnTo || '/production/pending');
  }

  hasUploadedFiles(card: { attachments?: JobCardAttachment[]; drawing?: { filename?: string } | null }): boolean {
    return Boolean(card.drawing?.filename || card.attachments?.length);
  }

  attachmentTypeLabel(file: JobCardAttachment): string {
    return ATTACHMENT_TYPE_OPTIONS.find((opt) => opt.value === file.attachment_type)?.label || file.attachment_type;
  }

  formatFileSize(bytes?: number): string {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  fileUrl(filePath: string): string {
    const origin = environment.apiBaseUrl.replace(/\/api\/?$/, '');
    const normalizedPath = filePath.startsWith('/') ? filePath : `/${filePath}`;
    return `${origin}${normalizedPath}`;
  }
}
