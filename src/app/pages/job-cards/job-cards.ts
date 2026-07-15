import { Component, inject, signal, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, switchMap, debounceTime, takeUntil } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { RouterLink } from '@angular/router';

interface JobCardListResponse {
  total: number;
  page: number;
  limit: number;
  jobCards: any[];
}

@Component({
  selector: 'app-job-cards',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      
      <!-- Title -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Job Cards Register</h2>
          <p class="text-xs text-slate-400">Create, view, edit, and print job cards. Use Production Workflow for shopfloor execution.</p>
        </div>
        <a *ngIf="canCreateJobCard()" routerLink="/job-cards/new"
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg flex items-center gap-2">
          <span>📋</span> Create Job Card
        </a>
      </div>

      <div class="max-w-md">
        <input type="text"
               [(ngModel)]="searchQuery"
               (ngModelChange)="onSearchChange()"
               placeholder="Search job number, customer, material..."
               class="w-full px-4 py-2.5 rounded-xl bg-zinc-900/60 border border-white/10 text-sm outline-none focus:border-emerald-500/50" />
      </div>

      <!-- Job Cards Grid List -->
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <div *ngFor="let card of jobCards(); trackBy: trackJobCard" 
             class="p-5 rounded-2xl glass-panel border border-white/5 shadow-sm space-y-4 hover:shadow-lg transition-all relative overflow-hidden">
          
          <!-- Card Content wrapper to make it clickable and open report view -->
          <a [routerLink]="['/job-cards', card.id]" 
             class="block space-y-4 group cursor-pointer text-inherit hover:no-underline">
            
            <!-- Top badge and sequential JC ID -->
            <div class="flex justify-between items-center">
              <div class="flex items-center gap-2">
                <h4 class="font-bold text-sm text-emerald-500 group-hover:text-emerald-400 transition-colors">{{ card.job_number }}</h4>
                <span class="text-[10px] text-slate-500 font-mono">#{{ card.id }}</span>
              </div>
              <span class="px-2 py-0.5 text-[9px] font-bold uppercase rounded-lg"
                    [ngClass]="{
                      'bg-slate-500/10 text-slate-400 border border-slate-500/20': card.status === 'Pending',
                      'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20': card.status === 'Cutting',
                      'bg-sky-500/10 text-sky-400 border border-sky-500/20': card.status === 'Cutting QC',
                      'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20': card.status === 'Bending',
                      'bg-violet-500/10 text-violet-400 border border-violet-500/20': card.status === 'Bending QC',
                      'bg-amber-500/10 text-amber-400 border border-amber-500/20': card.status === 'Invoicing',
                      'bg-purple-500/10 text-purple-400 border border-purple-500/20': card.status === 'Dispatch',
                      'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20': card.status === 'Completed'
                    }">
                {{ card.status }}
              </span>
            </div>

            <!-- Specs Info -->
            <div class="grid grid-cols-1 gap-2.5 text-xs">
              <!-- General Info -->
              <div class="space-y-1.5 pb-2 border-b border-slate-200/5 dark:border-slate-800/40">
                <div class="flex justify-between">
                  <span class="text-slate-400">Customer:</span>
                  <span class="font-semibold text-slate-200 truncate max-w-[170px]" [title]="card.customer?.company_name || card.customer?.name">{{ card.customer?.company_name || card.customer?.name }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Programmer:</span>
                  <span class="font-semibold text-slate-200">{{ card.programmer_name || 'N/A' }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Drawing File:</span>
                  <span class="font-semibold text-slate-200 font-mono truncate max-w-[150px]" [title]="card.drawing?.filename">{{ card.drawing?.filename || 'N/A' }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Auto Dwg / Material:</span>
                  <span class="font-semibold text-slate-200">{{ card.auto_card_drawing ? 'Yes' : 'No' }} / {{ card.with_material ? 'Yes' : 'No' }}</span>
                </div>
              </div>

              <!-- Process Specs -->
              <div class="space-y-1.5 pb-2 border-b border-slate-200/5 dark:border-slate-800/40">
                <div class="flex justify-between">
                  <span class="text-slate-400">Material / Thickness:</span>
                  <span class="font-semibold text-slate-200">{{ card.material_name }} / {{ card.thickness_mm }}mm</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Assist Gas:</span>
                  <span class="font-semibold text-slate-200">{{ card.gas_type }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Machine / Op:</span>
                  <span class="font-semibold text-slate-200">M/C No. {{ card.machine_no || 'N/A' }} ({{ card.machineOperatorUser?.full_name || card.machine_operator || 'Unassigned' }})</span>
                </div>
              </div>

              <!-- Bending Specs -->
              <div class="space-y-1.5 pb-2 border-b border-slate-200/5 dark:border-slate-800/40">
                <div class="flex justify-between">
                  <span class="text-slate-400">Bending Required:</span>
                  <span class="font-semibold text-slate-200">{{ card.bending_required ? 'Yes' : 'No' }}</span>
                </div>
                <div class="flex justify-between" *ngIf="card.bending_required">
                  <span class="text-slate-400">Bending Op / Dwg:</span>
                  <span class="font-semibold text-slate-200">{{ card.bendingOperatorUser?.full_name || card.bending_operator || 'N/A' }} ({{ card.bending_drawing_attached ? 'Attached' : 'No Dwg' }})</span>
                </div>
              </div>

              <!-- Billing & References -->
              <div class="space-y-1.5">
                <div class="flex justify-between">
                  <span class="text-slate-400">Cust Challan / PO:</span>
                  <span class="font-semibold text-slate-200">{{ card.customer_challan_no || 'N/A' }} / {{ card.customer_po_no || 'N/A' }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Our Bill & Challan:</span>
                  <span class="font-semibold text-slate-200">{{ card.our_bill_challan || 'N/A' }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">PO Date / Dispatch:</span>
                  <span class="font-semibold text-slate-200">{{ card.billing_date || 'N/A' }} / {{ card.date_of_dispatch || 'N/A' }}</span>
                </div>
              </div>
            </div>
          </a>

          <!-- Action buttons -->
          <div class="flex gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <a *ngIf="canEditJobCard(card)" [routerLink]="['/job-cards', card.id, 'edit']"
               class="flex-1 text-center py-2.5 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 font-bold text-xs rounded-xl transition-all">
              Edit
            </a>
            <a [routerLink]="['/job-cards', card.id]"
               class="flex-1 text-center py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow transition-all">
              View Job
            </a>
          </div>

        </div>

        <div *ngIf="!loading() && !jobCards().length" class="col-span-full text-center py-8 text-slate-400">
          No Job Cards registered in this category.
        </div>
        <div *ngIf="loading()" class="col-span-full text-center py-8 text-slate-400">
          Loading job cards...
        </div>
      </div>

      <div *ngIf="total() > 0" class="flex items-center justify-between pt-2 text-xs text-slate-400">
        <span>Showing {{ jobCards().length }} of {{ total() }} job cards</span>
        <div class="flex items-center gap-2">
          <button type="button"
                  [disabled]="page() <= 1 || loading()"
                  (click)="goToPage(page() - 1)"
                  class="px-3 py-1.5 rounded-lg border border-slate-700 disabled:opacity-40 hover:bg-slate-800">
            Previous
          </button>
          <span>Page {{ page() }} / {{ totalPages() }}</span>
          <button type="button"
                  [disabled]="page() >= totalPages() || loading()"
                  (click)="goToPage(page() + 1)"
                  class="px-3 py-1.5 rounded-lg border border-slate-700 disabled:opacity-40 hover:bg-slate-800">
            Next
          </button>
        </div>
      </div>

      <!-- Create Job Card Modal -->
      <div *ngIf="showCreateModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-2xl p-6 rounded-2xl glass-panel border border-white/10 bg-slate-950/90 max-h-[90vh] overflow-y-auto space-y-4">
          <h3 class="font-bold text-lg border-b border-slate-800 pb-3">Generate Custom Job Card</h3>
          
          <form (ngSubmit)="onCreateJobCard()" class="space-y-4 text-xs">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-slate-400 mb-1">Select Customer</label>
                <div class="flex gap-2">
                  <select [(ngModel)]="formCustomerId" (change)="onCustomerSelect()" name="formCustomerId" required class="min-w-0 flex-1 p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
                    <option value="" disabled>Choose customer...</option>
                    <option *ngFor="let c of customers()" [value]="c.id">{{ c.name || c.company_name }}</option>
                  </select>
                  <button type="button"
                          (click)="showCreateCustomerModal.set(true)"
                          class="h-10 w-10 shrink-0 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-lg leading-none"
                          title="Register new customer">
                    +
                  </button>
                </div>
              </div>

              <div>
                <label class="block text-slate-400 mb-1">Select Drawing</label>
                <div class="flex gap-2">
                  <select [(ngModel)]="formDrawingId" name="formDrawingId" class="min-w-0 flex-1 p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
                    <option value="">Choose drawing...</option>
                    <option *ngFor="let d of drawings()" [value]="d.id">{{ d.drawing_code || ('#' + d.id) }} — {{ d.filename }} (v{{ d.version }})</option>
                  </select>
                  <button type="button"
                          (click)="triggerJobCardDrawingUpload()"
                          class="h-10 w-10 shrink-0 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-lg leading-none"
                          title="Upload drawing">
                    +
                  </button>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label class="block text-slate-400 mb-1">Programmer Name</label>
                <input type="text" [(ngModel)]="formProgrammer" name="formProgrammer" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Material Name (e.g. MS, SS)</label>
                <input type="text" [(ngModel)]="formMaterial" name="formMaterial" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Thickness (mm)</label>
                <input type="number" step="0.01" [(ngModel)]="formThickness" name="formThickness" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label class="block text-slate-400 mb-1">Gas Type</label>
                <select [(ngModel)]="formGas" name="formGas" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
                  <option value="Oxygen">Oxygen</option>
                  <option value="Nitrogen">Nitrogen</option>
                  <option value="Air">Air</option>
                </select>
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Machine Assign</label>
                <select [(ngModel)]="formMachineNo" name="formMachineNo" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
                  <option [value]="1">Machine No. 1 (3kW)</option>
                  <option [value]="2">Machine No. 2 (6kW)</option>
                </select>
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Cutting Operator</label>
                <select [(ngModel)]="formMachineOperatorId" name="formMachineOperatorId" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
                  <option value="">Select operator...</option>
                  <option *ngFor="let operator of machineOperators()" [value]="operator.id">{{ operator.full_name }} ({{ operator.username }})</option>
                </select>
              </div>
            </div>

            <!-- Bending details -->
            <div class="p-4 rounded-xl bg-slate-900/60 border border-white/5 space-y-3">
              <h4 class="font-bold text-slate-300">Bending Process Details</h4>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div class="flex items-center gap-2 py-2">
                  <input type="checkbox" [(ngModel)]="formBendingRequired" name="formBendingRequired" id="formBendingRequired" class="w-4 h-4 rounded accent-emerald-500">
                  <label for="formBendingRequired" class="text-slate-300 cursor-pointer">Bending Required</label>
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">Bending Operator</label>
                  <select [(ngModel)]="formBendingOperatorId" name="formBendingOperatorId" [disabled]="!formBendingRequired" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300 disabled:opacity-50">
                    <option value="">Select operator...</option>
                    <option *ngFor="let operator of bendingOperators()" [value]="operator.id">{{ operator.full_name }} ({{ operator.username }})</option>
                  </select>
                </div>
                <div class="flex items-center gap-2 py-2">
                  <input type="checkbox" [(ngModel)]="formBendingDrawingAttached" name="formBendingDrawingAttached" [disabled]="!formBendingRequired" id="formBendingDrawingAttached" class="w-4 h-4 rounded accent-emerald-500 disabled:opacity-50">
                  <label for="formBendingDrawingAttached" class="text-slate-300 cursor-pointer disabled:opacity-50">Bending Drawing Attached</label>
                </div>
              </div>
            </div>

            <!-- Quantities specifications -->
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label class="block text-slate-400 mb-1">Job Qty Required</label>
                <input type="number" [(ngModel)]="formQtyJob" name="formQtyJob" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Bending Stroke Required</label>
                <input type="number" [(ngModel)]="formQtyBending" name="formQtyBending" [disabled]="!formBendingRequired" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none disabled:opacity-50">
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Welding Qty Required</label>
                <input type="number" [(ngModel)]="formQtyWelding" name="formQtyWelding" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Buffing Qty Required</label>
                <input type="number" [(ngModel)]="formQtyBuffing" name="formQtyBuffing" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
              </div>
            </div>

            <!-- Billing references (Monochrome prints reference) -->
            <div class="p-4 rounded-xl bg-slate-900/60 border border-white/5 space-y-3">
              <h4 class="font-bold text-slate-300">Monochrome Printing References</h4>
              <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label class="block text-slate-400 mb-1">Customer Challan No.</label>
                  <input type="text" [(ngModel)]="formChallanNo" name="formChallanNo" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">Our Bill & Challan</label>
                  <input type="text" [(ngModel)]="formOurBill" name="formOurBill" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">Customer PO No.</label>
                  <input type="text" [(ngModel)]="formPONo" name="formPONo" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">Date of PO</label>
                  <input type="date" [(ngModel)]="formBillingDate" name="formBillingDate" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
                </div>
              </div>
            </div>

            <div class="flex justify-end gap-3 pt-3">
              <button type="button" (click)="showCreateModal.set(false)" class="px-4 py-2 border border-slate-800 rounded-lg hover:bg-slate-900 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Generate</button>
            </div>
          </form>
        </div>
      </div>

      <input type="file" id="jobCardDrawingFileInput" (change)="onJobCardDrawingSelected($event)" class="hidden" accept=".dxf,.dwg,.pdf,.png,.jpg,.jpeg">

      <!-- Register Customer Modal -->
      <div *ngIf="showCreateCustomerModal()" class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div class="w-full max-w-lg p-6 rounded-2xl glass-panel border border-white/10 bg-slate-950/95 max-h-[90vh] overflow-y-auto space-y-4">
          <h3 class="font-bold text-lg border-b border-slate-800 pb-3">Register New Customer</h3>
          
          <form (ngSubmit)="onCreateCustomer()" class="space-y-4 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-slate-400 mb-1">Company Name</label>
                <input type="text" [(ngModel)]="newCompany" name="newCompany" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Contact Person</label>
                <input type="text" [(ngModel)]="newName" name="newName" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-slate-400 mb-1">Mobile</label>
                <input type="text" [(ngModel)]="newMobile" name="newMobile" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Email</label>
                <input type="email" [(ngModel)]="newEmail" name="newEmail" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
              </div>
            </div>

            <div>
              <label class="block text-slate-400 mb-1">GST Number</label>
              <input type="text" [(ngModel)]="newGST" name="newGST" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
            </div>

            <div>
              <label class="block text-slate-400 mb-1">Address</label>
              <textarea [(ngModel)]="newAddress" name="newAddress" rows="3" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none"></textarea>
            </div>

            <div class="flex justify-end gap-3 pt-3">
              <button type="button" (click)="showCreateCustomerModal.set(false)" class="px-4 py-2 border border-slate-800 rounded-lg hover:bg-slate-900 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Save</button>
            </div>
          </form>
        </div>
      </div>

    </div>
  `
})
export class JobCardsComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly destroy$ = new Subject<void>();
  private readonly search$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();

  jobCards = signal<any[]>([]);
  customers = signal<any[]>([]);
  drawings = signal<any[]>([]);
  machineOperators = signal<any[]>([]);
  bendingOperators = signal<any[]>([]);

  showCreateModal = signal<boolean>(false);
  showCreateCustomerModal = signal<boolean>(false);
  loading = signal(false);
  total = signal(0);
  page = signal(1);
  limit = signal(12);
  totalPages = signal(1);
  searchQuery = '';

  // Form Fields
  formCustomerId = '';
  formDrawingId = '';
  formProgrammer = '';
  formMaterial = 'MS';
  formThickness = 1.5;
  formGas = 'Nitrogen';
  formMachineNo = 2;
  formMachineOperatorId: number | '' = '';
  formBendingRequired = false;
  formBendingDrawingAttached = false;
  formBendingOperatorId: number | '' = '';
  formQtyJob = 100;
  formQtyBending = 0;
  formQtyWelding = 0;
  formQtyBuffing = 0;

  // Billing refs
  formChallanNo = '';
  formOurBill = '';
  formPONo = '';
  formBillingDate = '';

  // New customer fields
  newCompany = '';
  newName = '';
  newMobile = '';
  newEmail = '';
  newGST = '';
  newAddress = '';

  activeDrawingUploadCustomerId: string | null = null;

  ngOnInit() {
    const fetchJobCards = () => {
      this.loading.set(true);
      return this.api.get<JobCardListResponse>('job-cards', this.buildQueryParams());
    };

    this.search$
      .pipe(debounceTime(300), switchMap(fetchJobCards), takeUntil(this.destroy$))
      .subscribe(this.handleJobCardResponse());

    this.reload$
      .pipe(switchMap(fetchJobCards), takeUntil(this.destroy$))
      .subscribe(this.handleJobCardResponse());

    this.loadJobCards();
    this.loadCustomers();
    this.loadOperators();
  }

  canCreateJobCard(): boolean {
    return this.auth.hasPermission('jobcards.create');
  }

  canEditJobCard(card: { is_locked?: boolean; status?: string }): boolean {
    if (!this.auth.hasPermission('jobcards.create') && !this.auth.hasPermission('jobcards.edit')) {
      return false;
    }
    return !card.is_locked && card.status === 'Pending';
  }

  openCreateModal(): void {
    this.loadOperators();
    this.showCreateModal.set(true);
  }

  loadOperators(): void {
    this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'machine' }).subscribe({
      next: (res) => this.machineOperators.set(res.operators || []),
      error: () => this.notification.error('Failed to load cutting operators.'),
    });

    this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'bending' }).subscribe({
      next: (res) => this.bendingOperators.set(res.operators || []),
      error: () => this.notification.error('Failed to load bending operators.'),
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private handleJobCardResponse() {
    return {
      next: (res: JobCardListResponse) => {
        this.jobCards.set(res.jobCards ?? []);
        this.total.set(res.total ?? 0);
        this.page.set(res.page ?? 1);
        this.limit.set(res.limit ?? 12);
        this.totalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 12))));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Failed to load job cards.');
      },
    };
  }

  buildQueryParams() {
    const params: Record<string, string | number> = {
      page: this.page(),
      limit: this.limit(),
    };
    if (this.searchQuery.trim()) {
      params['search'] = this.searchQuery.trim();
    }
    return params;
  }

  trackJobCard(_index: number, card: { id: number }): number {
    return card.id;
  }

  onSearchChange() {
    this.page.set(1);
    this.search$.next();
  }

  goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.reload$.next();
  }

  loadJobCards() {
    this.reload$.next();
  }

  loadCustomers() {
    this.api.get<any>('customers', { page: 1, limit: 100 }).subscribe({
      next: res => this.customers.set(res.customers),
      error: err => console.error(err)
    });
  }

  onCreateCustomer() {
    if (!this.newCompany || !this.newName || !this.newMobile) {
      this.notification.error('Please fill in all required customer fields.');
      return;
    }

    const payload = {
      name: this.newName,
      company_name: this.newCompany,
      mobile: this.newMobile,
      email: this.newEmail,
      gst_number: this.newGST,
      address: this.newAddress,
      outstanding_amount: 0.00
    };

    this.api.post<any>('customers', payload).subscribe({
      next: res => {
        const createdCompany = this.newCompany;
        const createdMobile = this.newMobile;
        const customer = res?.customer ?? res;
        const customerId = customer?.id;

        this.notification.success('Customer registered successfully!');
        this.showCreateCustomerModal.set(false);
        this.resetCustomerForm();

        this.api.get<any>('customers').subscribe({
          next: customersRes => {
            this.customers.set(customersRes.customers);
            const selectedCustomerId = customerId ?? customersRes.customers.find((c: any) => c.company_name === createdCompany && c.mobile === createdMobile)?.id;
            if (selectedCustomerId) {
              this.formCustomerId = selectedCustomerId;
              this.onCustomerSelect();
            }
          },
          error: () => this.notification.error('Customer created, but failed to refresh customer list.')
        });
      },
      error: () => this.notification.error('Error registering customer.')
    });
  }

  resetCustomerForm() {
    this.newCompany = '';
    this.newName = '';
    this.newMobile = '';
    this.newEmail = '';
    this.newGST = '';
    this.newAddress = '';
  }

  private extractInquiries(res: any): any[] {
    return Array.isArray(res) ? res : (res?.inquiries ?? []);
  }

  onCustomerSelect() {
    if (!this.formCustomerId) {
      this.drawings.set([]);
      this.formDrawingId = '';
      return;
    }

    this.api.get<any>('inquiries', { customer_id: this.formCustomerId, limit: 100 }).subscribe({
      next: res => {
        const customerInquiries = this.extractInquiries(res);
        const list: any[] = [];
        customerInquiries.forEach(inq => {
          if (inq.drawings) {
            inq.drawings.forEach((d: any) => {
              list.push(d);
            });
          }
        });
        this.drawings.set(list);
        if (list.length > 0) {
          this.formDrawingId = list[0].id;
        } else {
          this.formDrawingId = '';
        }
      }
    });
  }

  triggerJobCardDrawingUpload() {
    if (!this.formCustomerId) {
      this.notification.error('Please select a customer before uploading a drawing.');
      return;
    }

    this.activeDrawingUploadCustomerId = this.formCustomerId;
    const input = document.getElementById('jobCardDrawingFileInput') as HTMLInputElement;
    if (input) {
      input.value = '';
      input.click();
    }
  }

  onJobCardDrawingSelected(event: any) {
    const file = event.target.files[0];
    if (!file || !this.activeDrawingUploadCustomerId) return;

    this.api.get<any>('inquiries', { customer_id: this.activeDrawingUploadCustomerId, limit: 10 }).subscribe({
      next: inquiryResponse => {
        const inquiries = this.extractInquiries(inquiryResponse);
        const existingInquiry = inquiries.find(inq => inq.customer_id === this.activeDrawingUploadCustomerId);
        if (existingInquiry?.id) {
          this.uploadJobCardDrawing(file, existingInquiry.id);
          return;
        }

        this.api.post<any>('inquiries', {
          customer_id: this.activeDrawingUploadCustomerId,
          source: 'Manual',
          notes: 'Drawing uploaded while generating job card.'
        }).subscribe({
          next: inquiryResponse => {
            const inquiryId = inquiryResponse?.id ?? inquiryResponse?.inquiry?.id;
            if (inquiryId) {
              this.uploadJobCardDrawing(file, inquiryId);
              return;
            }

            this.api.get<any>('inquiries', { customer_id: this.activeDrawingUploadCustomerId, limit: 10 }).subscribe({
              next: refreshedResponse => {
                const refreshedInquiries = this.extractInquiries(refreshedResponse);
                const createdInquiry = refreshedInquiries.find(inq => inq.customer_id === this.activeDrawingUploadCustomerId);
                if (!createdInquiry?.id) {
                  this.notification.error('Failed to create inquiry for drawing upload.');
                  return;
                }
                this.uploadJobCardDrawing(file, createdInquiry.id);
              },
              error: () => this.notification.error('Failed to load new inquiry for drawing upload.')
            });
          },
          error: () => this.notification.error('Failed to create inquiry for drawing upload.')
        });
      },
      error: () => this.notification.error('Failed to load customer inquiries.')
    });
  }

  uploadJobCardDrawing(file: File, inquiryId: number) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('inquiry_id', String(inquiryId));
    formData.append('filename', file.name);
    formData.append('file_type', file.name.split('.').pop()?.toUpperCase() || 'PDF');
    formData.append('version', '1');

    this.api.uploadFile<any>('inquiries/drawings/upload', formData).subscribe({
      next: res => {
        const uploadedDrawing = res?.drawing ?? res;
        this.notification.success('Drawing uploaded successfully!');
        this.refreshDrawingsAndSelect(file.name, uploadedDrawing?.id);
        this.activeDrawingUploadCustomerId = null;
      },
      error: () => this.notification.error('Drawing upload failed.')
    });
  }

  refreshDrawingsAndSelect(filename: string, drawingId?: string) {
    if (!this.formCustomerId) return;

    this.api.get<any>('inquiries', { customer_id: this.formCustomerId, limit: 100 }).subscribe({
      next: res => {
        const customerInquiries = this.extractInquiries(res);
        const list: any[] = [];
        customerInquiries.forEach(inq => {
          if (inq.drawings) {
            inq.drawings.forEach((d: any) => list.push(d));
          }
        });
        this.drawings.set(list);
        this.formDrawingId = drawingId || list.find(d => d.filename === filename)?.id || list[0]?.id || '';
      },
      error: () => this.notification.error('Drawing uploaded, but failed to refresh drawing list.')
    });
  }

  onCreateJobCard() {
    if (!this.formCustomerId) {
      this.notification.error('Please select a customer.');
      return;
    }

    if (!this.formMachineOperatorId) {
      this.notification.error('Please assign a machine operator.');
      return;
    }

    const payload = {
      customer_id: this.formCustomerId,
      drawing_id: this.formDrawingId ? Number(this.formDrawingId) : null,
      programmer_name: this.formProgrammer,
      auto_card_drawing: true,
      with_material: true,
      material_name: this.formMaterial,
      thickness_mm: this.formThickness,
      gas_type: this.formGas,
      machine_no: this.formMachineNo,
      machine_operator_id: Number(this.formMachineOperatorId),
      bending_required: this.formBendingRequired,
      bending_drawing_attached: this.formBendingDrawingAttached,
      bending_operator_id: this.formBendingRequired && this.formBendingOperatorId ? Number(this.formBendingOperatorId) : null,
      job_qty_req: this.formQtyJob,
      bending_stroke_req: this.formQtyBending,
      welding_qty_req: this.formQtyWelding,
      buffing_qty_req: this.formQtyBuffing,
      customer_challan_no: this.formChallanNo,
      our_bill_challan: this.formOurBill,
      customer_po_no: this.formPONo,
      billing_date: this.formBillingDate || null
    };

    this.api.post<any>('job-cards', payload).subscribe({
      next: () => {
        this.notification.success('Job Card generated successfully!');
        this.showCreateModal.set(false);
        this.loadJobCards();
      },
      error: () => this.notification.error('Failed to generate Job Card.')
    });
  }
}
