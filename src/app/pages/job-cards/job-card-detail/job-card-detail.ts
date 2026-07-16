import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { JobCardPrintComponent } from '../../../features/job-card/components/job-card-print/job-card-print.component';
import { ATTACHMENT_TYPE_OPTIONS, JobCardAttachment } from '../../../features/job-card/models/job-card.model';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-job-card-detail',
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
      
      <!-- Top Action Bar (hidden when printing) -->
      <div class="flex items-center justify-between no-print border-b border-gray-200 dark:border-gray-200 pb-4">
        <div>
          <button (click)="goBack()" class="text-xs text-gray-500 hover:text-white flex items-center gap-1 mb-2">
            ← Back to register
          </button>
          <h2 class="text-xl font-bold flex items-center gap-3">
            <span>Job Card Details:</span>
            <span class="text-emerald-500 font-semibold">{{ jobCard()?.job_number }}</span>
            <span *ngIf="jobCard()?.id" class="text-xs text-gray-500 font-mono">#{{ jobCard()?.id }}</span>
          </h2>
        </div>

        <div class="flex gap-2.5">
          <a *ngIf="canEditJobCard()" [routerLink]="['/job-cards', jobCard()?.id, 'edit']"
             class="px-4 py-2.5 rounded-xl text-xs border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 transition-all">
            ✏️ Edit
          </a>
          <button (click)="printDocument()"
                  class="px-4 py-2.5 rounded-xl text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-all">
            🖨️ Print Job Card
          </button>
        </div>
      </div>

      <div *ngIf="jobCard() as card" class="grid grid-cols-1 lg:grid-cols-3 gap-6 no-print">
        <!-- Left: Job Card PDF preview -->
        <div class="lg:col-span-2">
          <div class="p-4 md:p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 overflow-x-auto">
            <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3 mb-4">Job Card</h3>
            <app-job-card-print [jobCard]="card"></app-job-card-print>
          </div>
        </div>

        <!-- Right: Assignments -->
        <div class="space-y-6">
          <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 space-y-4">
            <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Uploaded Files</h3>

            <div *ngIf="!hasUploadedFiles(card)" class="text-xs text-gray-500">
              No files uploaded for this job card yet.
            </div>

            <div *ngIf="card.drawing?.filename" class="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white/50 px-3 py-2.5 text-xs">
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

          <div *ngIf="canAssignDesigner()" class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-sky-500/20 space-y-4">
            <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Assign Designer</h3>
            <div class="space-y-3 text-xs">
              <div>
                <label class="block text-gray-500 mb-1">Designer</label>
                <select [(ngModel)]="assignDesignerId" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900">
                  <option value="">Select designer...</option>
                  <option *ngFor="let designer of designers()" [value]="designer.id">{{ designer.full_name }} ({{ designer.username }})</option>
                </select>
              </div>
              <button type="button" (click)="saveDesignerAssignment()" class="w-full py-2.5 bg-sky-600 hover:bg-sky-500 font-bold text-xs text-white rounded-xl">
                Save Designer Assignment
              </button>
            </div>
          </div>

          <div *ngIf="canAssignOperators()" class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-emerald-500/20 space-y-4">
            <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Assign Operators</h3>
            <div class="space-y-3 text-xs">
              <div>
                <label class="block text-gray-500 mb-1">Cutting Operator</label>
                <select [(ngModel)]="assignMachineOperatorId" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900">
                  <option value="">Select operator...</option>
                  <option *ngFor="let operator of machineOperators()" [value]="operator.id">{{ operator.full_name }} ({{ operator.username }})</option>
                </select>
              </div>
              <div *ngIf="jobCard()?.bending_required">
                <label class="block text-gray-500 mb-1">Bending Operator</label>
                <select [(ngModel)]="assignBendingOperatorId" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900">
                  <option value="">Select operator...</option>
                  <option *ngFor="let operator of bendingOperators()" [value]="operator.id">{{ operator.full_name }} ({{ operator.username }})</option>
                </select>
              </div>
              <button type="button" (click)="saveAssignment()" class="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white rounded-xl">
                Save Assignment
              </button>
            </div>
          </div>

          <div *ngIf="canManageInvoicing() && (jobCard()?.status === 'Invoicing' || jobCard()?.status === 'Dispatch' || jobCard()?.status === 'Completed')" 
               class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 space-y-4">
            <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3 flex items-center gap-2">
              <span>🧾</span> Generate Finance Invoice
            </h3>
            
            <form (ngSubmit)="generateInvoice()" class="space-y-4 text-xs">
              <div>
                <label class="block text-gray-500 mb-1">Subtotal Amount (₹)</label>
                <input type="number" [(ngModel)]="invoiceSubtotal" name="invoiceSubtotal" required class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none">
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Invoice Type</label>
                <select [(ngModel)]="invoiceType" name="invoiceType" required class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900">
                  <option value="Tax Invoice">Tax Invoice (18% GST)</option>
                  <option value="Proforma Invoice">Proforma Invoice</option>
                  <option value="Delivery Challan">Delivery Challan</option>
                </select>
              </div>

              <button type="submit" class="w-full py-3 bg-emerald-600 hover:bg-emerald-500 font-bold rounded-xl text-white shadow-md transition-all">
                Issue Invoice
              </button>
            </form>
          </div>
        </div>
      </div>

      <!-- Print-only copy -->
      <div *ngIf="jobCard() as card" class="print-only">
        <app-job-card-print [jobCard]="card"></app-job-card-print>
      </div>

    </div>
  `
})
export class JobCardDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  jobCard = signal<any | null>(null);
  machineOperators = signal<any[]>([]);
  bendingOperators = signal<any[]>([]);
  designers = signal<any[]>([]);

  assignMachineOperatorId: number | '' = '';
  assignBendingOperatorId: number | '' = '';
  assignDesignerId: number | '' = '';

  // Invoice variables
  invoiceSubtotal = 0;
  invoiceType = 'Tax Invoice';

  ngOnInit() {
    this.loadJobCard();
    this.loadDesigners();
  }

  /** Assigned designer assigns cutting/bending operators; admin assigns designer only. */
  canAssignOperators(): boolean {
    if (!this.auth.hasPermission('jobcards.assign') || this.auth.hasPermission('jobcards.view_all')) {
      return false;
    }
    const job = this.jobCard();
    const userId = this.auth.currentUser()?.id;
    return !!job && !!userId && job.programmer_user_id === userId;
  }

  canAssignDesigner(): boolean {
    return this.auth.hasPermission('jobcards.view_all') && this.auth.hasPermission('jobcards.assign');
  }

  canManageInvoicing(): boolean {
    return this.auth.hasPermission('production.invoicing.manage');
  }

  canEditJobCard(): boolean {
    const job = this.jobCard();
    if (!job) return false;
    if (!this.auth.hasPermission('jobcards.create') && !this.auth.hasPermission('jobcards.edit')) {
      return false;
    }
    return !job.is_locked && job.status === 'Pending';
  }

  loadDesigners(): void {
    if (!this.canAssignDesigner()) {
      return;
    }

    this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'designer' }).subscribe({
      next: (res) => this.designers.set(res.operators || []),
      error: () => this.notification.error('Failed to load designers.'),
    });
  }

  loadOperatorOptions(): void {
    if (!this.canAssignOperators()) {
      return;
    }

    this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'machine' }).subscribe({
      next: (res) => this.machineOperators.set(res.operators || []),
      error: () => this.notification.error('Failed to load cutting operators.'),
    });

    this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'bending' }).subscribe({
      next: (res) => this.bendingOperators.set(res.operators || []),
      error: () => this.notification.error('Failed to load bending operators.'),
    });
  }

  loadJobCard() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.api.get<any>(`job-cards/${id}`).subscribe({
      next: res => {
        this.jobCard.set(res);
        this.invoiceSubtotal = res.thickness_mm * 1200;
        this.assignMachineOperatorId = res.machine_operator_id || '';
        this.assignBendingOperatorId = res.bending_operator_id || '';
        this.assignDesignerId = res.programmer_user_id || '';
        this.loadOperatorOptions();
      },
      error: () => this.notification.error('Failed to load Job Card details.')
    });
  }

  generateInvoice() {
    if (this.invoiceSubtotal <= 0) {
      this.notification.error('Invoice subtotal must be greater than zero.');
      return;
    }

    const payload = {
      job_card_id: this.jobCard().id,
      customer_id: this.jobCard().customer_id,
      invoice_type: this.invoiceType,
      subtotal: this.invoiceSubtotal
    };

    this.api.post<any>('invoices', payload).subscribe({
      next: () => {
        this.notification.success('Invoice issued successfully!');
        this.loadJobCard();
      },
      error: () => this.notification.error('Invoice generation failed.')
    });
  }

  printDocument() {
    window.print();
  }

  saveDesignerAssignment() {
    const job = this.jobCard();
    if (!job?.id) return;

    if (!this.assignDesignerId) {
      this.notification.error('Please select a designer.');
      return;
    }

    this.api.put<any>(`job-cards/${job.id}/assign`, {
      programmer_user_id: Number(this.assignDesignerId),
    }).subscribe({
      next: () => {
        this.notification.success('Designer assigned successfully.');
        this.loadJobCard();
      },
      error: (err) => this.notification.error(err?.error?.error || 'Failed to assign designer.'),
    });
  }

  saveAssignment() {
    const job = this.jobCard();
    if (!job?.id) return;

    if (!this.assignMachineOperatorId) {
      this.notification.error('Please select a machine operator.');
      return;
    }

    const payload: { machine_operator_id: number; bending_operator_id?: number | null } = {
      machine_operator_id: Number(this.assignMachineOperatorId),
    };

    if (job.bending_required && this.assignBendingOperatorId) {
      payload.bending_operator_id = Number(this.assignBendingOperatorId);
    }

    this.api.put<any>(`job-cards/${job.id}/assign`, payload).subscribe({
      next: () => {
        this.notification.success('Operators assigned successfully.');
        this.loadJobCard();
      },
      error: (err) => this.notification.error(err?.error?.error || 'Failed to assign operators.'),
    });
  }

  goBack() {
    this.router.navigate(['/job-cards']);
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
