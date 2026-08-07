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
  customer_id?: number | null;
  company_name?: string | null;
  customer_name?: string | null;
  mobile?: string | null;
  email?: string | null;
  gst_number?: string | null;
  address?: string | null;
  source: string;
  status: string;
  notes?: string;
  created_at: string;
  customer?: {
    id?: number | null;
    customer_code?: string | null;
    company_name?: string;
    name?: string;
    contact_person?: string;
    mobile?: string;
    email?: string;
    gst_number?: string;
    address?: string;
  };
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
      
      <!-- Compact Stats & Filter Row -->
      <div class="flex flex-col xl:flex-row justify-between gap-3 items-start xl:items-center bg-white p-2 rounded-xl border border-gray-200 shadow-sm">
        
        <div class="flex items-center gap-2 w-full xl:w-auto">
          <div class="relative w-full xl:w-64 h-[36px]">
            <span class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">🔍</span>
            <input type="text"
                   [(ngModel)]="searchQuery"
                   (ngModelChange)="onSearchChange($event)"
                   placeholder="Search inquiry no., company, customer..."
                   class="w-full h-full pl-9 pr-3 rounded-lg bg-gray-50 border border-gray-200 text-xs outline-none focus:border-emerald-500 transition-colors" />
          </div>
          <select [(ngModel)]="statusFilter"
                  (ngModelChange)="onFilterChange()"
                  class="h-[36px] px-3 rounded-lg bg-gray-50 border border-gray-200 text-xs outline-none focus:border-emerald-500 transition-colors">
            <option value="">All Statuses</option>
            <option value="Received">Received</option>
            <option value="Estimated">Estimated</option>
            <option value="Quoted">Quoted</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        <div class="flex items-center gap-4 px-2">
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-bold text-gray-500 uppercase">TOTAL</span>
            <span class="text-sm font-bold text-gray-900">{{ total() | number:'2.0-0' }}</span>
          </div>
          <div class="w-px h-4 bg-gray-200"></div>
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-bold text-gray-500 uppercase">RECEIVED</span>
            <span class="text-sm font-bold text-blue-600">{{ receivedCount | number:'2.0-0' }}</span>
          </div>
          <div class="w-px h-4 bg-gray-200"></div>
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-bold text-gray-500 uppercase">APPROVED</span>
            <span class="text-sm font-bold text-emerald-600">{{ approvedCount | number:'2.0-0' }}</span>
          </div>
          <div class="w-px h-4 bg-gray-200"></div>
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-bold text-gray-500 uppercase">DRAWINGS</span>
            <span class="text-sm font-bold text-gray-900">{{ drawingsCount | number:'2.0-0' }}</span>
          </div>
          
          <div class="w-px h-4 bg-gray-200"></div>
          <button (click)="showCreateInquiryModal.set(true)" 
                  class="h-[36px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-bold text-[11px] text-white shadow-sm transition-all flex items-center shrink-0">
            + New Inquiry
          </button>
        </div>

      </div>

      <!-- Main Layout -->
      <div class="flex flex-col xl:flex-row gap-5 items-start mt-2">
        
        <!-- Left: Inquiries List (Takes ~72-75% on large screens) -->
        <div class="flex-1 w-full space-y-3">
          <div *ngFor="let inq of inquiries(); trackBy: trackInquiry" class="p-4 rounded-xl bg-white border border-gray-200 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)] flex flex-col text-xs transition-shadow hover:shadow-md">
            
            <!-- Inquiry Header Row -->
            <div class="flex justify-between items-start">
              <div>
                <div class="flex items-center gap-3 mb-1.5">
                  <span class="font-bold text-gray-900 text-sm cursor-pointer hover:text-emerald-600 transition-colors">{{ inq.inquiry_code }}</span>
                  <span class="px-2 py-0.5 text-[9px] font-bold uppercase rounded bg-gray-50 border border-gray-200 text-gray-700"
                        [ngClass]="{
                          'bg-emerald-50 text-emerald-600 border-emerald-100': inq.status === 'Approved',
                          'bg-amber-50 text-amber-600 border-amber-100': inq.status === 'Estimated' || inq.status === 'Quoted',
                          'bg-blue-50 text-blue-600 border-blue-100': inq.status === 'Received',
                          'bg-rose-50 text-rose-600 border-rose-100': inq.status === 'Rejected'
                        }">
                    {{ inq.status }}
                  </span>
                  
                  <!-- Workflow Indicators -->
                  <div class="hidden sm:flex items-center gap-1.5 ml-4 text-[9px] font-bold uppercase tracking-wider text-gray-400">
                    <span class="text-emerald-500">Inquiry ✓</span>
                    <span>→</span>
                    <span [class.text-emerald-500]="inq.drawings?.length">Drawing {{ inq.drawings?.length ? '✓' : '●' }}</span>
                    <span>→</span>
                    <span [class.text-emerald-500]="inq.status === 'Approved'">Approval {{ inq.status === 'Approved' ? '✓' : (inq.drawings?.length ? '●' : '') }}</span>
                  </div>
                </div>
                
                <div class="flex items-center gap-2">
                  <div class="font-semibold text-gray-800 text-[13px]">{{ inq.customer?.company_name || inq.company_name || inq.customer?.name || inq.customer_name || 'Walk-In Customer' }}</div>
                  <span *ngIf="inq.customer?.customer_code" class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {{ inq.customer?.customer_code }}
                  </span>
                  <span *ngIf="!inq.customer?.customer_code && !inq.customer_id" class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                    Prospect Lead
                  </span>
                </div>
                <div class="text-gray-500 text-[10px] mt-1 flex items-center gap-2">
                  <span>{{ inq.source }} • {{ inq.created_at | date:'dd MMM yyyy, h:mm a' }}</span>
                  <span *ngIf="inq.customer?.mobile || inq.mobile">• 📞 {{ inq.customer?.mobile || inq.mobile }}</span>
                </div>
              </div>
              
              <!-- Needs Action / Primary Contextual Action -->
              <div class="flex flex-col items-end gap-2">
                <div *ngIf="!inq.drawings?.length" class="flex items-center gap-1.5 text-rose-500 font-bold text-[9px] uppercase tracking-wider">
                  <span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                  Drawing Required
                </div>
                <div *ngIf="inq.drawings?.length && inq.status !== 'Approved'" class="flex items-center gap-1.5 text-amber-500 font-bold text-[9px] uppercase tracking-wider">
                  <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  Approval Pending
                </div>
                <div *ngIf="inq.status === 'Approved'" class="flex items-center gap-1.5 text-emerald-500 font-bold text-[9px] uppercase tracking-wider">
                  <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Approved & Customer Registered
                </div>

                <button *ngIf="inq.status !== 'Approved'"
                        (click)="approveInquiry(inq.id)"
                        class="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] shadow-sm transition-all flex items-center gap-1">
                  <span>✓ Approve Inquiry</span>
                </button>
              </div>
            </div>

            <!-- Notes Section (Only if not empty/none) -->
            <div class="mt-3" *ngIf="inq.notes && inq.notes.toLowerCase() !== 'none' && inq.notes.trim() !== ''">
              <span class="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1 block">NOTES</span>
              <p class="text-gray-600 text-[11px] leading-relaxed">{{ inq.notes }}</p>
            </div>

            <!-- Drawings Section -->
            <div class="mt-4 pt-3 border-t border-gray-100 flex gap-4">
              <div class="flex-1">
                <div class="flex justify-between items-center mb-3">
                  <span class="font-bold text-gray-900 text-[10px] uppercase tracking-wider">Drawings & Versions ({{ inq.drawings?.length || 0 }})</span>
                </div>
                
                <div class="space-y-1.5">
                  <!-- Drawing Rows -->
                  <div *ngFor="let draw of inq.drawings; trackBy: trackDrawing" 
                       class="p-2.5 bg-gray-50/50 rounded-lg border flex items-center justify-between transition-all hover:bg-gray-50 hover:border-gray-300"
                       [class.border-emerald-500]="activeEstimatorDrawingId() === draw.id"
                       [class.bg-emerald-50]="activeEstimatorDrawingId() === draw.id"
                       [class.shadow-sm]="activeEstimatorDrawingId() === draw.id"
                       [class.border-gray-200]="activeEstimatorDrawingId() !== draw.id">
                    
                    <div class="flex items-center gap-3">
                      <div class="w-8 h-8 rounded bg-white border border-gray-200 flex items-center justify-center text-[10px] font-bold text-gray-500">
                        {{ draw.file_type | uppercase }}
                      </div>
                      <div>
                        <div class="font-bold text-gray-900 text-[11px] flex items-center gap-2">
                          {{ draw.drawing_code }} <span class="text-gray-300">|</span> {{ draw.filename }}
                        </div>
                        <div class="text-[10px] text-gray-500 mt-0.5 flex items-center gap-2">
                          Version v{{ draw.version }}
                          <span *ngIf="draw.is_approved" class="text-emerald-600 font-bold flex items-center gap-0.5">
                            ✓ Approved
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <div class="flex items-center gap-2">
                      <button *ngIf="!draw.is_approved" 
                              (click)="approveDrawing(draw.id)" 
                              class="px-3 py-1.5 rounded-md bg-white border border-gray-200 hover:border-emerald-500 hover:text-emerald-600 font-semibold text-[10px] transition-all shadow-sm">
                        Review Drawing
                      </button>
                      <button (click)="openEstimator(inq.id, draw.id)" 
                              class="px-3 py-1.5 rounded-md bg-white border font-bold text-[10px] transition-all shadow-sm"
                              [ngClass]="activeEstimatorDrawingId() === draw.id ? 'border-emerald-500 text-emerald-600' : 'border-gray-200 text-gray-700 hover:bg-gray-100'">
                        Estimate Cost
                      </button>
                    </div>
                  </div>

                  <!-- Empty State Action -->
                  <div *ngIf="!inq.drawings?.length" class="text-[11px] py-2 flex items-center justify-between bg-gray-50/50 rounded-lg border border-dashed border-gray-200 px-3">
                    <span class="text-gray-500 italic">No drawings uploaded.</span>
                    <button (click)="triggerUpload(inq.id)" class="px-3 py-1.5 rounded-md bg-emerald-50 border border-emerald-100 text-emerald-700 font-bold shadow-sm hover:bg-emerald-100 transition-colors">
                      + Upload Drawing
                    </button>
                  </div>
                  
                  <!-- Compact Add version button if drawings exist -->
                  <div *ngIf="inq.drawings?.length" class="pt-1 flex justify-end">
                    <button (click)="triggerUpload(inq.id)" class="text-[10px] font-bold text-gray-500 hover:text-emerald-600 transition-colors flex items-center gap-1">
                      <span>+ Upload New Version / Drawing</span>
                    </button>
                  </div>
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
        <div class="w-full xl:w-[28%] shrink-0 sticky top-24">
          <div class="rounded-xl bg-white border border-gray-200 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] text-xs overflow-hidden flex flex-col">
            
            <div class="px-4 py-3 bg-gray-50/80 border-b border-gray-200 flex items-center gap-2">
              <span class="text-gray-500">🧮</span>
              <h3 class="font-bold text-gray-900 uppercase tracking-wide text-[10px]">Cost Estimator</h3>
            </div>

            <!-- Empty State -->
            <div *ngIf="!activeEstimatorInquiryId()" class="px-6 py-10 text-center flex flex-col items-center">
              <div class="w-10 h-10 rounded-full bg-gray-50 border border-gray-200 flex items-center justify-center mb-3 text-gray-400 text-lg">
                📄
              </div>
              <h4 class="font-bold text-gray-900 text-xs mb-1">No drawing selected</h4>
              <p class="text-gray-500 text-[10px] leading-relaxed max-w-[200px] mx-auto">Select a drawing and click "Estimate Cost" to calculate production cost.</p>
            </div>

            <!-- Form State -->
            <div *ngIf="activeEstimatorInquiryId()" class="p-4 flex-1 overflow-y-auto custom-scrollbar">
              <div class="mb-4 pb-3 border-b border-dashed border-gray-200 bg-emerald-50/50 p-2 rounded-lg border border-emerald-100/50">
                <div class="font-bold text-emerald-700">{{ activeEstimatorDrawing()?.drawing_code }}</div>
                <div class="text-gray-600 text-[10px] mt-0.5 truncate">{{ activeEstimatorDrawing()?.filename }}</div>
              </div>
              
              <form (ngSubmit)="calculateCost()" class="space-y-3">
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold uppercase">Plate Wt (kg)</label>
                    <input type="number" step="0.1" [(ngModel)]="estWeight" name="estWeight" required class="w-full p-2 rounded bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 transition-colors">
                  </div>
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold uppercase">Mat Rate (₹/kg)</label>
                    <input type="number" [(ngModel)]="estMaterialRate" name="estMaterialRate" required class="w-full p-2 rounded bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 transition-colors">
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold uppercase">Cut Len (m)</label>
                    <input type="number" step="0.01" [(ngModel)]="estCutLength" name="estCutLength" required class="w-full p-2 rounded bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 transition-colors">
                  </div>
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold uppercase">Cut Rate (₹/m)</label>
                    <input type="number" [(ngModel)]="estCuttingRate" name="estCuttingRate" required class="w-full p-2 rounded bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 transition-colors">
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold uppercase">Bend Strokes</label>
                    <input type="number" [(ngModel)]="estBends" name="estBends" required class="w-full p-2 rounded bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 transition-colors">
                  </div>
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold uppercase">Bend Rate (₹)</label>
                    <input type="number" [(ngModel)]="estBendingRate" name="estBendingRate" required class="w-full p-2 rounded bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 transition-colors">
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold uppercase">Labour (Hrs)</label>
                    <input type="number" step="0.1" [(ngModel)]="estHours" name="estHours" required class="w-full p-2 rounded bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 transition-colors">
                  </div>
                  <div>
                    <label class="block text-gray-500 mb-1 text-[10px] font-bold uppercase">Margin (%)</label>
                    <input type="number" [(ngModel)]="estMargin" name="estMargin" required class="w-full p-2 rounded bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 transition-colors">
                  </div>
                </div>

                <button type="submit" class="w-full py-2.5 mt-2 bg-gray-900 hover:bg-gray-800 font-bold rounded-lg text-white transition-all text-[11px] shadow-sm">
                  Calculate Sheet Cost
                </button>
              </form>

              <!-- Estimation Results sheet -->
              <div *ngIf="calculations()" class="mt-4 p-3 rounded-lg bg-gray-50 border border-gray-200 space-y-1.5 text-[11px]">
                <div class="flex justify-between text-gray-500"><span>Material:</span><span class="font-bold text-gray-900">₹{{ calculations()?.material_cost }}</span></div>
                <div class="flex justify-between text-gray-500"><span>Cutting:</span><span class="font-bold text-gray-900">₹{{ calculations()?.cutting_cost }}</span></div>
                <div class="flex justify-between text-gray-500"><span>Bending:</span><span class="font-bold text-gray-900">₹{{ calculations()?.bending_cost }}</span></div>
                <div class="flex justify-between text-gray-500"><span>Machining:</span><span class="font-bold text-gray-900">₹{{ calculations()?.machine_cost }}</span></div>
                <div class="flex justify-between text-gray-500"><span>Overhead:</span><span class="font-bold text-gray-900">₹{{ calculations()?.overhead_cost }}</span></div>
                <div class="border-t border-gray-200 my-1 pt-1 flex justify-between font-bold text-gray-900">
                  <span>Total Cost:</span><span>₹{{ calculations()?.total_estimated_cost?.toFixed(2) }}</span>
                </div>
                <div class="flex justify-between font-black text-emerald-600 pt-1 border-t border-dashed border-emerald-200 text-xs">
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
                <label class="block text-gray-500 mb-1">Mobile <span class="text-rose-500">*</span></label>
                <input type="text" [(ngModel)]="newInquiryMobile" name="newInquiryMobile" required pattern="^[6-9][0-9]{9}$" maxlength="10" #inqMobileCtrl="ngModel"
                       (input)="newInquiryMobile = newInquiryMobile.replace(/[^0-9]/g, '').slice(0, 10)"
                       placeholder="10-digit mobile (e.g. 9876543210)"
                       class="w-full p-2.5 rounded-lg bg-white border outline-none text-gray-900 transition-colors"
                       [ngClass]="inqMobileCtrl.invalid && inqMobileCtrl.touched ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500/20' : 'border-gray-200 focus:border-emerald-500'">
                <div *ngIf="inqMobileCtrl.invalid && inqMobileCtrl.touched" class="text-rose-500 mt-1 text-[10px] font-medium">
                  Please enter a valid 10-digit mobile number starting with 6-9
                </div>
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

    if (!/^[6-9]\d{9}$/.test(mobile)) {
      this.notification.error('Please enter a valid 10-digit mobile number starting with 6, 7, 8, or 9.');
      return;
    }

    const inquiryPayload = {
      company_name: companyName,
      customer_name: customerName,
      mobile,
      email: this.newInquiryEmail?.trim() || null,
      gst_number: this.newInquiryGST?.trim() || null,
      address: this.newInquiryAddress?.trim() || null,
      source: this.newInquirySource,
      notes: this.newInquiryNotes?.trim() || null,
    };

    this.api.post<any>('inquiries', inquiryPayload).subscribe({
      next: () => {
        this.notification.success('Inquiry registered successfully!');
        this.showCreateInquiryModal.set(false);
        this.loadInquiries();
        this.resetInquiryForm();
      },
      error: err => this.notification.error(err?.error?.error || err?.error?.message || 'Failed to register inquiry.')
    });
  }

  approveInquiry(inquiryId: number) {
    this.api.post<any>(`inquiries/${inquiryId}/approve`, {}).subscribe({
      next: () => {
        this.notification.success('Inquiry approved & customer added to customers directory!');
        this.loadInquiries();
      },
      error: err => this.notification.error(err?.error?.error || err?.error?.message || 'Failed to approve inquiry.')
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
