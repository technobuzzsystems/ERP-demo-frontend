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
    <div class="space-y-4 max-w-[1600px] mx-auto">
      
      <!-- Top Title & Stats Row -->
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-2">
        <div>
          <h2 class="text-xl font-bold text-gray-900">Inquiry & Drawing Management</h2>
          <p class="text-xs text-gray-500 mt-1">Manage customer inquiries, drawings, revisions and cost estimations.</p>
        </div>
        <button (click)="showCreateInquiryModal.set(true)" 
                class="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-bold text-[11px] text-white shadow-sm transition-all self-start">
          + New Inquiry
        </button>
      </div>

      <!-- Stat Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div class="p-3 bg-white border border-gray-200 rounded-lg flex flex-col">
          <span class="text-[10px] font-bold text-gray-500 uppercase tracking-wide">TOTAL</span>
          <span class="text-lg font-bold text-gray-900 leading-tight">{{ total() | number:'2.0-0' }}</span>
        </div>
        <div class="p-3 bg-white border border-gray-200 rounded-lg flex flex-col">
          <span class="text-[10px] font-bold text-gray-500 uppercase tracking-wide">RECEIVED</span>
          <span class="text-lg font-bold text-blue-600 leading-tight">{{ receivedCount | number:'2.0-0' }}</span>
        </div>
        <div class="p-3 bg-white border border-gray-200 rounded-lg flex flex-col">
          <span class="text-[10px] font-bold text-gray-500 uppercase tracking-wide">APPROVED</span>
          <span class="text-lg font-bold text-emerald-600 leading-tight">{{ approvedCount | number:'2.0-0' }}</span>
        </div>
        <div class="p-3 bg-white border border-gray-200 rounded-lg flex flex-col">
          <span class="text-[10px] font-bold text-gray-500 uppercase tracking-wide">DRAWINGS</span>
          <span class="text-lg font-bold text-gray-900 leading-tight">{{ drawingsCount | number:'2.0-0' }}</span>
        </div>
      </div>

      <!-- Search & Filter Toolbar -->
      <div class="flex flex-col sm:flex-row gap-2 h-auto sm:h-[40px]">
        <div class="relative flex-1 h-[40px]">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
          <input type="text"
                 [(ngModel)]="searchQuery"
                 (ngModelChange)="onSearchChange($event)"
                 placeholder="Search company, customer, inquiry no..."
                 class="w-full h-full pl-9 pr-3 rounded-lg bg-white border border-gray-200 text-xs outline-none focus:border-emerald-500 transition-colors" />
        </div>
        <select [(ngModel)]="statusFilter"
                (ngModelChange)="onFilterChange()"
                class="w-full sm:w-40 h-[40px] px-3 rounded-lg bg-white border border-gray-200 text-xs outline-none focus:border-emerald-500 transition-colors">
          <option value="">All Statuses</option>
          <option value="Received">Received</option>
          <option value="Estimated">Estimated</option>
          <option value="Quoted">Quoted</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
      </div>

      <!-- Main Layout -->
      <div class="flex flex-col xl:flex-row gap-5 items-start">
        
        <!-- Left: Inquiries List (Takes 70-75% on large screens) -->
        <div class="flex-1 w-full space-y-3">
          <div *ngFor="let inq of inquiries(); trackBy: trackInquiry" class="p-4 rounded-xl bg-white border border-gray-200 shadow-sm flex flex-col text-xs">
            
            <!-- Inquiry Header Row -->
            <div class="flex justify-between items-start">
              <div>
                <div class="flex items-center gap-3 mb-1">
                  <span class="font-bold text-emerald-600 text-sm">{{ inq.inquiry_code }}</span>
                  <span class="px-2 py-0.5 text-[9px] font-bold uppercase rounded bg-gray-50 border border-gray-200 text-gray-700"
                        [ngClass]="{
                          'bg-emerald-50 text-emerald-600 border-emerald-100': inq.status === 'Approved',
                          'bg-amber-50 text-amber-600 border-amber-100': inq.status === 'Estimated' || inq.status === 'Quoted',
                          'bg-blue-50 text-blue-600 border-blue-100': inq.status === 'Received',
                          'bg-rose-50 text-rose-600 border-rose-100': inq.status === 'Rejected'
                        }">
                    {{ inq.status }}
                  </span>
                </div>
                <div class="font-semibold text-gray-900 text-sm mt-1">{{ inq.customer?.company_name || 'Walk-In Customer' }}</div>
                <div class="text-gray-500 text-[11px] mt-0.5">{{ inq.source }} • {{ inq.created_at | date:'dd MMM yyyy, h:mm a' }}</div>
              </div>
            </div>

            <!-- Notes Section -->
            <div class="mt-3">
              <p *ngIf="inq.notes" class="text-gray-700 font-medium bg-amber-50/50 p-2 rounded border border-amber-100/50">📝 {{ inq.notes }}</p>
            </div>

            <!-- Drawings Section -->
            <div class="mt-4 pt-3 border-t border-gray-100">
              <div class="flex justify-between items-center mb-2">
                <span class="font-bold text-gray-500 text-[10px] uppercase tracking-wider">Drawings & Versions ({{ inq.drawings?.length || 0 }})</span>
              </div>
              
              <div class="space-y-1.5">
                <!-- Drawing Rows -->
                <div *ngFor="let draw of inq.drawings; trackBy: trackDrawing" 
                     class="p-2 bg-gray-50 rounded-lg border flex items-center justify-between transition-colors"
                     [class.border-emerald-500]="activeEstimatorDrawingId() === draw.id"
                     [class.bg-emerald-50]="activeEstimatorDrawingId() === draw.id"
                     [class.border-gray-200]="activeEstimatorDrawingId() !== draw.id">
                  
                  <div class="flex items-center gap-2">
                    <span class="text-sm">
                      <ng-container [ngSwitch]="draw.file_type.toUpperCase()">
                        <span *ngSwitchCase="'DXF'">📐</span>
                        <span *ngSwitchCase="'DWG'">✏️</span>
                        <span *ngSwitchCase="'PDF'">📄</span>
                        <span *ngSwitchDefault>📁</span>
                      </ng-container>
                    </span>
                    <div>
                      <div class="font-bold text-gray-900 text-[11px] flex items-center gap-2">
                        {{ draw.drawing_code }} — {{ draw.filename }}
                      </div>
                      <div class="text-[10px] text-gray-500 mt-0.5">
                        {{ draw.file_type | uppercase }} • Version v{{ draw.version }}
                      </div>
                    </div>
                  </div>
                  
                  <div class="flex items-center gap-2">
                    <span *ngIf="draw.is_approved" class="text-emerald-600 font-bold text-[10px] flex items-center gap-1">
                      ✓ Approved
                    </span>
                    <button *ngIf="!draw.is_approved" 
                            (click)="approveDrawing(draw.id)" 
                            class="px-2 py-1 rounded bg-white border border-gray-200 hover:border-emerald-500 hover:text-emerald-600 font-semibold text-[10px] transition-all">
                      Approve
                    </button>
                    <button (click)="openEstimator(inq.id, draw.id)" 
                            class="px-2 py-1 rounded bg-white border font-bold text-[10px] transition-all"
                            [ngClass]="activeEstimatorDrawingId() === draw.id ? 'border-emerald-500 text-emerald-600 shadow-sm' : 'border-gray-200 text-gray-700 hover:bg-gray-100'">
                      Estimate Cost
                    </button>
                  </div>
                </div>

                <!-- Empty State -->
                <div *ngIf="!inq.drawings?.length" class="text-[11px] text-gray-400 py-2 flex items-center justify-between">
                  <span>No drawings uploaded yet.</span>
                  <button (click)="triggerUpload(inq.id)" class="font-semibold text-emerald-600 hover:text-emerald-500">+ Upload Drawing</button>
                </div>
                
                <!-- Compact Add version button if drawings exist -->
                <div *ngIf="inq.drawings?.length" class="pt-1">
                  <button (click)="triggerUpload(inq.id)" class="text-[10px] font-bold text-gray-500 hover:text-emerald-600 transition-colors">
                    + Upload New Version / Drawing
                  </button>
                </div>
              </div>
            </div>
          </div>
          
          <div *ngIf="!loading() && !inquiries().length" class="text-gray-400 text-center py-10 text-xs">No inquiries found.</div>
          <div *ngIf="loading()" class="text-gray-400 text-center py-10 text-xs">Loading inquiries...</div>

          <!-- Pagination -->
          <div *ngIf="total() > 0" class="flex items-center justify-between py-2 text-[11px] text-gray-500 border-t border-gray-200 mt-4">
            <span>Showing {{ inquiries().length }} of {{ total() }} inquiries</span>
            <div class="flex items-center gap-2">
              <button [disabled]="page() <= 1 || loading()" (click)="goToPage(page() - 1)" class="hover:text-gray-900 disabled:opacity-50 font-medium">Previous</button>
              <span>Page {{ page() }} / {{ totalPages() }}</span>
              <button [disabled]="page() >= totalPages() || loading()" (click)="goToPage(page() + 1)" class="hover:text-gray-900 disabled:opacity-50 font-medium">Next</button>
            </div>
          </div>
        </div>

        <!-- Right: Contextual Cost Estimator Panel (Sticky on large screens) -->
        <div class="w-full xl:w-[350px] shrink-0 sticky top-24">
          <div class="rounded-xl bg-white border border-gray-200 shadow-sm text-xs overflow-hidden flex flex-col">
            
            <div class="px-4 py-3 bg-gray-50/80 border-b border-gray-200">
              <h3 class="font-bold text-gray-900 uppercase tracking-wide text-[10px]">Cost Estimator</h3>
            </div>

            <!-- Empty State -->
            <div *ngIf="!activeEstimatorInquiryId()" class="p-6 text-center">
              <div class="w-12 h-12 bg-gray-50 border border-gray-200 rounded-full flex items-center justify-center mx-auto mb-3 text-gray-400 text-xl">🧮</div>
              <p class="text-gray-500 leading-relaxed text-[11px]">Select a drawing and click<br>"Estimate Cost" to calculate<br>production costs.</p>
            </div>

            <!-- Form State -->
            <div *ngIf="activeEstimatorInquiryId()" class="p-4 flex-1 overflow-y-auto custom-scrollbar">
              <div class="mb-4 pb-3 border-b border-dashed border-gray-200">
                <div class="font-bold text-emerald-600">{{ activeEstimatorDrawing()?.drawing_code }}</div>
                <div class="text-gray-500 text-[10px] mt-0.5 truncate">{{ activeEstimatorDrawing()?.filename }}</div>
              </div>
              
              <form (ngSubmit)="calculateCost()" class="space-y-3">
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold">Plate Wt (kg)</label>
                    <input type="number" step="0.1" [(ngModel)]="estWeight" name="estWeight" required class="w-full p-2 rounded bg-white border border-gray-200 outline-none focus:border-emerald-500">
                  </div>
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold">Mat Rate (₹/kg)</label>
                    <input type="number" [(ngModel)]="estMaterialRate" name="estMaterialRate" required class="w-full p-2 rounded bg-white border border-gray-200 outline-none focus:border-emerald-500">
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold">Cut Len (m)</label>
                    <input type="number" step="0.01" [(ngModel)]="estCutLength" name="estCutLength" required class="w-full p-2 rounded bg-white border border-gray-200 outline-none focus:border-emerald-500">
                  </div>
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold">Cut Rate (₹/m)</label>
                    <input type="number" [(ngModel)]="estCuttingRate" name="estCuttingRate" required class="w-full p-2 rounded bg-white border border-gray-200 outline-none focus:border-emerald-500">
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold">Bend Strokes</label>
                    <input type="number" [(ngModel)]="estBends" name="estBends" required class="w-full p-2 rounded bg-white border border-gray-200 outline-none focus:border-emerald-500">
                  </div>
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold">Bend Rate (₹)</label>
                    <input type="number" [(ngModel)]="estBendingRate" name="estBendingRate" required class="w-full p-2 rounded bg-white border border-gray-200 outline-none focus:border-emerald-500">
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold">Labour (Hrs)</label>
                    <input type="number" step="0.1" [(ngModel)]="estHours" name="estHours" required class="w-full p-2 rounded bg-white border border-gray-200 outline-none focus:border-emerald-500">
                  </div>
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold">Margin (%)</label>
                    <input type="number" [(ngModel)]="estMargin" name="estMargin" required class="w-full p-2 rounded bg-white border border-gray-200 outline-none focus:border-emerald-500">
                  </div>
                </div>

                <button type="submit" class="w-full py-2.5 mt-2 bg-gray-900 hover:bg-gray-800 font-bold rounded-lg text-white transition-all text-[11px]">
                  Calculate Sheet Cost
                </button>
              </form>

              <!-- Estimation Results sheet -->
              <div *ngIf="calculations()" class="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-100/50 space-y-1.5 text-[11px]">
                <div class="flex justify-between text-gray-600"><span>Material:</span><span class="font-bold text-gray-900">₹{{ calculations()?.material_cost }}</span></div>
                <div class="flex justify-between text-gray-600"><span>Cutting:</span><span class="font-bold text-gray-900">₹{{ calculations()?.cutting_cost }}</span></div>
                <div class="flex justify-between text-gray-600"><span>Bending:</span><span class="font-bold text-gray-900">₹{{ calculations()?.bending_cost }}</span></div>
                <div class="flex justify-between text-gray-600"><span>Machining:</span><span class="font-bold text-gray-900">₹{{ calculations()?.machine_cost }}</span></div>
                <div class="flex justify-between text-gray-600"><span>Overhead:</span><span class="font-bold text-gray-900">₹{{ calculations()?.overhead_cost }}</span></div>
                <div class="border-t border-emerald-200/50 my-1 pt-1 flex justify-between font-bold text-gray-900">
                  <span>Total Cost:</span><span>₹{{ calculations()?.total_estimated_cost?.toFixed(2) }}</span>
                </div>
                <div class="flex justify-between font-black text-emerald-700 pt-1 border-t border-dashed border-emerald-200/50 text-xs">
                  <span>Quoted Price:</span><span>₹{{ calculations()?.quoted_price?.toFixed(2) }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      <!-- Hidden file input for drawings upload -->
      <input type="file" id="drawingFileInput" (change)="onFileSelected($event)" class="hidden" accept=".dxf,.dwg,.pdf,.png,.jpg,.jpeg">

      <!-- Create Inquiry Modal -->
      <div *ngIf="showCreateInquiryModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-lg p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl border border-gray-200 bg-white max-h-[90vh] overflow-y-auto space-y-4">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">Record New Inquiry</h3>
          
          <form (ngSubmit)="onCreateInquiry()" class="space-y-4 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">Company Name</label>
                <input type="text" [(ngModel)]="newInquiryCompany" name="newInquiryCompany" required class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900">
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Contact Person</label>
                <input type="text" [(ngModel)]="newInquiryCustomerName" name="newInquiryCustomerName" required class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900">
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">Mobile</label>
                <input type="text" [(ngModel)]="newInquiryMobile" name="newInquiryMobile" required class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900">
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Email</label>
                <input type="email" [(ngModel)]="newInquiryEmail" name="newInquiryEmail" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900">
              </div>
            </div>

            <div>
              <label class="block text-gray-500 mb-1">GST Number</label>
              <input type="text" [(ngModel)]="newInquiryGST" name="newInquiryGST" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900">
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Address</label>
              <textarea [(ngModel)]="newInquiryAddress" name="newInquiryAddress" rows="3" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none"></textarea>
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Inquiry Source</label>
              <select [(ngModel)]="newInquirySource" name="newInquirySource" required class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900">
                <option value="Manual">Manual Entry</option>
                <option value="Email">Email</option>
                <option value="WhatsApp">WhatsApp</option>
              </select>
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Notes / Specifications</label>
              <textarea [(ngModel)]="newInquiryNotes" name="newInquiryNotes" rows="4" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none" placeholder="Enter special requirements..."></textarea>
            </div>

            <div class="flex justify-end gap-3 pt-3">
              <button type="button" (click)="showCreateInquiryModal.set(false)" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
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

  get receivedCount() {
    return this.inquiries().filter(i => i.status === 'Received').length;
  }
  
  get approvedCount() {
    return this.inquiries().filter(i => i.status === 'Approved').length;
  }
  
  get drawingsCount() {
    return this.inquiries().reduce((acc, inq) => acc + (inq.drawings?.length || 0), 0);
  }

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

  activeEstimatorDrawing() {
    if (!this.activeEstimatorInquiryId() || !this.activeEstimatorDrawingId()) return null;
    const inq = this.inquiries().find(i => i.id === this.activeEstimatorInquiryId());
    return inq?.drawings?.find(d => d.id === this.activeEstimatorDrawingId()) || null;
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
