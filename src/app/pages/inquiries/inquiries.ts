import { Component, inject, signal, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, switchMap, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';

interface InquiryDrawing {
  id: number;
  drawing_code?: string;
  inquiry_id?: number | null;
  filename: string;
  file_type: string;
  version: number;
  is_approved: boolean;
}

interface InquiryItem {
  id: number;
  inquiry_code: string;
  source: string;
  status: string;
  notes?: string;
  created_at: string;
  customer?: { company_name?: string; name?: string };
  drawings?: InquiryDrawing[];
}

interface InquiryListResponse {
  total: number;
  page: number;
  limit: number;
  inquiries: InquiryItem[];
}

@Component({
  selector: 'app-inquiries',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      
      <!-- Top Title -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Inquiry & Drawing Management</h2>
          <p class="text-xs text-slate-400">Receive inquiries, upload DWG/DXF drawings, and auto-generate profit estimations.</p>
        </div>
        <button (click)="showCreateInquiryModal.set(true)" 
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg flex items-center gap-2">
          <span>📩</span> New Inquiry
        </button>
      </div>

      <!-- Filters -->
      <div class="flex flex-col sm:flex-row gap-3">
        <input type="text"
               [(ngModel)]="searchQuery"
               (ngModelChange)="onSearchChange($event)"
               placeholder="Search by company, customer, or notes..."
               class="flex-1 px-4 py-2.5 rounded-xl bg-zinc-900/60 border border-white/10 text-sm outline-none focus:border-emerald-500/50" />
        <select [(ngModel)]="statusFilter"
                (ngModelChange)="onFilterChange()"
                class="px-4 py-2.5 rounded-xl bg-zinc-900/60 border border-white/10 text-sm outline-none">
          <option value="">All Statuses</option>
          <option value="Received">Received</option>
          <option value="Estimated">Estimated</option>
          <option value="Quoted">Quoted</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
      </div>

      <!-- Main Columns -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <!-- Left: Inquiries & Drawings List (ColSpan 2) -->
        <div class="lg:col-span-2 space-y-4">
          <div *ngFor="let inq of inquiries(); trackBy: trackInquiry" class="p-5 rounded-2xl glass-panel shadow-sm border border-white/5 space-y-4">
            
            <!-- Inquiry Header -->
            <div class="flex justify-between items-start border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-[10px] font-mono text-emerald-400">{{ inq.inquiry_code }}</span>
                  <span class="text-[10px] text-slate-500">#{{ inq.id }}</span>
                </div>
                <h4 class="font-bold text-sm text-slate-200">{{ inq.customer?.company_name || 'Walk-In Customer' }}</h4>
                <p class="text-[10px] text-slate-400">Source: {{ inq.source }} | Registered: {{ inq.created_at | date:'medium' }}</p>
              </div>
              <span class="px-2 py-1 text-[9px] font-bold rounded-lg border"
                    [ngClass]="{
                      'bg-emerald-500/10 text-emerald-500 border-emerald-500/20': inq.status === 'Approved',
                      'bg-amber-500/10 text-amber-400 border-amber-500/20': inq.status === 'Estimated' || inq.status === 'Quoted',
                      'bg-blue-500/10 text-blue-400 border-blue-500/20': inq.status === 'Received'
                    }">
                {{ inq.status }}
              </span>
            </div>

            <!-- Notes -->
            <p *ngIf="inq.notes" class="text-xs text-slate-300 italic">{{ inq.notes }}</p>

            <!-- Associated Drawings List -->
            <div class="space-y-2.5">
              <h5 class="text-xs font-bold text-slate-400 uppercase tracking-wider">Drawings & Versions</h5>
              <div class="space-y-2">
                <div *ngFor="let draw of inq.drawings; trackBy: trackDrawing" class="p-3 bg-zinc-900/40 rounded-xl border border-white/5 flex items-center justify-between text-xs">
                  <div class="flex items-center gap-3">
                    <span class="text-lg">📐</span>
                    <div>
                      <p class="font-semibold text-slate-300">{{ draw.drawing_code || ('#' + draw.id) }} — {{ draw.filename }}</p>
                      <p class="text-[10px] text-slate-500">Format: {{ draw.file_type }} | Version: v{{ draw.version }}</p>
                    </div>
                  </div>
                  <div class="flex items-center gap-2">
                    <span *ngIf="draw.is_approved" class="px-2 py-0.5 text-[8px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded">
                      ✓ Approved
                    </span>
                    <button *ngIf="!draw.is_approved" 
                            (click)="approveDrawing(draw.id)" 
                            class="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-white transition-all">
                      Approve
                    </button>
                    <button (click)="openEstimator(inq.id, draw.id)" 
                            class="px-2.5 py-1 rounded border border-slate-700 hover:bg-slate-800 text-[10px] font-semibold text-slate-300">
                      Estimate Cost
                    </button>
                  </div>
                </div>
                <!-- Upload drawing button for this inquiry -->
                <button (click)="triggerUpload(inq.id)" 
                        class="w-full py-2.5 border border-dashed border-slate-700 hover:border-emerald-500/50 hover:bg-emerald-500/5 rounded-xl text-xs font-semibold text-slate-400 hover:text-emerald-400 transition-all flex items-center justify-center gap-2">
                  <span>📤</span> Upload drawing (DXF/DWG/PDF)
                </button>
              </div>
            </div>

          </div>
          <p *ngIf="!loading() && !inquiries().length" class="text-slate-400 text-center py-6">No inquiries found.</p>
          <p *ngIf="loading()" class="text-slate-400 text-center py-6">Loading inquiries...</p>

          <!-- Pagination -->
          <div *ngIf="total() > 0" class="flex items-center justify-between pt-2 text-xs text-slate-400">
            <span>Showing {{ inquiries().length }} of {{ total() }} inquiries</span>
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
        </div>

        <!-- Right: Estimation Calculator Panel -->
        <div class="p-6 rounded-2xl glass-panel shadow-sm space-y-4 self-start">
          <h3 class="font-bold text-base border-b border-slate-800 pb-3 flex items-center gap-2">
            <span>🧮</span> Profit & Cost Estimator
          </h3>

          <div *ngIf="!activeEstimatorInquiryId()" class="text-xs text-slate-400 text-center py-8">
            Click "Estimate Cost" on any drawing to load parameters.
          </div>

          <form *ngIf="activeEstimatorInquiryId()" (ngSubmit)="calculateCost()" class="space-y-4 text-xs">
            <div>
              <label class="block text-slate-400 mb-1">Plate Weight (kg)</label>
              <input type="number" step="0.1" [(ngModel)]="estWeight" name="estWeight" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
            </div>
            <div>
              <label class="block text-slate-400 mb-1">Material Rate (₹/kg)</label>
              <input type="number" [(ngModel)]="estMaterialRate" name="estMaterialRate" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
            </div>
            <div>
              <label class="block text-slate-400 mb-1">Cut Length (meters)</label>
              <input type="number" step="0.01" [(ngModel)]="estCutLength" name="estCutLength" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
            </div>
            <div>
              <label class="block text-slate-400 mb-1">Cutting Rate (₹/m)</label>
              <input type="number" [(ngModel)]="estCuttingRate" name="estCuttingRate" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
            </div>
            <div>
              <label class="block text-slate-400 mb-1">Bending Stroke Count</label>
              <input type="number" [(ngModel)]="estBends" name="estBends" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
            </div>
            <div>
              <label class="block text-slate-400 mb-1">Bending Rate (₹/stroke)</label>
              <input type="number" [(ngModel)]="estBendingRate" name="estBendingRate" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
            </div>
            <div>
              <label class="block text-slate-400 mb-1">Labour & Machine Time (Hrs)</label>
              <input type="number" step="0.1" [(ngModel)]="estHours" name="estHours" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
            </div>
            <div>
              <label class="block text-slate-400 mb-1">Profit Margin (%)</label>
              <input type="number" [(ngModel)]="estMargin" name="estMargin" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
            </div>

            <button type="submit" class="w-full py-3 bg-emerald-600 hover:bg-emerald-500 font-bold rounded-xl text-white shadow-md transition-all">
              Calculate Cost Sheet
            </button>
          </form>

          <!-- Estimation Results sheet -->
          <div *ngIf="calculations()" class="p-4 rounded-xl bg-slate-900/60 border border-emerald-500/20 text-xs space-y-2">
            <h4 class="font-bold text-slate-300 border-b border-slate-800 pb-1.5 flex justify-between">
              <span>📋 Estimated Sheet Cost</span>
              <span class="text-[10px] text-emerald-400">Margin Applied</span>
            </h4>
            <div class="space-y-1 text-slate-400">
              <div class="flex justify-between"><span>Material Cost:</span><span class="font-semibold text-slate-200">₹{{ calculations()?.material_cost }}</span></div>
              <div class="flex justify-between"><span>Cutting Cost:</span><span class="font-semibold text-slate-200">₹{{ calculations()?.cutting_cost }}</span></div>
              <div class="flex justify-between"><span>Bending Press Cost:</span><span class="font-semibold text-slate-200">₹{{ calculations()?.bending_cost }}</span></div>
              <div class="flex justify-between"><span>Machining & Gas Cost:</span><span class="font-semibold text-slate-200">₹{{ calculations()?.machine_cost }}</span></div>
              <div class="flex justify-between"><span>Overhead Costs:</span><span class="font-semibold text-slate-200">₹{{ calculations()?.overhead_cost }}</span></div>
              <div class="border-t border-slate-800 my-2 pt-2 flex justify-between text-sm font-bold text-slate-100">
                <span>Total Cost:</span><span>₹{{ calculations()?.total_estimated_cost?.toFixed(2) }}</span>
              </div>
              <div class="flex justify-between text-base font-extrabold text-emerald-400 pt-1 border-t border-dashed border-slate-800">
                <span>Quoted Price:</span><span>₹{{ calculations()?.quoted_price?.toFixed(2) }}</span>
              </div>
            </div>
          </div>
        </div>

      </div>

      <!-- Hidden file input for drawings upload -->
      <input type="file" id="drawingFileInput" (change)="onFileSelected($event)" class="hidden" accept=".dxf,.dwg,.pdf,.png,.jpg,.jpeg">

      <!-- Create Inquiry Modal -->
      <div *ngIf="showCreateInquiryModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-lg p-6 rounded-2xl glass-panel border border-white/10 bg-slate-950/90 max-h-[90vh] overflow-y-auto space-y-4">
          <h3 class="font-bold text-lg border-b border-slate-800 pb-3">Record New Inquiry</h3>
          
          <form (ngSubmit)="onCreateInquiry()" class="space-y-4 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-slate-400 mb-1">Company Name</label>
                <input type="text" [(ngModel)]="newInquiryCompany" name="newInquiryCompany" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Contact Person</label>
                <input type="text" [(ngModel)]="newInquiryCustomerName" name="newInquiryCustomerName" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-slate-400 mb-1">Mobile</label>
                <input type="text" [(ngModel)]="newInquiryMobile" name="newInquiryMobile" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Email</label>
                <input type="email" [(ngModel)]="newInquiryEmail" name="newInquiryEmail" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
              </div>
            </div>

            <div>
              <label class="block text-slate-400 mb-1">GST Number</label>
              <input type="text" [(ngModel)]="newInquiryGST" name="newInquiryGST" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
            </div>

            <div>
              <label class="block text-slate-400 mb-1">Address</label>
              <textarea [(ngModel)]="newInquiryAddress" name="newInquiryAddress" rows="3" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none"></textarea>
            </div>

            <div>
              <label class="block text-slate-400 mb-1">Inquiry Source</label>
              <select [(ngModel)]="newInquirySource" name="newInquirySource" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
                <option value="Manual">Manual Entry</option>
                <option value="Email">Email</option>
                <option value="WhatsApp">WhatsApp</option>
              </select>
            </div>

            <div>
              <label class="block text-slate-400 mb-1">Notes / Specifications</label>
              <textarea [(ngModel)]="newInquiryNotes" name="newInquiryNotes" rows="4" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none" placeholder="Enter special requirements..."></textarea>
            </div>

            <div class="flex justify-end gap-3 pt-3">
              <button type="button" (click)="showCreateInquiryModal.set(false)" class="px-4 py-2 border border-slate-800 rounded-lg hover:bg-slate-900 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Record</button>
            </div>
          </form>
        </div>
      </div>

    </div>
  `
})
export class InquiriesComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);
  private readonly destroy$ = new Subject<void>();
  private readonly search$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();

  inquiries = signal<InquiryItem[]>([]);
  calculations = signal<any | null>(null);
  loading = signal(false);
  total = signal(0);
  page = signal(1);
  limit = signal(10);
  totalPages = signal(1);

  searchQuery = '';
  statusFilter = '';

  // Inquiry form variables
  showCreateInquiryModal = signal<boolean>(false);
  newInquiryCompany = '';
  newInquiryCustomerName = '';
  newInquiryMobile = '';
  newInquiryEmail = '';
  newInquiryGST = '';
  newInquiryAddress = '';
  newInquirySource = 'Manual';
  newInquiryNotes = '';

  // Drawing Upload parameters
  activeUploadInquiryId: number | null = null;

  // Estimator Form variables
  activeEstimatorInquiryId = signal<number | null>(null);
  activeEstimatorDrawingId = signal<number | null>(null);
  estWeight = 25.5;
  estMaterialRate = 85;
  estCutLength = 12.4;
  estCuttingRate = 45;
  estBends = 4;
  estBendingRate = 15;
  estHours = 1.5;
  estMargin = 20;

  ngOnInit() {
    const fetchInquiries = () => {
      this.loading.set(true);
      return this.api.get<InquiryListResponse>('inquiries', this.buildQueryParams());
    };

    this.search$
      .pipe(
        debounceTime(300),
        switchMap(fetchInquiries),
        takeUntil(this.destroy$)
      )
      .subscribe(this.handleInquiryResponse());

    this.reload$
      .pipe(
        switchMap(fetchInquiries),
        takeUntil(this.destroy$)
      )
      .subscribe(this.handleInquiryResponse());

    this.loadInquiries();
  }

  private handleInquiryResponse() {
    return {
      next: (res: InquiryListResponse) => {
        this.inquiries.set(res.inquiries ?? []);
        this.total.set(res.total ?? 0);
        this.page.set(res.page ?? 1);
        this.limit.set(res.limit ?? 10);
        this.totalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 10))));
        this.loading.set(false);
      },
      error: (err: unknown) => {
        console.error(err);
        this.loading.set(false);
        this.notification.error('Failed to load inquiries.');
      },
    };
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  trackInquiry(_index: number, inquiry: InquiryItem): number {
    return inquiry.id;
  }

  trackDrawing(_index: number, drawing: InquiryDrawing): number {
    return drawing.id;
  }

  buildQueryParams() {
    const params: Record<string, string | number> = {
      page: this.page(),
      limit: this.limit(),
      sortBy: 'created_at',
      sortOrder: 'DESC',
    };
    if (this.searchQuery.trim()) {
      params['search'] = this.searchQuery.trim();
    }
    if (this.statusFilter) {
      params['status'] = this.statusFilter;
    }
    return params;
  }

  loadInquiries(debounced = false) {
    if (debounced) {
      this.search$.next();
      return;
    }
    this.reload$.next();
  }

  onSearchChange(_value: string) {
    this.page.set(1);
    this.loadInquiries(true);
  }

  onFilterChange() {
    this.page.set(1);
    this.loadInquiries();
  }

  goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.loadInquiries();
  }

  onCreateInquiry() {
    const companyName = this.newInquiryCompany.trim();
    const customerName = this.newInquiryCustomerName.trim();
    const mobile = this.newInquiryMobile.trim();
    if (!companyName || !customerName || !mobile) {
      this.notification.error('Please fill in customer company, name, and mobile.');
      return;
    }

    const customerPayload = {
      name: customerName,
      company_name: companyName,
      mobile,
      email: this.newInquiryEmail,
      gst_number: this.newInquiryGST,
      address: this.newInquiryAddress,
      outstanding_amount: 0.00
    };

    this.api.post<any>('customers', customerPayload).pipe(
      switchMap(customerResponse => {
        const customerId = customerResponse?.id ?? customerResponse?.customer?.id;
        if (customerId) {
          return this.api.post<any>('inquiries', {
            customer_id: customerId,
            source: this.newInquirySource,
            notes: this.newInquiryNotes
          });
        }

        return this.api.get<any>('customers', { search: mobile }).pipe(
          switchMap(customersResponse => {
            const createdCustomer = customersResponse?.customers?.find((c: any) => c.mobile === mobile || c.name === customerName || c.company_name === companyName);
            if (!createdCustomer?.id) {
              throw new Error('Customer created without an id.');
            }

            return this.api.post<any>('inquiries', {
              customer_id: createdCustomer.id,
              source: this.newInquirySource,
              notes: this.newInquiryNotes
            });
          })
        );
      })
    ).subscribe({
      next: () => {
        this.notification.success('Customer created and inquiry registered successfully!');
        this.showCreateInquiryModal.set(false);
        this.loadInquiries();
        this.resetInquiryForm();
      },
      error: err => this.notification.error(err?.error?.message || 'Failed to create customer or register inquiry.')
    });
  }

  resetInquiryForm() {
    this.newInquiryCompany = '';
    this.newInquiryCustomerName = '';
    this.newInquiryMobile = '';
    this.newInquiryEmail = '';
    this.newInquiryGST = '';
    this.newInquiryAddress = '';
    this.newInquirySource = 'Manual';
    this.newInquiryNotes = '';
  }

  triggerUpload(inquiryId: number) {
    this.activeUploadInquiryId = inquiryId;
    const input = document.getElementById('drawingFileInput') as HTMLInputElement;
    if (input) {
      input.click();
    }
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (!file || !this.activeUploadInquiryId) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('inquiry_id', String(this.activeUploadInquiryId));
    formData.append('filename', file.name);
    formData.append('file_type', file.name.split('.').pop()?.toUpperCase() || 'DXF');
    formData.append('version', '1');

    this.api.uploadFile<any>('inquiries/drawings/upload', formData).subscribe({
      next: () => {
        this.notification.success('Drawing file uploaded successfully!');
        this.loadInquiries();
        this.activeUploadInquiryId = null;
      },
      error: () => this.notification.error('Drawing upload failed.')
    });
  }

  approveDrawing(drawingId: number) {
    this.api.post<any>(`inquiries/drawings/${drawingId}/approve`, {}).subscribe({
      next: () => {
        this.notification.success('Drawing approved for manufacture!');
        this.loadInquiries();
      },
      error: () => this.notification.error('Failed to approve drawing.')
    });
  }

  openEstimator(inquiryId: number, drawingId: number) {
    this.activeEstimatorInquiryId.set(inquiryId);
    this.activeEstimatorDrawingId.set(drawingId);
    this.calculations.set(null);
  }

  calculateCost() {
    if (!this.activeEstimatorInquiryId() || !this.activeEstimatorDrawingId()) return;

    const payload = {
      inquiry_id: this.activeEstimatorInquiryId(),
      drawing_id: this.activeEstimatorDrawingId(),
      weight_kg: this.estWeight,
      material_rate_per_kg: this.estMaterialRate,
      cut_length_m: this.estCutLength,
      cutting_rate_per_m: this.estCuttingRate,
      bend_count: this.estBends,
      bending_rate_per_stroke: this.estBendingRate,
      machine_hours: this.estHours,
      profit_margin_pct: this.estMargin
    };

    this.api.post<any>('inquiries/estimations/calculate', payload).subscribe({
      next: res => {
        this.notification.success('Cost estimation calculated!');
        this.calculations.set(res.calculations);
        this.loadInquiries(); // Reload inquiry status
      },
      error: () => this.notification.error('Failed to run estimations.')
    });
  }
}
