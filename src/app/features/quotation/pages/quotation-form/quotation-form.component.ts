import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { QuotationItem, QuotationPayload, QuotationService, ReportCalculation } from '../../quotation.service';

interface CustomerOption {
  id: number;
  company_name: string;
  name: string;
  address?: string;
  gst_number?: string;
  cutting_rate?: number | string | null;
  is_blocked?: boolean;
}

interface UploadedReportRow {
  uid: string;
  file: File | null;
  previewUrl: string | null;
  filename: string;
  status: 'Pending' | 'Processing' | 'Processed' | 'Failed';
  error: string;
  warning: string;
  calculation: ReportCalculation | null;
  baseRateWithoutBending: number;
}

@Component({
  selector: 'app-quotation-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-6 max-w-5xl">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <a routerLink="/quotations" class="text-xs font-semibold text-emerald-700">Back to Quotations</a>
          <div class="flex flex-wrap items-center gap-2 mt-2">
            <h2 class="text-xl font-bold">{{ quotationId ? quotationNumber() : 'New Quotation' }}</h2>
            <span *ngIf="inquiryCode()" class="px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-bold text-blue-800">
              Enquiry: {{ inquiryCode() }}
            </span>
          </div>
          <p class="text-xs text-gray-500">Select the customer, upload one or more production reports, and generate a consolidated quotation from all reports.</p>
        </div>
        <div class="flex gap-2" *ngIf="quotationId">
          <span class="px-3 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700">{{ status() }}</span>
          <a [routerLink]="['/quotations', quotationId, 'print']" [queryParams]="{ autoPrint: '1' }"
             class="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-800">Print</a>
        </div>
      </div>

      <form class="space-y-4" (ngSubmit)="save()">
        <div *ngIf="reportMode()" class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 class="font-bold text-sm">Production Reports</h3>
              <p class="text-[11px] text-gray-500 mt-0.5">
                Upload one or multiple laser production reports. Material, thickness, sheet size, cutting length, and punch are read from each report.
              </p>
            </div>
            <div *ngIf="!locked()" class="flex items-center gap-2">
              <input #reportInput type="file" multiple
                     accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                     (change)="onReportsSelected($event)"
                     class="hidden">
              <button type="button" (click)="reportInput.click()"
                      class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold transition-colors">
                <span class="text-sm leading-none">+</span> Upload Production Reports
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4" *ngIf="!locked()">
            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">
                Thickness (mm) <span class="text-[11px] font-normal text-gray-400">(if missing in report)</span>
              </label>
              <input type="number" min="0" step="0.1" [(ngModel)]="fallbackThicknessMm" name="fallbackThicknessMm"
                     (change)="onFallbackReportFieldsChanged()"
                     class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"
                     placeholder="Auto from report (e.g. 2)">
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">
                Material <span class="text-[11px] font-normal text-gray-400">(if missing in report)</span>
              </label>
              <input type="text" [(ngModel)]="fallbackMaterialName" name="fallbackMaterialName"
                     list="quotationMaterialOptions"
                     (change)="onFallbackReportFieldsChanged()"
                     class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"
                     placeholder="Auto from report (e.g. MS, SS)">
              <datalist id="quotationMaterialOptions">
                <option *ngFor="let mat of materialOptions()" [value]="mat"></option>
              </datalist>
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">Bending cost, if any</label>
              <input type="number" min="0" step="0.01" [(ngModel)]="bendingCost" name="bendingCost"
                     (ngModelChange)="onCostOptionsChanged()"
                     class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"
                     placeholder="0">
            </div>
            <div *ngIf="inquiryId && !customerId">
              <label class="block text-xs font-semibold text-gray-600 mb-1">Cutting rate *</label>
              <input type="number" min="0" step="0.0001" [(ngModel)]="inquiryCuttingRate" name="inquiryCuttingRate"
                     class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"
                     placeholder="e.g. 0.015">
            </div>
            <div class="flex items-end pb-2">
              <label class="inline-flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" [(ngModel)]="customerProvidesMaterial" name="customerProvidesMaterial"
                       (ngModelChange)="onCustomerMaterialChanged()"
                       class="accent-emerald-600">
                Customer is providing the material
              </label>
            </div>
          </div>

          <div *ngIf="reportRows().length > 0" class="overflow-x-auto border border-gray-200 rounded-xl">
            <table class="w-full text-xs text-left border-collapse">
              <thead>
                <tr class="bg-slate-50 text-gray-600 border-b border-gray-200">
                  <th class="py-2.5 px-3 w-16 font-bold">Sr. No.</th>
                  <th class="py-2.5 px-3 font-bold">Production Report</th>
                  <th class="py-2.5 px-3 w-36 font-bold">Status</th>
                  <th class="py-2.5 px-3 w-36 text-right font-bold">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100">
                <tr *ngFor="let row of reportRows(); let i = index; trackBy: trackReportRow" class="hover:bg-slate-50/60">
                  <td class="py-2.5 px-3 font-semibold text-gray-700 align-top">{{ i + 1 }}</td>
                  <td class="py-2.5 px-3 align-top">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-semibold text-gray-800 break-all">{{ row.filename }}</span>
                      <button *ngIf="row.previewUrl" type="button" (click)="openReportRow(row)"
                              class="text-emerald-700 hover:underline font-semibold text-[11px]">Open</button>
                    </div>
                    <div *ngIf="row.status === 'Processed' && row.calculation as calc" class="text-[11px] text-gray-500 mt-1">
                      <span class="font-medium text-gray-700">{{ calc.particular }}</span>
                      <span class="mx-1">•</span>
                      <span>Weight: {{ calc.material_weight_kg | number:'1.3-3' }} Kg</span>
                      <span class="mx-1">•</span>
                      <span>Material: ₹{{ calc.material_cost | number:'1.2-2' }}</span>
                      <span class="mx-1">•</span>
                      <span>Cutting: ₹{{ calc.cutting_cost | number:'1.2-2' }}</span>
                      <span class="mx-1">•</span>
                      <span>Punch: ₹{{ calc.punch_cost | number:'1.2-2' }}</span>
                      <span *ngIf="calc.bending_cost" class="mx-1">• Bending: ₹{{ calc.bending_cost | number:'1.2-2' }}</span>
                      <span class="mx-1">•</span>
                      <span class="font-bold text-emerald-800">Amount: ₹{{ calc.total_job_cost | number:'1.2-2' }}</span>
                    </div>
                    <div *ngIf="row.status === 'Failed' && row.error" class="text-[11px] font-semibold text-rose-600 mt-1">
                      {{ row.error }}
                    </div>
                    <div *ngIf="row.warning" class="text-[11px] text-amber-700 mt-0.5">
                      {{ row.warning }}
                    </div>
                  </td>
                  <td class="py-2.5 px-3 align-top">
                    <span *ngIf="row.status === 'Processed'"
                          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px]">
                      Processed
                    </span>
                    <span *ngIf="row.status === 'Processing'"
                          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-bold text-[11px]">
                      <span class="inline-block w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></span>
                      Processing
                    </span>
                    <span *ngIf="row.status === 'Pending'"
                          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[11px]">
                      {{ (!customerId && !inquiryId) ? 'Select Customer first' : 'Ready to calculate' }}
                    </span>
                    <span *ngIf="row.status === 'Failed'"
                          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px]">
                      Failed
                    </span>
                  </td>
                  <td class="py-2.5 px-3 text-right align-top whitespace-nowrap space-x-2">
                    <ng-container *ngIf="row.status === 'Processing'; else rowActions">
                      <span class="text-gray-400">—</span>
                    </ng-container>
                    <ng-template #rowActions>
                      <button *ngIf="row.status === 'Failed' && row.file && !locked()" type="button"
                              (click)="retryReportRow(row)"
                              class="text-blue-700 hover:underline font-bold text-xs">
                        Retry
                      </button>
                      <button *ngIf="!locked()" type="button"
                              (click)="removeReportRow(row.uid)"
                              class="text-rose-600 hover:underline font-bold text-xs">
                        Remove
                      </button>
                    </ng-template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div *ngIf="reportRows().length === 0 && !locked()"
               class="rounded-xl border border-dashed border-gray-200 bg-slate-50/50 px-4 py-6 text-center text-xs text-gray-500">
            No production reports selected yet. Click <strong>+ Upload Production Reports</strong> above to select one or more PDF, PNG, or JPG reports.
          </div>

          <div class="flex flex-wrap items-center gap-3" *ngIf="!locked()">
            <button type="button" (click)="calculate()" [disabled]="calculating() || reportRows().length === 0"
                    class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold disabled:opacity-60 inline-flex items-center gap-2">
              <span *ngIf="calculating()" class="inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              {{ calculating() ? 'Reading reports...' : 'Calculate quotation' }}
            </button>
            <span *ngIf="reportRows().length > 0" class="text-xs text-gray-500">
              {{ processedCount() }} of {{ reportRows().length }} report(s) processed
              <span *ngIf="failedCount() > 0" class="text-rose-600 font-bold ml-1">({{ failedCount() }} failed)</span>
            </span>
          </div>

          <div *ngIf="cost() as summary" class="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            <div class="rounded-xl bg-slate-50 p-3">
              <div class="text-gray-500">Weight</div>
              <div class="font-bold">{{ summary.material_weight_kg | number:'1.3-3' }} Kg</div>
            </div>
            <div class="rounded-xl bg-slate-50 p-3">
              <div class="text-gray-500">Material</div>
              <div class="font-bold">₹{{ summary.material_cost | number:'1.2-2' }}</div>
            </div>
            <div class="rounded-xl bg-slate-50 p-3">
              <div class="text-gray-500">Cutting</div>
              <div class="font-bold">₹{{ summary.cutting_cost | number:'1.2-2' }}</div>
            </div>
            <div class="rounded-xl bg-slate-50 p-3">
              <div class="text-gray-500">Punch</div>
              <div class="font-bold">₹{{ summary.punch_cost | number:'1.2-2' }}</div>
            </div>
            <div class="rounded-xl bg-emerald-50 p-3">
              <div class="text-gray-500">Quotation amount</div>
              <div class="font-bold text-emerald-800">₹{{ summary.total_job_cost | number:'1.2-2' }}</div>
            </div>
          </div>
          <p *ngIf="costWarning()" class="text-xs text-amber-700">{{ costWarning() }}</p>
        </div>

        <div class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="relative">
            <label class="block text-xs font-semibold text-gray-600 mb-1">Customer *</label>
            <input type="text" [(ngModel)]="customerQuery" name="customerQuery" (input)="searchCustomers()"
                   [disabled]="locked()" autocomplete="off"
                   class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"
                   placeholder="Search company or name">
            <div *ngIf="customerResults().length" class="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg max-h-56 overflow-auto">
              <button type="button" *ngFor="let customer of customerResults()" (click)="selectCustomer(customer)"
                      class="block w-full text-left px-3 py-2 text-sm hover:bg-emerald-50">
                <span class="font-semibold">{{ customer.company_name || customer.name }}</span>
                <span class="block text-[11px] text-gray-500">{{ customer.name }}</span>
              </button>
            </div>
            <a *ngIf="!quotationId" routerLink="/inquiries" [queryParams]="{ new: '1' }"
               class="mt-2 inline-block text-xs font-semibold text-emerald-700">New enquiry</a>
            <p *ngIf="!quotationId" class="text-[11px] text-gray-500">Opens the Inquiries page to record this party and prepare that quotation.</p>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">Date *</label>
            <input type="date" [(ngModel)]="quotationDate" name="quotationDate" [disabled]="locked()" required
                   class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">Name on quotation *</label>
            <input type="text" [(ngModel)]="customerName" name="customerName" [disabled]="locked()" required
                   class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">Customer GST</label>
            <input type="text" [(ngModel)]="customerGst" name="customerGst" [disabled]="locked()"
                   class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500">
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-gray-600 mb-1">Address</label>
            <textarea [(ngModel)]="customerAddress" name="customerAddress" rows="2" [disabled]="locked()"
                      class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"></textarea>
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-gray-600 mb-1">Payment terms</label>
            <input type="text" [(ngModel)]="paymentTerms" name="paymentTerms" [disabled]="locked()"
                   class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500">
          </div>
        </div>

        <div *ngIf="!reportMode() || items.length > 0 && (quotationId || processedCount() > 0)"
             class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-3">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="font-bold text-sm">Quotation Items ({{ items.length }})</h3>
              <p class="text-[11px] text-gray-500">Review consolidated quotation items before saving.</p>
            </div>
            <button *ngIf="!reportMode()" type="button" (click)="addItem()" [disabled]="locked()"
                    class="text-xs font-bold text-emerald-700">Add item</button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead>
                <tr class="text-gray-500 border-b">
                  <th class="py-2 text-left w-10">SR</th>
                  <th class="py-2 text-left">Particular</th>
                  <th class="py-2 text-right w-24">Qty</th>
                  <th class="py-2 text-left w-20">Unit</th>
                  <th class="py-2 text-right w-28">Rate</th>
                  <th class="py-2 text-right w-28">Amount</th>
                  <th class="w-8"></th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of items; let i = index" class="border-b border-gray-100">
                  <td class="py-2 pr-2 align-top">{{ i + 1 }}</td>
                  <td class="py-2 pr-2 align-top">
                    <textarea [(ngModel)]="item.particular" [name]="'particular' + i" rows="2" [disabled]="locked()" required
                              class="w-full px-2 py-1.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500"></textarea>
                    <div *ngIf="item.report_filename" class="text-[10px] text-emerald-700 font-semibold mt-0.5">
                      Report: {{ item.report_filename }}
                    </div>
                  </td>
                  <td class="py-2 pr-2 align-top">
                    <input type="number" min="0.01" step="0.01" [(ngModel)]="item.quantity" [name]="'qty' + i" [disabled]="locked()"
                           class="w-full px-2 py-1.5 rounded-lg border border-gray-200 text-right outline-none focus:border-emerald-500">
                  </td>
                  <td class="py-2 pr-2 align-top">
                    <input type="text" [(ngModel)]="item.unit" [name]="'unit' + i" [disabled]="locked()"
                           class="w-full px-2 py-1.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500">
                  </td>
                  <td class="py-2 pr-2 align-top">
                    <input type="number" min="0" step="0.01" [(ngModel)]="item.rate" [name]="'rate' + i" [disabled]="locked()"
                           class="w-full px-2 py-1.5 rounded-lg border border-gray-200 text-right outline-none focus:border-emerald-500">
                  </td>
                  <td class="py-2 text-right font-semibold align-top">₹{{ lineAmount(item) | number:'1.2-2' }}</td>
                  <td class="py-2 text-right align-top">
                    <button *ngIf="!reportMode()" type="button" (click)="removeItem(i)" [disabled]="locked() || items.length === 1"
                            class="text-rose-600 font-bold">×</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-3">
            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">Note on the quotation</label>
              <textarea [(ngModel)]="notes" name="notes" rows="2" [disabled]="locked()"
                        class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"
                        placeholder="Optional. Example: you should provide hardware for assembly."></textarea>
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">Terms and conditions</label>
              <textarea [(ngModel)]="terms" name="terms" rows="6" [disabled]="locked()"
                        class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"></textarea>
            </div>
          </div>
          <div class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm text-sm space-y-2">
            <div class="flex justify-between"><span>Total amount</span><span>₹{{ taxable() | number:'1.2-2' }}</span></div>
            <div class="flex justify-between items-center gap-3">
              <span>Extra</span>
              <input type="number" min="0" step="0.01" [(ngModel)]="extraAmount" name="extraAmount" [disabled]="locked()"
                     class="w-32 px-2 py-1.5 rounded-lg border border-gray-200 text-right outline-none focus:border-emerald-500">
            </div>
            <div *ngIf="intraState()" class="flex justify-between"><span>SGST 9%</span><span>₹{{ halfTax() | number:'1.2-2' }}</span></div>
            <div *ngIf="intraState()" class="flex justify-between"><span>CGST 9%</span><span>₹{{ halfTax() | number:'1.2-2' }}</span></div>
            <div *ngIf="!intraState()" class="flex justify-between"><span>IGST 18%</span><span>₹{{ taxAmount() | number:'1.2-2' }}</span></div>
            <div class="flex justify-between"><span>Round off</span><span>₹{{ roundOff() | number:'1.2-2' }}</span></div>
            <div class="flex justify-between font-bold text-base pt-2 border-t"><span>Grand total</span><span>₹{{ grandTotal() | number:'1.0-0' }}</span></div>
            <p class="text-[11px] text-gray-500">A Maharashtra GST number, or a blank GST number, uses SGST and CGST. Any other state uses IGST.</p>
          </div>
        </div>

        <div class="flex flex-wrap gap-2" *ngIf="!locked()">
          <button type="submit" [disabled]="saving() || calculating()"
                  class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white disabled:opacity-60">
            {{ saving() ? 'Saving...' : 'Save Quotation' }}
          </button>
          <button *ngIf="quotationId && status() === 'Draft'" type="button" (click)="mark('Sent')"
                  class="px-4 py-3 rounded-xl border border-gray-200 text-xs font-bold">Mark sent</button>
          <button *ngIf="quotationId && status() !== 'Approved'" type="button" (click)="mark('Approved')"
                  class="px-4 py-3 rounded-xl border border-gray-200 text-xs font-bold">Mark approved</button>
          <button *ngIf="quotationId && (status() === 'Draft' || status() === 'Sent')" type="button" (click)="mark('Rejected')"
                  class="px-4 py-3 rounded-xl border border-gray-200 text-xs font-bold text-rose-700">Reject</button>
        </div>
        <div *ngIf="locked()" class="flex gap-2">
          <button type="button" (click)="mark('Draft')"
                  class="px-4 py-3 rounded-xl border border-gray-200 text-xs font-bold">Reopen as draft</button>
        </div>
      </form>
    </div>
  `,
})
export class QuotationFormComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly quotationsApi = inject(QuotationService);
  private readonly notification = inject(NotificationService);

  quotationId: number | null = null;
  inquiryId: number | null = null;
  inquiryCode = signal('');
  inquiryCuttingRate = '';

  quotationNumber = signal('');
  status = signal('Draft');
  saving = signal(false);
  calculating = signal(false);
  reportMode = signal(true);
  customerResults = signal<CustomerOption[]>([]);
  reportRows = signal<UploadedReportRow[]>([]);
  cost = signal<ReportCalculation | null>(null);
  costWarning = signal('');

  materialOptions = signal<string[]>([]);
  customerId: number | null = null;
  bendingCost = 0;
  customerProvidesMaterial = false;
  fallbackThicknessMm: number | string | null = '';
  fallbackMaterialName = '';
  private needsRecalculateAll = false;

  customerQuery = '';
  customerName = '';
  customerAddress = '';
  customerGst = '';
  quotationDate = '';
  paymentTerms = '';
  notes = '';
  terms = '';
  extraAmount = 0;
  items: QuotationItem[] = [{ particular: '', quantity: 1, unit: 'SET', rate: 0 }];

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    const inqId = Number(this.route.snapshot.queryParamMap.get('inquiry_id'));
    this.quotationDate = this.today();
    if (id) {
      this.quotationId = id;
      this.loadQuotation(id);
      return;
    }
    this.reportMode.set(true);
    this.items = [];
    this.quotationsApi.defaults().subscribe({
      next: (defaults) => {
        this.paymentTerms = defaults.payment_terms;
        this.terms = defaults.terms_and_conditions;
        if (Array.isArray(defaults.materials)) {
          this.materialOptions.set(defaults.materials);
        }
      },
    });
    if (inqId && Number.isInteger(inqId) && inqId > 0) {
      this.inquiryId = inqId;
      this.loadInquiryContext(inqId);
    }
  }

  ngOnDestroy() {
    this.revokeAllPreviews();
  }

  locked() {
    return this.status() === 'Approved' || this.status() === 'Rejected';
  }

  trackReportRow(_index: number, row: UploadedReportRow) {
    return row.uid;
  }

  processedCount() {
    return this.reportRows().filter((r) => r.status === 'Processed').length;
  }

  failedCount() {
    return this.reportRows().filter((r) => r.status === 'Failed').length;
  }

  pendingCount() {
    return this.reportRows().filter((r) => r.status === 'Pending').length;
  }

  onReportsSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const fileList = input.files ? Array.from(input.files) : [];
    if (!fileList.length) return;

    const currentRows = [...this.reportRows()];
    const duplicates: string[] = [];
    let addedCount = 0;

    for (const file of fileList) {
      const isDuplicate = currentRows.some(
        (existing) =>
          existing.filename.toLowerCase() === file.name.toLowerCase() &&
          (existing.file ? existing.file.size === file.size : true)
      );
      if (isDuplicate) {
        duplicates.push(file.name);
        continue;
      }

      const previewUrl = URL.createObjectURL(file);
      currentRows.push({
        uid: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${addedCount}`,
        file,
        previewUrl,
        filename: file.name,
        status: 'Pending',
        error: '',
        warning: '',
        calculation: null,
        baseRateWithoutBending: 0,
      });
      addedCount += 1;
    }

    input.value = '';

    if (duplicates.length > 0) {
      this.notification.warning(
        duplicates.length === 1
          ? `"${duplicates[0]}" is already added.`
          : `Skipped duplicate file(s): ${duplicates.join(', ')}`
      );
    }

    if (addedCount > 0) {
      this.reportRows.set(currentRows);
      if (this.customerId || this.inquiryId) {
        void this.calculate();
      }
    }
  }

  openReportRow(row: UploadedReportRow) {
    if (!row.previewUrl) return;
    window.open(row.previewUrl, '_blank', 'noopener');
  }

  removeReportRow(uid: string) {
    const current = this.reportRows();
    const target = current.find((r) => r.uid === uid);
    if (target?.previewUrl) {
      URL.revokeObjectURL(target.previewUrl);
    }
    const remaining = current.filter((r) => r.uid !== uid);
    this.reportRows.set(remaining);
    this.recomputeConsolidatedFromRows();
  }

  onCostOptionsChanged() {
    // Re-apply bending cost across already processed rows without needing to re-upload
    this.recomputeConsolidatedFromRows();
  }

  onCustomerMaterialChanged() {
    // Material cost depends on whether customer provides material; mark rows with files for recalculation
    const rows = this.reportRows().map((row) =>
      row.file ? { ...row, status: 'Pending' as const, error: '' } : row
    );
    this.reportRows.set(rows);
    this.needsRecalculateAll = true;
    this.recomputeConsolidatedFromRows();
    if ((this.customerId || this.inquiryId) && rows.some((r) => r.file)) {
      void this.calculate();
    }
  }

  onFallbackReportFieldsChanged() {
    const rows = this.reportRows().map((row) =>
      row.file ? { ...row, status: 'Pending' as const, error: '' } : row
    );
    this.reportRows.set(rows);
    this.needsRecalculateAll = true;
    this.recomputeConsolidatedFromRows();
    if ((this.customerId || this.inquiryId) && rows.some((r) => r.file)) {
      void this.calculate();
    }
  }

  async retryReportRow(row: UploadedReportRow) {
    if (!this.customerId && !this.inquiryId) {
      this.notification.error('Select a customer first.');
      return;
    }
    if (!row.file) return;
    this.calculating.set(true);
    await this.processSingleRow(row.uid);
    this.calculating.set(false);
    this.recomputeConsolidatedFromRows();
  }

  async calculate() {
    if (!this.customerId && !this.inquiryId) {
      this.notification.error('Select a customer first.');
      return;
    }
    const rows = this.reportRows();
    if (rows.length === 0) {
      this.notification.error('Upload at least one production report.');
      return;
    }

    // Determine which rows need processing
    const toProcess = rows.filter(
      (r) => r.file && (this.needsRecalculateAll || r.status === 'Pending' || r.status === 'Failed')
    );

    if (toProcess.length === 0) {
      // All rows are already processed; just refresh consolidated totals
      this.recomputeConsolidatedFromRows();
      return;
    }

    this.calculating.set(true);
    this.costWarning.set('');

    await Promise.all(toProcess.map((row) => this.processSingleRow(row.uid)));

    this.needsRecalculateAll = false;
    this.calculating.set(false);
    this.recomputeConsolidatedFromRows();

    const failed = this.failedCount();
    const processed = this.processedCount();
    if (failed > 0 && processed > 0) {
      this.notification.warning(`${processed} report(s) processed, ${failed} report(s) failed. Please review errors below.`);
    } else if (failed > 0 && processed === 0) {
      this.notification.error('Could not calculate quotation from the uploaded report(s). Check the error details.');
    } else if (processed > 0) {
      this.notification.success(
        processed === 1
          ? 'Production report processed successfully.'
          : `All ${processed} production reports processed into a consolidated quotation.`
      );
    }
  }

  private async processSingleRow(uid: string) {
    const current = this.reportRows();
    const idx = current.findIndex((r) => r.uid === uid);
    if (idx < 0) return;
    const target = current[idx];
    if (!target.file) return;

    this.updateRow(uid, { status: 'Processing', error: '', warning: '' });

    try {
      // Request calculation with bendingCost = 0 so we store clean per-report base cost,
      // then apply quotation-level bendingCost once in recomputeConsolidatedFromRows()
      const result = await firstValueFrom(
        this.quotationsApi.calculate(this.customerId, target.file, {
          bendingCost: 0,
          customerProvidesMaterial: this.customerProvidesMaterial,
          inquiryId: this.inquiryId,
          cuttingRate: this.inquiryCuttingRate || null,
          materialName: this.fallbackMaterialName || null,
          thicknessMm: this.fallbackThicknessMm,
        })
      );

      if (result.customer_id && !this.customerId) {
        this.customerId = result.customer_id;
      }
      if (!this.customerName && result.customer_name) {
        this.customerName = result.customer_name;
      }
      if (!this.customerQuery && result.customer_name) {
        this.customerQuery = result.customer_name;
      }
      if (!this.customerAddress && result.customer_address) {
        this.customerAddress = result.customer_address;
      }
      if (!this.customerGst && result.customer_gst_number) {
        this.customerGst = result.customer_gst_number;
      }

      const baseRate = Number(result.total_job_cost) || 0;
      const warningsText = (result.warnings || []).filter(Boolean).join(' ');

      this.updateRow(uid, {
        status: 'Processed',
        error: '',
        warning: warningsText,
        calculation: result,
        baseRateWithoutBending: baseRate,
      });
    } catch (err: any) {
      const message = err?.error?.error || err?.message || 'Could not process this production report.';
      this.updateRow(uid, {
        status: 'Failed',
        error: message,
        calculation: null,
        baseRateWithoutBending: 0,
      });
    }
  }

  private updateRow(uid: string, patch: Partial<UploadedReportRow>) {
    this.reportRows.update((rows) =>
      rows.map((r) => (r.uid === uid ? { ...r, ...patch } : r))
    );
  }

  private recomputeConsolidatedFromRows() {
    const allRows = this.reportRows();
    const processedRows = allRows.filter((r) => r.status === 'Processed' && r.calculation);

    if (processedRows.length === 0) {
      this.cost.set(null);
      this.costWarning.set('');
      if (this.reportMode()) {
        this.items = [];
      }
      return;
    }

    const totalBending = Math.max(0, Math.round((Number(this.bendingCost) || 0) * 100) / 100);
    const updatedRows = allRows.map((row) => {
      if (row.status !== 'Processed' || !row.calculation) return row;
      const isFirstProcessed = processedRows[0]?.uid === row.uid;
      const rowBending = isFirstProcessed ? totalBending : 0;
      const baseCost = Number(row.baseRateWithoutBending) || 0;
      const rowTotal = Math.round((baseCost + rowBending) * 100) / 100;
      const updatedCalc: ReportCalculation = {
        ...row.calculation,
        bending_cost: rowBending,
        rate: rowTotal,
        amount: rowTotal,
        total_job_cost: rowTotal,
      };
      return {
        ...row,
        calculation: updatedCalc,
      };
    });

    this.reportRows.set(updatedRows);

    const finalProcessed = updatedRows.filter((r) => r.status === 'Processed' && r.calculation);
    const weight = Math.round(
      finalProcessed.reduce((s, r) => s + (Number(r.calculation!.material_weight_kg) || 0), 0) * 1000
    ) / 1000;
    const matCost = Math.round(
      finalProcessed.reduce((s, r) => s + (Number(r.calculation!.material_cost) || 0), 0) * 100
    ) / 100;
    const cutCost = Math.round(
      finalProcessed.reduce((s, r) => s + (Number(r.calculation!.cutting_cost) || 0), 0) * 100
    ) / 100;
    const punchCost = Math.round(
      finalProcessed.reduce((s, r) => s + (Number(r.calculation!.punch_cost) || 0), 0) * 100
    ) / 100;
    const bendCost = Math.round(
      finalProcessed.reduce((s, r) => s + (Number(r.calculation!.bending_cost) || 0), 0) * 100
    ) / 100;
    const totalJobCost = Math.round(
      finalProcessed.reduce((s, r) => s + (Number(r.calculation!.total_job_cost) || 0), 0) * 100
    ) / 100;

    const firstCalc = finalProcessed[0].calculation!;
    this.cost.set({
      ...firstCalc,
      report_filename: finalProcessed.map((r) => r.filename).join(', '),
      material_weight_kg: weight,
      material_cost: matCost,
      cutting_cost: cutCost,
      punch_cost: punchCost,
      bending_cost: bendCost,
      rate: totalJobCost,
      amount: totalJobCost,
      total_job_cost: totalJobCost,
    });

    this.items = finalProcessed.map((r, idx) => {
      const c = r.calculation!;
      return {
        sr_no: idx + 1,
        particular: c.particular,
        quantity: Number(c.quantity) || 1,
        unit: c.unit || 'NOS',
        rate: Number(c.rate) || 0,
        amount: Number(c.amount) || 0,
        report_filename: r.filename,
        material_weight_kg: Number(c.material_weight_kg) || 0,
        material_cost: Number(c.material_cost) || 0,
        cutting_cost: Number(c.cutting_cost) || 0,
        punch_cost: Number(c.punch_cost) || 0,
        bending_cost: Number(c.bending_cost) || 0,
      };
    });

    const warnings = finalProcessed
      .map((r) => (r.warning ? `${r.filename}: ${r.warning}` : ''))
      .filter(Boolean);
    this.costWarning.set(warnings.join(' | '));
  }

  private revokeAllPreviews() {
    for (const row of this.reportRows()) {
      if (row.previewUrl) {
        URL.revokeObjectURL(row.previewUrl);
      }
    }
  }

  private loadInquiryContext(inquiryId: number) {
    this.api.get<any>(`inquiries/${inquiryId}`).subscribe({
      next: (inq) => {
        if (!inq) return;
        this.inquiryId = inq.id;
        this.inquiryCode.set(inq.inquiry_code || `#${inq.id}`);
        this.customerId = inq.customer_id || inq.customer?.id || null;
        const name = inq.customer?.company_name || inq.customer?.name || inq.company_name || inq.customer_name || '';
        this.customerName = name;
        this.customerQuery = name;
        this.customerAddress = inq.customer?.address || inq.address || '';
        this.customerGst = inq.customer?.gst_number || inq.gst_number || '';
        const rate = inq.customer?.cutting_rate;
        if (rate != null && rate !== '') {
          this.inquiryCuttingRate = String(rate);
        }
        if (this.reportRows().some((r) => r.file && r.status === 'Pending')) {
          void this.calculate();
        }
      },
      error: () => {
        this.notification.error('Could not load enquiry details.');
      },
    });
  }

  searchCustomers() {
    const term = this.customerQuery.trim();
    if (term.length < 2) {
      this.customerResults.set([]);
      return;
    }
    this.api.get<{ customers: CustomerOption[] }>('customers', { search: term, limit: 8 }).subscribe({
      next: (res) => this.customerResults.set((res.customers || []).filter((customer) => !customer.is_blocked)),
      error: () => this.customerResults.set([]),
    });
  }

  selectCustomer(customer: CustomerOption) {
    const changed = this.customerId !== customer.id;
    this.customerId = customer.id;
    this.customerName = customer.company_name || customer.name;
    this.customerQuery = this.customerName;
    this.customerAddress = customer.address || '';
    this.customerGst = customer.gst_number || '';
    this.customerResults.set([]);
    if (changed && this.reportRows().length > 0) {
      // Mark uploaded files as Pending so they recalculate with the new customer's cutting rate
      this.reportRows.update((rows) =>
        rows.map((r) => (r.file ? { ...r, status: 'Pending', error: '', calculation: null } : r))
      );
      this.needsRecalculateAll = true;
      this.recomputeConsolidatedFromRows();
      void this.calculate();
    }
  }

  addItem() {
    this.items = [...this.items, { particular: '', quantity: 1, unit: 'SET', rate: 0 }];
  }

  removeItem(index: number) {
    this.items = this.items.filter((_, itemIndex) => itemIndex !== index);
  }

  lineAmount(item: QuotationItem) {
    const quantity = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    return Math.round(quantity * rate * 100) / 100;
  }

  taxable() {
    return Math.round(this.items.reduce((sum, item) => sum + this.lineAmount(item), 0) * 100) / 100;
  }

  taxAmount() {
    const base = this.taxable() + (Number(this.extraAmount) || 0);
    return Math.round(base * 18) / 100;
  }

  intraState() {
    const gst = this.customerGst.trim().toUpperCase();
    return gst.length < 2 || gst.slice(0, 2) === '27';
  }

  halfTax() {
    const half = Math.round((this.taxAmount() / 2) * 100) / 100;
    return half;
  }

  grandTotal() {
    const exact = this.taxable() + (Number(this.extraAmount) || 0) + this.taxAmount();
    return Math.round(exact);
  }

  roundOff() {
    const exact = this.taxable() + (Number(this.extraAmount) || 0) + this.taxAmount();
    return Math.round((this.grandTotal() - exact) * 100) / 100;
  }

  save() {
    if (!this.customerId && !this.inquiryId) {
      this.notification.error('Select a customer.');
      return;
    }

    if (this.reportMode()) {
      if (this.reportRows().length === 0) {
        this.notification.error('Upload at least one production report and calculate first.');
        return;
      }
      if (this.failedCount() > 0) {
        this.notification.error('Please retry or remove the failed Production Report(s) before saving the quotation.');
        return;
      }
      if (this.pendingCount() > 0 || !this.cost() || this.items.length === 0) {
        this.notification.error('Click "Calculate quotation" to process all uploaded Production Reports before saving.');
        return;
      }
    }

    if (this.items.length === 0) {
      this.notification.error('Add at least one quotation item.');
      return;
    }

    this.saving.set(true);
    const request = this.quotationId
      ? this.quotationsApi.update(this.quotationId, this.payload())
      : this.quotationsApi.create(this.payload());

    request.subscribe({
      next: (quotation) => {
        this.saving.set(false);
        this.notification.success('Quotation saved.');
        if (!this.quotationId) {
          this.router.navigate(['/quotations', quotation.id, 'edit']);
          return;
        }
        this.applyQuotation(quotation);
      },
      error: (err) => {
        this.saving.set(false);
        this.notification.error(err?.error?.error || 'Failed to save quotation.');
      },
    });
  }

  mark(status: string) {
    if (!this.quotationId) return;
    this.quotationsApi.setStatus(this.quotationId, status).subscribe({
      next: (quotation) => {
        this.status.set(quotation.status);
        this.notification.success(`Quotation marked ${quotation.status}.`);
      },
      error: (err) => this.notification.error(err?.error?.error || 'Failed to update status.'),
    });
  }

  private loadQuotation(id: number) {
    this.quotationsApi.get(id).subscribe({
      next: (quotation) => this.applyQuotation(quotation),
      error: () => this.notification.error('Quotation not found.'),
    });
  }

  private applyQuotation(quotation: {
    quotation_number: string;
    status: string;
    customer_id: number | null;
    inquiry_id?: number | null;
    customer_name: string;
    customer_address: string;
    customer_gst_number: string;
    quotation_date: string;
    payment_terms: string;
    notes: string;
    terms_and_conditions: string;
    extra_amount: number;
    items: QuotationItem[];
    reports?: any[];
    job_card_id?: number | null;
    job_number?: string | null;
    report_filename?: string;
    material_weight_kg?: number | null;
    material_cost?: number | null;
    cutting_cost?: number | null;
    punch_cost?: number | null;
    bending_cost?: number | null;
    total_job_cost?: number | null;
  }) {
    this.quotationNumber.set(quotation.quotation_number);
    this.status.set(quotation.status);
    const hasReports =
      (Array.isArray(quotation.reports) && quotation.reports.length > 0) ||
      quotation.material_cost != null ||
      Boolean(quotation.report_filename);
    this.reportMode.set(hasReports);
    this.customerId = quotation.customer_id;
    this.inquiryId = quotation.inquiry_id || null;
    this.customerName = quotation.customer_name;
    this.customerQuery = quotation.customer_name;
    this.customerAddress = quotation.customer_address || '';
    this.customerGst = quotation.customer_gst_number || '';
    this.quotationDate = quotation.quotation_date;
    this.paymentTerms = quotation.payment_terms || '';
    this.notes = quotation.notes || '';
    this.terms = quotation.terms_and_conditions || '';
    this.extraAmount = Number(quotation.extra_amount) || 0;
    this.bendingCost = Number(quotation.bending_cost) || 0;

    this.items = (quotation.items || []).map((item, idx) => ({
      id: item.id,
      sr_no: item.sr_no || idx + 1,
      particular: item.particular,
      quantity: Number(item.quantity),
      unit: item.unit,
      rate: Number(item.rate),
      amount: Number(item.amount ?? Number(item.quantity) * Number(item.rate)),
      report_filename: item.report_filename || null,
      material_weight_kg: item.material_weight_kg != null ? Number(item.material_weight_kg) : null,
      material_cost: item.material_cost != null ? Number(item.material_cost) : null,
      cutting_cost: item.cutting_cost != null ? Number(item.cutting_cost) : null,
      punch_cost: item.punch_cost != null ? Number(item.punch_cost) : null,
      bending_cost: item.bending_cost != null ? Number(item.bending_cost) : null,
    }));

    if (hasReports) {
      this.revokeAllPreviews();
      const sourceReports =
        Array.isArray(quotation.reports) && quotation.reports.length > 0
          ? quotation.reports
          : this.items.map((item, idx) => ({
              sr_no: idx + 1,
              report_filename: item.report_filename || quotation.report_filename || `Report ${idx + 1}`,
              particular: item.particular,
              quantity: item.quantity,
              unit: item.unit,
              rate: item.rate,
              amount: item.amount,
              material_weight_kg: item.material_weight_kg ?? quotation.material_weight_kg ?? 0,
              material_cost: item.material_cost ?? quotation.material_cost ?? 0,
              cutting_cost: item.cutting_cost ?? quotation.cutting_cost ?? 0,
              punch_cost: item.punch_cost ?? quotation.punch_cost ?? 0,
              bending_cost: item.bending_cost ?? quotation.bending_cost ?? 0,
              status: 'Processed',
            }));

      const restoredRows: UploadedReportRow[] = sourceReports.map((rep: any, idx: number) => {
        const repBending = Number(rep.bending_cost) || 0;
        const repTotal = Number(rep.rate ?? rep.amount) || 0;
        const baseWithoutBending = Math.max(0, Math.round((repTotal - repBending) * 100) / 100);
        const calc: ReportCalculation = {
          job_card_id: quotation.job_card_id || null,
          job_number: quotation.job_number || '',
          customer_id: quotation.customer_id,
          inquiry_id: quotation.inquiry_id || null,
          customer_name: quotation.customer_name,
          customer_address: quotation.customer_address,
          customer_gst_number: quotation.customer_gst_number,
          report_filename: rep.report_filename || `Report ${idx + 1}`,
          particular: rep.particular || '',
          quantity: Number(rep.quantity) || 1,
          unit: rep.unit || 'NOS',
          rate: repTotal,
          amount: repTotal,
          material_weight_kg: Number(rep.material_weight_kg) || 0,
          material_cost: Number(rep.material_cost) || 0,
          cutting_cost: Number(rep.cutting_cost) || 0,
          punch_cost: Number(rep.punch_cost) || 0,
          bending_cost: repBending,
          total_job_cost: repTotal,
        };
        return {
          uid: `saved-${idx}-${rep.report_filename || idx}`,
          file: null,
          previewUrl: null,
          filename: rep.report_filename || `Report ${idx + 1}`,
          status: 'Processed',
          error: '',
          warning: '',
          calculation: calc,
          baseRateWithoutBending: baseWithoutBending,
        };
      });

      this.reportRows.set(restoredRows);
      this.recomputeConsolidatedFromRows();
    }
  }

  private payload(): QuotationPayload {
    const summary = this.cost();
    return {
      customer_id: this.customerId,
      inquiry_id: this.inquiryId,
      quotation_date: this.quotationDate,
      customer_name: this.customerName,
      customer_address: this.customerAddress,
      customer_gst_number: this.customerGst,
      payment_terms: this.paymentTerms,
      notes: this.notes,
      terms_and_conditions: this.terms,
      extra_amount: Number(this.extraAmount) || 0,
      report_filename: summary?.report_filename || null,
      material_weight_kg: summary?.material_weight_kg ?? null,
      material_cost: summary?.material_cost ?? null,
      cutting_cost: summary?.cutting_cost ?? null,
      punch_cost: summary?.punch_cost ?? null,
      bending_cost: summary?.bending_cost ?? null,
      items: this.items.map((item, idx) => ({
        sr_no: idx + 1,
        particular: item.particular,
        quantity: Number(item.quantity),
        unit: item.unit || 'SET',
        rate: Number(item.rate),
        report_filename: item.report_filename || null,
        material_weight_kg: item.material_weight_kg ?? null,
        material_cost: item.material_cost ?? null,
        cutting_cost: item.cutting_cost ?? null,
        punch_cost: item.punch_cost ?? null,
        bending_cost: item.bending_cost ?? null,
      })),
    };
  }

  private today() {
    const date = new Date();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }
}
