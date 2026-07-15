import {
  Component,
  OnInit,
  ViewChild,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatStepper, MatStepperModule } from '@angular/material/stepper';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { takeUntil, Subject } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { JobCardService } from '../../services/job-card.service';
import {
  ATTACHMENT_TYPE_OPTIONS,
  GAS_TYPES,
  JobCardAttachment,
  JobCardAttachmentType,
  JobCardDetail,
  createEmptyJobCardPayload,
  formPayloadToApi,
  jobCardToFormPayload,
} from '../../models/job-card.model';
import { JobCardPrintComponent } from '../../components/job-card-print/job-card-print.component';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';

type FormControlName =
  | 'customer_id'
  | 'customer_email'
  | 'job_date'
  | 'programmer_name'
  | 'auto_card_drawing'
  | 'with_material'
  | 'material_name'
  | 'thickness_mm'
  | 'gas_type'
  | 'bending_required'
  | 'bending_drawing_attached'
  | 'job_qty_req'
  | 'bending_stroke_req'
  | 'welding_qty_req'
  | 'buffing_qty_req'
  | 'machine_no'
  | 'machine_operator_id'
  | 'bending_operator_id'
  | 'customer_challan_no'
  | 'customer_po_no';

const REQUIRED_FIELD_LABELS: Record<FormControlName, string> = {
  customer_id: 'Customer',
  job_date: 'Job Date',
  material_name: 'Material',
  thickness_mm: 'Thickness (mm)',
  job_qty_req: 'Required Job Quantity',
  customer_email: 'Customer Email',
  programmer_name: 'Programmer Name',
  auto_card_drawing: 'AutoCAD Drawing',
  with_material: 'Material Provided',
  gas_type: 'Gas Type',
  bending_required: 'Bending Required',
  bending_drawing_attached: 'Bending Drawing',
  bending_stroke_req: 'Bending Strokes',
  welding_qty_req: 'Welding Quantity',
  buffing_qty_req: 'Buffing Quantity',
  machine_no: 'Machine',
  machine_operator_id: 'Cutting Operator',
  bending_operator_id: 'Bending Operator',
  customer_challan_no: 'Customer Challan',
  customer_po_no: 'Customer PO',
};

const FIELD_STEP_INDEX: Partial<Record<FormControlName, number>> = {
  customer_id: 0,
  job_date: 0,
  customer_email: 0,
  programmer_name: 1,
  auto_card_drawing: 1,
  with_material: 1,
  material_name: 1,
  thickness_mm: 1,
  gas_type: 1,
  bending_required: 2,
  bending_drawing_attached: 2,
  job_qty_req: 3,
  bending_stroke_req: 3,
  welding_qty_req: 3,
  buffing_qty_req: 3,
  machine_no: 4,
  machine_operator_id: 4,
  bending_operator_id: 4,
  customer_challan_no: 5,
  customer_po_no: 5,
};

@Component({
  selector: 'app-job-card-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatStepperModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    JobCardPrintComponent,
    PageBackNavComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './job-card-form.component.html',
  styleUrl: './job-card-form.component.scss',
})
export class JobCardFormComponent implements OnInit {
  @ViewChild('stepper') stepper?: MatStepper;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly jobCardService = inject(JobCardService);
  private readonly destroy$ = new Subject<void>();

  readonly gasTypes = GAS_TYPES;
  readonly attachmentOptions = ATTACHMENT_TYPE_OPTIONS;
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly showPrintPreview = signal(false);
  readonly jobCardId = signal<number | null>(null);
  readonly jobCard = signal<JobCardDetail | null>(null);
  readonly isLocked = signal(false);
  readonly isEditMode = signal(false);
  readonly customers = signal<any[]>([]);
  readonly drawings = signal<any[]>([]);
  readonly machineOperators = signal<any[]>([]);
  readonly bendingOperators = signal<any[]>([]);
  readonly attachments = signal<JobCardAttachment[]>([]);
  readonly pendingUploadType = signal<JobCardAttachmentType>('DXF');

  readonly form = new FormGroup({
    customer_id: new FormControl<number | ''>('', { validators: [Validators.required] }),
    customer_email: new FormControl('', { nonNullable: true }),
    job_date: new FormControl(new Date().toISOString().slice(0, 10), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    programmer_name: new FormControl('', { nonNullable: true }),
    auto_card_drawing: new FormControl(false, { nonNullable: true }),
    with_material: new FormControl(false, { nonNullable: true }),
    material_name: new FormControl('MS', { nonNullable: true, validators: [Validators.required] }),
    thickness_mm: new FormControl<number | null>(1.5, { validators: [Validators.required, Validators.min(0.01)] }),
    gas_type: new FormControl<'Oxygen' | 'Nitrogen' | 'Air'>('Nitrogen', { nonNullable: true }),
    bending_required: new FormControl(false, { nonNullable: true }),
    bending_drawing_attached: new FormControl(false, { nonNullable: true }),
    job_qty_req: new FormControl<number | null>(null),
    bending_stroke_req: new FormControl<number | null>(0),
    welding_qty_req: new FormControl<number | null>(0),
    buffing_qty_req: new FormControl<number | null>(0),
    machine_no: new FormControl<number | null>(null),
    machine_operator_id: new FormControl<number | null>(null),
    bending_operator_id: new FormControl<number | null>(null),
    customer_challan_no: new FormControl('', { nonNullable: true }),
    customer_po_no: new FormControl('', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.loadCustomers();
    this.loadOperators();

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam && idParam !== 'new') {
      this.isEditMode.set(true);
      this.loadJobCard(Number(idParam));
    } else {
      this.loading.set(false);
    }

    this.form.controls.bending_required.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((required) => {
        if (!required) {
          this.form.controls.bending_drawing_attached.setValue(false);
          this.form.controls.bending_operator_id.setValue(null);
          this.form.controls.bending_stroke_req.setValue(0);
        }
      });

    this.form.controls.customer_id.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((customerId) => {
        if (customerId) {
          this.onCustomerSelected(Number(customerId));
        }
      });
  }

  canCreateOrEdit(): boolean {
    return this.auth.hasPermission('jobcards.create') || this.auth.hasPermission('jobcards.edit');
  }

  canPrint(): boolean {
    return this.auth.hasPermission('jobcards.print');
  }

  isInvalid(controlName: FormControlName): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }

  loadCustomers(): void {
    this.api.get<any>('customers', { page: 1, limit: 200 }).subscribe({
      next: (res) => this.customers.set(res.customers || []),
      error: () => this.notification.error('Failed to load customers.'),
    });
  }

  loadOperators(): void {
    this.jobCardService.getAssignableOperators('machine').subscribe({
      next: (res) => this.machineOperators.set(res.operators || []),
    });
    this.jobCardService.getAssignableOperators('bending').subscribe({
      next: (res) => this.bendingOperators.set(res.operators || []),
    });
  }

  loadJobCard(id: number): void {
    this.jobCardService.getById(id).subscribe({
      next: (job) => {
        this.jobCard.set(job);
        this.jobCardId.set(job.id);
        this.isLocked.set(Boolean(job.is_locked));
        this.attachments.set(job.attachments || []);
        this.form.patchValue(jobCardToFormPayload(job));
        if (job.is_locked) {
          this.form.disable();
        }
        this.loading.set(false);
      },
      error: () => {
        this.notification.error('Failed to load job card.');
        this.router.navigate(['/job-cards']);
      },
    });
  }

  onCustomerSelected(customerId: number): void {
    const customer = this.customers().find((c) => c.id === customerId);
    if (customer?.email && !this.form.controls.customer_email.value) {
      this.form.controls.customer_email.setValue(customer.email);
    }

    this.api.get<any>('inquiries', { customer_id: customerId, limit: 100 }).subscribe({
      next: (res) => {
        const inquiries = Array.isArray(res) ? res : (res?.inquiries ?? []);
        const list: any[] = [];
        inquiries.forEach((inq: any) => {
          (inq.drawings || []).forEach((d: any) => list.push(d));
        });
        this.drawings.set(list);
      },
    });
  }

  buildPayload() {
    const customerId = this.form.controls.customer_id.value;
    return formPayloadToApi({
      ...createEmptyJobCardPayload(),
      ...this.form.getRawValue(),
      customer_id: customerId === null ? '' : customerId,
    });
  }

  submitJobCard(): void {
    if (!this.canCreateOrEdit() || this.isLocked()) return;

    this.form.markAllAsTouched();
    if (this.form.invalid) {
      const missing = this.getMissingRequiredFields();
      this.focusFirstInvalidStep();
      this.notification.error(
        missing.length
          ? `Required: ${missing.join(', ')}`
          : 'Please complete all required fields.'
      );
      return;
    }

    this.saving.set(true);
    const payload = this.buildPayload();
    const isUpdate = Boolean(this.jobCardId());
    const request = isUpdate
      ? this.jobCardService.update(this.jobCardId()!, payload)
      : this.jobCardService.create(payload);

    request.subscribe({
      next: (job) => {
        this.jobCard.set(job);
        this.jobCardId.set(job.id);
        this.attachments.set(job.attachments || []);
        this.isEditMode.set(true);
        this.isLocked.set(Boolean(job.is_locked));
        this.saving.set(false);
        this.notification.success(
          isUpdate ? `Job Card ${job.job_number} updated.` : `Job Card ${job.job_number} created.`
        );
        if (isUpdate) {
          this.router.navigate(['/job-cards']);
        } else {
          this.router.navigate(['/job-cards', job.id, 'edit'], { replaceUrl: true });
        }
      },
      error: (err) => {
        this.saving.set(false);
        this.notification.error(err?.error?.error || 'Failed to save job card.');
      },
    });
  }

  openPrintPreview(): void {
    if (!this.jobCard()) {
      this.notification.error('Create the job card before printing.');
      return;
    }
    this.showPrintPreview.set(true);
  }

  printJobCard(): void {
    if (!this.canPrint()) {
      this.notification.error('You do not have permission to print job cards.');
      return;
    }
    if (!this.jobCard()) {
      this.notification.error('Create the job card before printing.');
      return;
    }
    this.showPrintPreview.set(true);
    setTimeout(() => window.print(), 150);
  }

  onAttachmentSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const jobId = this.jobCardId();
    if (!jobId) {
      this.notification.error('Create the job card first, then upload attachments.');
      input.value = '';
      return;
    }

    this.jobCardService.uploadAttachment(jobId, this.pendingUploadType(), file).subscribe({
      next: (res) => {
        this.attachments.update((items) => [...items, res.attachment]);
        this.notification.success(`${file.name} uploaded.`);
        input.value = '';
      },
      error: (err) => this.notification.error(err?.error?.error || 'Upload failed.'),
    });
  }

  removeAttachment(attachment: JobCardAttachment): void {
    const jobId = this.jobCardId();
    if (!jobId) return;

    this.jobCardService.deleteAttachment(jobId, attachment.id).subscribe({
      next: () => {
        this.attachments.update((items) => items.filter((a) => a.id !== attachment.id));
        this.notification.success('Attachment removed.');
      },
      error: () => this.notification.error('Failed to remove attachment.'),
    });
  }

  getAcceptForType(type: JobCardAttachmentType): string {
    return this.attachmentOptions.find((o) => o.value === type)?.accept || '*/*';
  }

  previewJobCard(): JobCardDetail | null {
    const current = this.jobCard();
    const customer = this.customers().find((c) => c.id === this.form.controls.customer_id.value);
    const values = this.form.getRawValue();

    const processes = [
      { particular: 'Job Qty', required_qty: values.job_qty_req ?? 0, actual_qty: 0, remark: '' },
      { particular: 'Bending Stroke', required_qty: values.bending_stroke_req ?? 0, actual_qty: 0, remark: '' },
      { particular: 'Welding Qty', required_qty: values.welding_qty_req ?? 0, actual_qty: 0, remark: '' },
      { particular: 'Buffing Qty', required_qty: values.buffing_qty_req ?? 0, actual_qty: 0, remark: '' },
    ];

    return {
      ...(current || {}),
      id: current?.id || 0,
      job_number: current?.job_number || '—',
      job_date: values.job_date,
      customer_id: Number(values.customer_id),
      customer: customer
        ? {
            id: customer.id,
            name: customer.name,
            company_name: customer.company_name,
            mobile: customer.mobile,
            email: customer.email,
          }
        : current?.customer,
      customer_email: values.customer_email,
      programmer_name: values.programmer_name,
      auto_card_drawing: values.auto_card_drawing,
      with_material: values.with_material,
      material_name: values.material_name,
      thickness_mm: Number(values.thickness_mm),
      gas_type: values.gas_type,
      machine_no: values.machine_no,
      machine_operator:
        this.machineOperators().find((o) => o.id === values.machine_operator_id)?.full_name ||
        current?.machine_operator,
      bending_required: values.bending_required,
      bending_drawing_attached: values.bending_drawing_attached,
      bending_operator:
        this.bendingOperators().find((o) => o.id === values.bending_operator_id)?.full_name ||
        current?.bending_operator,
      customer_challan_no: values.customer_challan_no,
      customer_po_no: values.customer_po_no,
      status: current?.status || 'Pending',
      processes,
      attachments: this.attachments(),
    } as JobCardDetail;
  }

  selectedCustomer(): any | null {
    const customerId = this.form.controls.customer_id.value;
    if (!customerId) return null;
    return this.customers().find((c) => c.id === customerId) || null;
  }

  getMissingRequiredFields(): string[] {
    const requiredControls: FormControlName[] = [
      'customer_id',
      'job_date',
      'material_name',
      'thickness_mm',
    ];

    return requiredControls
      .filter((name) => this.form.controls[name].invalid)
      .map((name) => REQUIRED_FIELD_LABELS[name]);
  }

  focusFirstInvalidStep(): void {
    const order: FormControlName[] = [
      'customer_id',
      'job_date',
      'material_name',
      'thickness_mm',
    ];

    const firstInvalid = order.find((name) => this.form.controls[name].invalid);
    if (!firstInvalid || !this.stepper) return;

    const stepIndex = FIELD_STEP_INDEX[firstInvalid];
    if (stepIndex !== undefined) {
      this.stepper.selectedIndex = stepIndex;
    }
  }
}
