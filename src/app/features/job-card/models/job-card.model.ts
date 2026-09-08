export type GasType = 'Oxygen' | 'Nitrogen' | 'Air';

export type JobCardAttachmentType =
  | 'DXF'
  | 'DWG'
  | 'NC'
  | 'NCEX'
  | 'PRODUCTION_REPORT'
  | 'CUSTOMER_DRAWING'
  | 'CUSTOMER_PO'
  | 'PART_QUANTITY_PDF'
  | 'BENDING_DRAWING';

export interface JobCardProcess {
  id?: number;
  particular: string;
  required_qty: number;
  actual_qty?: number;
  remark?: string;
}

export interface JobCardAttachment {
  id: number;
  attachment_type: JobCardAttachmentType;
  filename: string;
  file_path: string;
  file_size?: number;
  created_at?: string;
}

export interface JobCardDetail {
  id: number;
  job_number: string;
  job_date?: string;
  is_locked?: boolean;
  customer_id: number;
  customer?: {
    id: number;
    name: string;
    company_name: string;
    mobile: string;
    email?: string;
    address?: string;
  };
  customer_email?: string;
  customer_mobile?: string;
  customer_address?: string;
  drawing_id?: number | null;
  drawing?: { id: number; filename: string; drawing_code?: string; file_path?: string; file_type?: string } | null;
  programmer_name?: string;
  programmerUser?: { id: number; full_name?: string; username?: string } | null;
  assigned_by?: number | null;
  assignedByUser?: { id: number; full_name?: string; username?: string } | null;
  auto_card_drawing: boolean;
  with_material: boolean;
  with_po: boolean;
  material_name: string;
  thickness_mm: number;
  gas_type: GasType;
  machine_no?: number | null;
  machine?: { id: number; name: string; capacity?: string } | null;
  machine_operator?: string;
  machine_operator_id?: number | null;
  machineOperatorUser?: { id: number; full_name?: string; username?: string } | null;
  dispatch_user_id?: number | null;
  dispatch_user?: string | null;
  dispatchUser?: { id: number; full_name?: string; username?: string } | null;
  dispatchAssignedByUser?: { id: number; full_name?: string; username?: string } | null;
  bending_required: boolean;
  bending_drawing_attached: boolean;
  bending_operator?: string;
  bending_operator_id?: number | null;
  bendingOperatorUser?: { id: number; full_name?: string; username?: string } | null;
  job_qty?: number | null;
  bending_strokes?: number | null;
  actual_parts_bent?: number | null;
  actual_bends_per_part?: number | null;
  bending_qc_deviation_reason?: string | null;
  bending_qc_actual_strokes?: number | null;
  bending_qc_stroke_deviation_reason?: string | null;
  bending_qc_quality_check_at?: string | null;
  bending_qc_quality_check_by?: number | null;
  bendingQualityCheckInspector?: { id: number; full_name?: string; username?: string } | null;
  charge_qty?: number | null;
  unit_price?: number | null;
  charges_amount?: number | null;
  charges_marked_at?: string | null;
  charges_marked_by?: number | null;
  chargesMarkedByUser?: { id: number; full_name?: string; username?: string } | null;
  part_length_mm?: number | null;
  part_width_mm?: number | null;
  material_weight_kg?: number | null;
  material_cost?: number | null;
  cutting_cost?: number | null;
  punch_cost?: number | null;
  bending_cost?: number | null;
  total_job_cost?: number | null;
  cost_calculated_at?: string | null;
  productionReport?: {
    cut_length_m?: number | null;
    punch_num?: number | null;
    sheet_size?: string | null;
    cutting_size?: string | null;
    thickness?: string | number | null;
    num_of_sheets?: number | null;
  } | null;
  cutting_qc_actual_qty?: number | null;
  cutting_qc_qty_deviation_reason?: string | null;
  cutting_qc_quality_check_at?: string | null;
  cutting_qc_quality_check_by?: number | null;
  cutting_qc_material_name?: string | null;
  cutting_qc_thickness_mm?: number | null;
  is_qc_blocked?: boolean;
  qc_block_reason?: string | null;
  qc_block_stage?: string | null;
  qc_blocked_at?: string | null;
  qc_blocked_by?: number | null;
  qc_unblocked_at?: string | null;
  qc_unblocked_by?: number | null;
  qualityCheckInspector?: { id: number; full_name?: string; username?: string } | null;
  fabrication_required: boolean;
  fabrication_qty?: number | null;
  powder_coating_required: boolean;
  powder_coating_qty?: number | null;
  customer_challan_no?: string;
  customer_po_no?: string;
  our_bill_challan?: string;
  challan_number?: string | null;
  billing_date?: string;
  billing_status?: string;
  tax_invoice_id?: number | null;
  taxInvoice?: { id: number; invoice_number: string; invoice_type?: string; total_amount?: number; status?: string } | null;
  invoice_number?: string;
  invoice_date?: string;
  bill_number?: string;
  bill_date?: string;
  date_of_dispatch?: string;
  status: string;
  programmer_user_id?: number | null;
  ready_for_cutting?: boolean;
  designer_released_at?: string | null;
  processes?: JobCardProcess[];
  attachments?: JobCardAttachment[];
}

export interface JobCardFormPayload {
  customer_id: number | '';
  customer_email?: string;
  customer_mobile?: string;
  customer_address?: string;
  drawing_id?: number | null;
  job_date: string;
  programmer_name: string;
  programmer_user_id: number | '';
  auto_card_drawing: boolean;
  with_material: boolean;
  with_po: boolean;
  material_name: string;
  thickness_mm: number | null;
  gas_type: GasType;
  bending_required: boolean;
  bending_drawing_attached: boolean;
  job_qty_req: number | null;
  bending_stroke_req: number | null;
  fabrication_required: boolean;
  fabrication_qty: number | null;
  powder_coating_required: boolean;
  powder_coating_qty: number | null;
  machine_no: number | null;
  machine_operator_id: number | null;
  bending_operator_id: number | null;
  customer_challan_no: string;
  customer_po_no: string;
  billing_date: string;
}

export const GAS_TYPES: GasType[] = ['Oxygen', 'Nitrogen', 'Air'];

export const CUTTING_RELEASE_ATTACHMENT_TYPES: JobCardAttachmentType[] = ['NC', 'NCEX'];

export const PRODUCTION_REPORT_ATTACHMENT_TYPES: JobCardAttachmentType[] = ['PRODUCTION_REPORT'];

export function hasCuttingProgramFiles(
  attachments: Array<{ attachment_type?: string }> = [],
): boolean {
  return attachments.some((attachment) =>
    CUTTING_RELEASE_ATTACHMENT_TYPES.includes(attachment.attachment_type as JobCardAttachmentType),
  );
}

export function hasProductionReport(
  attachments: Array<{ attachment_type?: string }> = [],
): boolean {
  return attachments.some((attachment) => {
    const type = String(attachment.attachment_type || '').toUpperCase();
    return type === 'PRODUCTION_REPORT' || type === 'NESTING_REPORT';
  });
}

export function meetsCuttingReleaseRequirements(
  attachments: Array<{ attachment_type?: string }> = [],
): boolean {
  return hasCuttingProgramFiles(attachments);
}

export const ATTACHMENT_TYPE_EXTENSIONS: Record<JobCardAttachmentType, string[]> = {
  DXF: ['.dxf'],
  DWG: ['.dwg'],
  NC: ['.nc', '.txt'],
  NCEX: ['.ncex'],
  PRODUCTION_REPORT: ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif'],
  CUSTOMER_DRAWING: ['.pdf', '.dxf', '.dwg', '.png', '.jpg', '.jpeg'],
  CUSTOMER_PO: ['.pdf'],
  PART_QUANTITY_PDF: ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif'],
  BENDING_DRAWING: ['.pdf', '.dxf', '.dwg', '.png', '.jpg', '.jpeg'],
};

export const AUTOCAD_DRAWING_EXTENSIONS = ['.dxf', '.dwg', '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.nc', '.ncex'];

export function getFileExtension(filename: string): string {
  const base = String(filename || '').split(/[/\\]/).pop() || '';
  const dot = base.lastIndexOf('.');
  return dot >= 0 ? base.slice(dot).toLowerCase() : '';
}

export function getAllowedExtensions(type: JobCardAttachmentType): string[] {
  return ATTACHMENT_TYPE_EXTENSIONS[type] || [];
}

export function formatAllowedExtensions(type: JobCardAttachmentType): string {
  return getAllowedExtensions(type).join(', ');
}

export function isFileAllowedForAttachmentType(type: JobCardAttachmentType, filename: string): boolean {
  return getAllowedExtensions(type).includes(getFileExtension(filename));
}

export function isFileAllowedForExtensions(filename: string, extensions: string[]): boolean {
  return extensions.includes(getFileExtension(filename));
}

export const ATTACHMENT_TYPE_OPTIONS: { value: JobCardAttachmentType; label: string; accept: string }[] = [
  { value: 'DXF', label: 'DXF File', accept: '' },
  { value: 'DWG', label: 'DWG File', accept: '' },
  { value: 'NC', label: 'NC File', accept: '' },
  { value: 'NCEX', label: 'NCEX File', accept: '' },
  { value: 'PRODUCTION_REPORT', label: 'Production Report', accept: '.pdf,.png,.jpg,.jpeg,.webp,.gif,application/pdf,image/*' },
  { value: 'CUSTOMER_DRAWING', label: 'Customer Drawing', accept: '.pdf,.png,.jpg,.jpeg,application/pdf,image/*' },
  { value: 'CUSTOMER_PO', label: 'Customer PO (PDF)', accept: '.pdf,application/pdf' },
  { value: 'PART_QUANTITY_PDF', label: 'Attach Part Quantity PDF', accept: '.pdf,.png,.jpg,.jpeg,.webp,.gif,application/pdf,image/*' },
  { value: 'BENDING_DRAWING', label: 'Bending (Drawing)', accept: '.pdf,.png,.jpg,.jpeg,application/pdf,image/*' },
];

export function getAttachmentTypeLabel(type: string): string {
  const normalized = type === 'NESTING_REPORT' ? 'PRODUCTION_REPORT' : type;
  return ATTACHMENT_TYPE_OPTIONS.find((opt) => opt.value === normalized)?.label || type;
}

export function createEmptyJobCardPayload(): JobCardFormPayload {
  return {
    customer_id: '',
    customer_email: '',
    customer_mobile: '',
    customer_address: '',
    drawing_id: null,
    job_date: new Date().toISOString().slice(0, 10),
    programmer_name: '',
    programmer_user_id: '',
    auto_card_drawing: false,
    with_material: false,
    with_po: false,
    material_name: '',
    thickness_mm: 1.5,
    gas_type: 'Nitrogen',
    bending_required: false,
    bending_drawing_attached: false,
    job_qty_req: null,
    bending_stroke_req: 0,
    fabrication_required: false,
    fabrication_qty: null,
    powder_coating_required: false,
    powder_coating_qty: null,
    machine_no: null,
    machine_operator_id: null,
    bending_operator_id: null,
    customer_challan_no: '',
    customer_po_no: '',
    billing_date: '',
  };
}

export function jobCardToFormPayload(job: JobCardDetail): JobCardFormPayload {
  const processes = job.processes || [];
  const getQty = (particular: string) =>
    processes.find((p) => p.particular === particular)?.required_qty ?? 0;

  return {
    customer_id: job.customer_id,
    customer_email: job.customer_email || job.customer?.email || '',
    customer_mobile: job.customer_mobile || job.customer?.mobile || '',
    customer_address: job.customer_address || job.customer?.address || '',
    drawing_id: job.drawing_id ?? null,
    job_date: job.job_date || new Date().toISOString().slice(0, 10),
    programmer_name: job.programmer_name || '',
    programmer_user_id: job.programmer_user_id ?? '',
    auto_card_drawing: job.auto_card_drawing,
    with_material: job.with_material,
    with_po: job.with_po ?? Boolean(job.customer_po_no || job.billing_date),
    material_name: job.material_name,
    thickness_mm: Number(job.thickness_mm),
    gas_type: job.gas_type,
    bending_required: job.bending_required,
    bending_drawing_attached: job.bending_drawing_attached,
    job_qty_req: (() => {
      const qty = getQty('Job Qty');
      return qty > 0 ? qty : null;
    })(),
    bending_stroke_req: getQty('Bending Stroke'),
    fabrication_required: job.fabrication_required ?? false,
    fabrication_qty: job.fabrication_qty ?? null,
    powder_coating_required: job.powder_coating_required ?? false,
    powder_coating_qty: job.powder_coating_qty ?? null,
    machine_no: job.machine_no ?? null,
    machine_operator_id: job.machine_operator_id ?? null,
    bending_operator_id: job.bending_operator_id ?? null,
    customer_challan_no: job.customer_challan_no || '',
    customer_po_no: job.customer_po_no || '',
    billing_date: job.billing_date || '',
  };
}

export function formPayloadToApi(payload: JobCardFormPayload) {
  const customerId = payload.customer_id === '' ? null : Number(payload.customer_id);
  return {
    customer_id: customerId,
    customer_email: payload.customer_email || null,
    customer_mobile: payload.customer_mobile || null,
    customer_address: payload.customer_address || null,
    drawing_id: payload.drawing_id,
    job_date: payload.job_date,
    programmer_name: payload.programmer_name,
    programmer_user_id: payload.programmer_user_id === '' ? null : Number(payload.programmer_user_id),
    auto_card_drawing: payload.auto_card_drawing,
    with_material: payload.with_material,
    material_name: payload.material_name,
    thickness_mm: payload.thickness_mm,
    gas_type: payload.gas_type,
    bending_required: payload.bending_required,
    bending_drawing_attached: payload.bending_required ? payload.bending_drawing_attached : false,
    job_qty_req: payload.job_qty_req ?? 0,
    bending_stroke_req: payload.bending_required ? (payload.bending_stroke_req ?? 0) : 0,
    fabrication_required: payload.fabrication_required,
    fabrication_qty: payload.fabrication_required ? (payload.fabrication_qty ?? null) : null,
    powder_coating_required: payload.powder_coating_required,
    powder_coating_qty: payload.powder_coating_required ? (payload.powder_coating_qty ?? null) : null,
    machine_no: payload.machine_no,
    machine_operator_id: payload.machine_operator_id,
    bending_operator_id: payload.bending_required ? payload.bending_operator_id : null,
    customer_challan_no: payload.customer_challan_no,
    with_po: payload.with_po,
    customer_po_no: payload.with_po ? payload.customer_po_no : null,
    billing_date: payload.with_po ? (payload.billing_date || null) : null,
  };
}

export function jobHasPurchaseOrder(job: {
  with_po?: boolean | null;
  customer_po_no?: string | null;
} | null | undefined): boolean {
  if (!job) return false;
  return Boolean(job.with_po) || Boolean(String(job.customer_po_no || '').trim());
}

export function resolveInvoiceQuantity(job: {
  charge_qty?: number | null;
  job_qty?: number | null;
  processes?: JobCardProcess[] | null;
} | null | undefined): number | null {
  if (!job) return null;
  const processQty = (job.processes || []).find((process) => process.particular === 'Job Qty')?.required_qty;
  for (const value of [job.charge_qty, job.job_qty, processQty]) {
    const qty = value == null ? NaN : Number(value);
    if (Number.isFinite(qty) && qty > 0) return qty;
  }
  return null;
}

/** Invoice subtotal. PO jobs use qty × unit price only — manufacturing cost is not billed. */
export function resolveInvoiceSubtotal(job: {
  total_job_cost?: number | null;
  charges_amount?: number | null;
  thickness_mm?: number | null;
  with_po?: boolean | null;
  customer_po_no?: string | null;
  charge_qty?: number | null;
  unit_price?: number | null;
}): number {
  if (jobHasPurchaseOrder(job)) {
    const chargesAmount = job.charges_amount != null ? Number(job.charges_amount) : NaN;
    if (Number.isFinite(chargesAmount) && chargesAmount > 0) {
      return Math.round(chargesAmount * 100) / 100;
    }
    const qty = job.charge_qty != null ? Number(job.charge_qty) : NaN;
    const unitPrice = job.unit_price != null ? Number(job.unit_price) : NaN;
    if (Number.isFinite(qty) && qty > 0 && Number.isFinite(unitPrice) && unitPrice > 0) {
      return Math.round(qty * unitPrice * 100) / 100;
    }
    return 0;
  }

  const totalJobCost = job.total_job_cost != null ? Number(job.total_job_cost) : NaN;
  if (Number.isFinite(totalJobCost) && totalJobCost > 0) {
    return Math.round(totalJobCost * 100) / 100;
  }

  const chargesAmount = job.charges_amount != null ? Number(job.charges_amount) : NaN;
  if (Number.isFinite(chargesAmount) && chargesAmount > 0) {
    return Math.round(chargesAmount * 100) / 100;
  }

  return Math.round(Number(job.thickness_mm || 0) * 1200);
}
