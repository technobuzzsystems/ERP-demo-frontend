import { Component, inject, signal, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, switchMap, debounceTime, takeUntil } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { InvoicePrintComponent } from '../../features/invoicing-workflow/components/invoice-print/invoice-print.component';
import { InvoiceDetail } from '../../features/invoicing-workflow/models/invoice.model';

interface CustomerItem {
  id: number;
  customer_code: string;
  name: string;
  company_name: string;
  mobile: string;
  email?: string;
  gst_number?: string;
  address?: string;
  outstanding_amount: number;
  unit_rate?: number | null;
}

interface LedgerInvoice {
  id: number;
  invoice_number: string;
  invoice_type: string;
  total_amount: number;
  status: string;
}

interface LedgerPayment {
  id: number;
  payment_code?: string;
  amount: number;
  payment_mode: string;
  reference_no?: string;
  payment_date: string;
}

interface CustomerLedgerResponse {
  customer: CustomerItem;
  invoices: LedgerInvoice[];
  payments: LedgerPayment[];
  outstanding_amount: number;
  pagination: {
    invoices: { total: number; page: number; limit: number; totalPages: number };
    payments: { total: number; page: number; limit: number; totalPages: number };
  };
}

interface CustomerListResponse {
  total: number;
  page: number;
  limit: number;
  customers: CustomerItem[];
}

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [CommonModule, FormsModule, InvoicePrintComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      
      <!-- Ledger Modal -->
      <div *ngIf="selectedCustomerLedger()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-4xl p-6 rounded-2xl bg-white border border-gray-200 shadow-xl flex flex-col max-h-[90vh]">
          <div class="flex items-center justify-between border-b border-gray-200 pb-3 mb-5 shrink-0">
            <div>
              <h3 class="font-bold text-lg text-emerald-600">Account Ledger: {{ selectedCustomerLedger()?.customer?.company_name }}</h3>
              <p class="text-xs text-gray-500">Outstanding: ₹{{ selectedCustomerLedger()?.customer?.outstanding_amount }} | Contact: {{ selectedCustomerLedger()?.customer?.mobile }}</p>
            </div>
            <button (click)="selectedCustomerLedger.set(null)" class="text-gray-400 hover:text-gray-800 p-2 rounded-lg hover:bg-gray-100 transition-colors">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs overflow-y-auto custom-scrollbar flex-1 pr-2">
            <!-- Invoices column -->
            <div class="space-y-3">
              <h4 class="font-bold text-gray-900 border-b border-gray-200 pb-1.5 flex justify-between sticky top-0 bg-white z-10 pt-1">
                <span>🧾 Unpaid Invoices</span>
                <span class="text-[10px] text-emerald-500 font-medium">Outstanding Debit</span>
              </h4>
              <div class="space-y-2">
                <div *ngFor="let inv of selectedCustomerLedger()?.invoices; trackBy: trackInvoice" 
                     (click)="openInvoice(inv.id)"
                     class="p-3 bg-gray-50 rounded-xl border border-gray-200 flex justify-between items-center cursor-pointer hover:border-emerald-300 hover:shadow-sm transition-all group">
                  <div>
                    <p class="font-semibold text-gray-900 group-hover:text-emerald-700 transition-colors">{{ inv.invoice_number }}</p>
                    <p class="text-[10px] text-gray-500">{{ inv.invoice_type }}</p>
                  </div>
                  <div class="text-right">
                    <p class="font-semibold text-gray-900">₹{{ inv.total_amount }}</p>
                    <span class="px-1.5 py-0.5 text-[8px] font-bold rounded mt-1 inline-block"
                          [ngClass]="{
                            'bg-emerald-100 text-emerald-700': inv.status === 'Paid',
                            'bg-amber-100 text-amber-700': inv.status === 'Partially Paid',
                            'bg-rose-100 text-rose-700': inv.status === 'Unpaid'
                          }">{{ inv.status }}</span>
                  </div>
                </div>
                <p *ngIf="ledgerLoading()" class="text-gray-500 text-center py-4">Loading invoices...</p>
                <p *ngIf="!ledgerLoading() && !selectedCustomerLedger()?.invoices?.length" class="text-gray-500 text-center py-4">No unpaid invoices.</p>
              </div>
              <div *ngIf="ledgerInvoiceTotal() > 0" class="flex items-center justify-between pt-1 text-[10px] text-gray-500 sticky bottom-0 bg-white pb-1">
                <span>{{ ledgerInvoiceTotal() }} invoices</span>
                <div class="flex gap-1">
                  <button type="button" [disabled]="ledgerInvoicePage() <= 1 || ledgerLoading()" (click)="goLedgerInvoicePage(ledgerInvoicePage() - 1)" class="px-2 py-1 border border-gray-200 rounded disabled:opacity-40 hover:bg-gray-100">Prev</button>
                  <span class="flex items-center px-1">{{ ledgerInvoicePage() }}/{{ ledgerInvoiceTotalPages() }}</span>
                  <button type="button" [disabled]="ledgerInvoicePage() >= ledgerInvoiceTotalPages() || ledgerLoading()" (click)="goLedgerInvoicePage(ledgerInvoicePage() + 1)" class="px-2 py-1 border border-gray-200 rounded disabled:opacity-40 hover:bg-gray-100">Next</button>
                </div>
              </div>
            </div>

            <!-- Payments column -->
            <div class="space-y-3">
              <h4 class="font-bold text-gray-900 border-b border-gray-200 pb-1.5 flex justify-between sticky top-0 bg-white z-10 pt-1">
                <span>💳 Payments Received</span>
                <span class="text-[10px] text-teal-500 font-medium">Credit Log</span>
              </h4>
              <div class="space-y-2">
                <div *ngFor="let pay of selectedCustomerLedger()?.payments; trackBy: trackPayment" class="p-3 bg-gray-50 rounded-xl border border-gray-200 flex justify-between items-center">
                  <div>
                    <p class="font-semibold text-gray-900">₹{{ pay.amount }}</p>
                    <p class="text-[10px] text-gray-500">{{ pay.payment_mode }} | Ref: {{ pay.reference_no || 'None' }}</p>
                  </div>
                  <p class="text-[10px] text-gray-500">{{ pay.payment_date | date:'mediumDate' }}</p>
                </div>
                <p *ngIf="ledgerLoading()" class="text-gray-500 text-center py-4">Loading payments...</p>
                <p *ngIf="!ledgerLoading() && !selectedCustomerLedger()?.payments?.length" class="text-gray-500 text-center py-4">No payments recorded.</p>
              </div>
              <div *ngIf="ledgerPaymentTotal() > 0" class="flex items-center justify-between pt-1 text-[10px] text-gray-500 sticky bottom-0 bg-white pb-1">
                <span>{{ ledgerPaymentTotal() }} payments</span>
                <div class="flex gap-1">
                  <button type="button" [disabled]="ledgerPaymentPage() <= 1 || ledgerLoading()" (click)="goLedgerPaymentPage(ledgerPaymentPage() - 1)" class="px-2 py-1 border border-gray-200 rounded disabled:opacity-40 hover:bg-gray-100">Prev</button>
                  <span class="flex items-center px-1">{{ ledgerPaymentPage() }}/{{ ledgerPaymentTotalPages() }}</span>
                  <button type="button" [disabled]="ledgerPaymentPage() >= ledgerPaymentTotalPages() || ledgerLoading()" (click)="goLedgerPaymentPage(ledgerPaymentPage() + 1)" class="px-2 py-1 border border-gray-200 rounded disabled:opacity-40 hover:bg-gray-100">Next</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Invoice Details & Record Payment Modal -->
      <div *ngIf="showInvoiceModal()" class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div class="w-full max-w-5xl bg-gray-100 border border-gray-300 shadow-2xl rounded-2xl flex flex-col max-h-[95vh] overflow-hidden">
          
          <div class="bg-white px-5 py-4 border-b border-gray-200 flex items-center justify-between shrink-0">
            <h3 class="font-bold text-lg text-gray-900">Invoice Details</h3>
            <button (click)="closeInvoice()" class="text-gray-400 hover:text-gray-800 p-2 rounded-lg hover:bg-gray-100 transition-colors">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
          </div>

          <div class="flex flex-col lg:flex-row flex-1 overflow-hidden">
            <!-- Left: Invoice Preview -->
            <div class="flex-1 overflow-y-auto bg-gray-100 p-4 custom-scrollbar relative flex justify-center">
              <div *ngIf="invoiceLoading()" class="absolute inset-0 flex items-center justify-center bg-gray-100/80 z-10">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
              </div>
              <div *ngIf="selectedInvoice() as inv" class="w-full origin-top transform scale-[0.85] sm:scale-90 md:scale-95 lg:scale-100 pb-20">
                 <app-invoice-print [invoice]="inv"></app-invoice-print>
              </div>
            </div>

            <!-- Right: Payment Panel -->
            <div class="w-full lg:w-[350px] bg-white border-l border-gray-200 flex flex-col shrink-0">
              <div class="p-5 border-b border-gray-200 bg-gray-50/50">
                <h4 class="font-bold text-gray-900">Payment Status</h4>
                <div class="mt-2 text-sm">
                   <p class="flex justify-between py-1 text-gray-600"><span>Total Amount:</span> <span class="font-semibold text-gray-900">₹{{ selectedInvoice()?.total_amount }}</span></p>
                   <p class="flex justify-between py-1 text-gray-600"><span>Status:</span> 
                     <span class="px-2 py-0.5 text-xs font-bold rounded"
                        [ngClass]="{
                          'bg-emerald-100 text-emerald-700': selectedInvoice()?.status === 'Paid',
                          'bg-amber-100 text-amber-700': selectedInvoice()?.status === 'Partially Paid',
                          'bg-rose-100 text-rose-700': selectedInvoice()?.status === 'Unpaid'
                        }">{{ selectedInvoice()?.status }}</span>
                   </p>
                </div>
              </div>
              
              <div class="p-5 flex-1 overflow-y-auto custom-scrollbar">
                <ng-container *ngIf="selectedInvoice()?.status !== 'Paid'">
                  <h4 class="font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <svg class="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                    Record Payment
                  </h4>
                  <form (ngSubmit)="submitPayment()" class="space-y-4 text-sm">
                    <div>
                      <label class="block text-gray-600 mb-1.5 font-medium">Amount (₹)</label>
                      <input type="number" [(ngModel)]="paymentAmount" name="paymentAmount" required min="1" step="0.01"
                             class="w-full p-2.5 rounded-xl bg-white border border-gray-300 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all">
                    </div>
                    <div>
                      <label class="block text-gray-600 mb-1.5 font-medium">Payment Mode</label>
                      <select [(ngModel)]="paymentMode" name="paymentMode" class="w-full p-2.5 rounded-xl bg-white border border-gray-300 outline-none focus:border-emerald-500">
                        <option value="Cash">Cash</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="UPI">UPI</option>
                        <option value="Cheque">Cheque</option>
                      </select>
                    </div>
                    <div>
                      <label class="block text-gray-600 mb-1.5 font-medium">Reference Number (Optional)</label>
                      <input type="text" [(ngModel)]="paymentReference" name="paymentReference" placeholder="e.g. UTR / Cheque No"
                             class="w-full p-2.5 rounded-xl bg-white border border-gray-300 outline-none focus:border-emerald-500">
                    </div>
                    
                    <button type="submit" [disabled]="paymentSubmitting() || !paymentAmount"
                            class="w-full py-3 mt-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl font-bold shadow-sm transition-all flex items-center justify-center gap-2">
                      <span *ngIf="paymentSubmitting()" class="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></span>
                      Confirm Payment
                    </button>
                  </form>
                </ng-container>
                <div *ngIf="selectedInvoice()?.status === 'Paid'" class="text-center py-8">
                  <div class="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3">
                    <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>
                  </div>
                  <h4 class="font-bold text-gray-900 text-lg">Fully Paid</h4>
                  <p class="text-gray-500 text-sm mt-1">No further payments required.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>


      <!-- Customers Directory List -->
      <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm space-y-4">
        <!-- Search & filters -->
        <div class="flex flex-col sm:flex-row gap-3">
          <input type="text" 
                 [(ngModel)]="searchQuery" 
                 (ngModelChange)="onSearchChange()"
                 class="flex-1 px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none focus:border-emerald-500"
                 placeholder="🔍 Search customers by name, company, or contact...">
          <select [(ngModel)]="outstandingFilter" (ngModelChange)="onFilterChange()"
                  class="px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none">
            <option value="">All balances</option>
            <option value="true">Outstanding only</option>
            <option value="false">Cleared only</option>
          </select>
          <select [(ngModel)]="sortBy" (ngModelChange)="onFilterChange()"
                  class="px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none">
            <option value="company_name">Sort: Company</option>
            <option value="outstanding_amount">Sort: Outstanding</option>
            <option value="created_at">Sort: Newest</option>
            <option value="name">Sort: Contact</option>
          </select>
          <button (click)="openAddModal()" 
                  class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center justify-center gap-2 shrink-0">
            <span>➕</span> Add Customer
          </button>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200 dark:border-gray-200 ">
                <th class="py-3 px-3">Code / ID</th>
                <th class="py-3 px-3">Company / Client Name</th>
                <th class="py-3 px-3">Mobile</th>
                <th class="py-3 px-3">Outstanding</th>
                <th class="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let c of customers(); trackBy: trackCustomer"
                  class="border-b border-gray-200 dark:border-gray-200 hover:bg-gray-50/50 dark:hover:bg-gray-100/50 transition-all cursor-pointer"
                  (click)="viewCustomer(c.id)">
                <td class="py-4 px-3 font-mono text-emerald-400">
                  <div>{{ c.customer_code }}</div>
                </td>
                <td class="py-4 px-3">
                  <div class="font-semibold text-gray-900">{{ c.company_name }}</div>
                  <div class="text-[10px] text-gray-500">{{ c.name }}</div>
                </td>
                <td class="py-4 px-3">{{ c.mobile }}</td>
                <td class="py-4 px-3 font-semibold" [ngClass]="c.outstanding_amount > 0 ? 'text-amber-500' : 'text-gray-500'">
                  ₹{{ c.outstanding_amount }}
                </td>
                <td class="py-4 px-3 text-right space-x-2">
                  <button type="button" title="Ledger"
                          (click)="viewLedger(c.id); $event.stopPropagation()"
                          class="p-2 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-500 hover:text-white rounded-lg transition-all inline-flex items-center justify-center">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
                  </button>
                  <button type="button" title="Edit"
                          (click)="openEditModal(c); $event.stopPropagation()"
                          class="p-2 bg-blue-500/10 hover:bg-blue-500 text-blue-500 hover:text-white rounded-lg transition-all inline-flex items-center justify-center">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                  </button>
                  <button type="button" title="Delete"
                          (click)="promptDeleteCustomer(c.id); $event.stopPropagation()"
                          class="p-2 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg transition-all inline-flex items-center justify-center">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                  </button>
                </td>
              </tr>
              <tr *ngIf="!loading() && !customers().length">
                <td colspan="5" class="text-center py-6 text-gray-500">No customers found.</td>
              </tr>
              <tr *ngIf="loading()">
                <td colspan="5" class="text-center py-6 text-gray-500">Loading customers...</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div *ngIf="total() > 0" class="flex items-center justify-between pt-2 text-xs text-gray-500">
          <span>Showing {{ customers().length }} of {{ total() }} customers</span>
          <div class="flex items-center gap-2">
            <button type="button"
                    [disabled]="page() <= 1 || loading()"
                    (click)="goToPage(page() - 1)"
                    class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">
              Previous
            </button>
            <span>Page {{ page() }} / {{ totalPages() }}</span>
            <button type="button"
                    [disabled]="page() >= totalPages() || loading()"
                    (click)="goToPage(page() + 1)"
                    class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">
              Next
            </button>
          </div>
        </div>
      </div>

      <!-- Create Customer Modal -->
      <div *ngIf="showCreateModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-lg p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl border border-gray-200 bg-white max-h-[90vh] overflow-y-auto space-y-4">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">{{ editCustomerId ? 'Edit Customer' : 'Register New Customer' }}</h3>
          
          <form #customerForm="ngForm" (ngSubmit)="customerForm.form.valid ? onSaveCustomer() : customerForm.form.markAllAsTouched()" class="space-y-4 text-xs">
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">Company Name <span class="text-rose-500">*</span></label>
                <input type="text" [(ngModel)]="newCompany" name="newCompany" required #companyCtrl="ngModel" 
                       class="w-full p-2.5 rounded-lg bg-white border outline-none"
                       [ngClass]="companyCtrl.invalid && companyCtrl.touched ? 'border-rose-500' : 'border-gray-200 focus:border-emerald-500'">
                <div *ngIf="companyCtrl.invalid && companyCtrl.touched" class="text-rose-500 mt-1 text-[10px]">
                  Enter company name
                </div>
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Contact Person</label>
                <input type="text" [(ngModel)]="newName" name="newName" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500">
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">Mobile <span class="text-rose-500">*</span></label>
                <input type="text" [(ngModel)]="newMobile" name="newMobile" required pattern="^[0-9]{10}$" maxlength="10" #mobileCtrl="ngModel"
                       (input)="newMobile = newMobile.replace(/[^0-9]/g, '').slice(0, 10)"
                       class="w-full p-2.5 rounded-lg bg-white border outline-none"
                       [ngClass]="mobileCtrl.invalid && mobileCtrl.touched ? 'border-rose-500' : 'border-gray-200 focus:border-emerald-500'">
                <div *ngIf="mobileCtrl.invalid && mobileCtrl.touched" class="text-rose-500 mt-1 text-[10px]">
                  Enter 10 digit number
                </div>
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Email</label>
                <input type="email" [(ngModel)]="newEmail" name="newEmail" pattern="^[a-zA-Z0-9._%+\\-]+@[a-zA-Z0-9.\\-]+\\.[a-zA-Z]{2,}$" #emailCtrl="ngModel"
                       class="w-full p-2.5 rounded-lg bg-white border outline-none"
                       [ngClass]="emailCtrl.invalid && emailCtrl.touched ? 'border-rose-500' : 'border-gray-200 focus:border-emerald-500'">
                <div *ngIf="emailCtrl.invalid && emailCtrl.touched" class="text-rose-500 mt-1 text-[10px]">
                  Correct email format
                </div>
              </div>
            </div>

            <div>
              <label class="block text-gray-500 mb-1">GST Number</label>
              <input type="text" [(ngModel)]="newGST" name="newGST" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500">
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Address</label>
              <textarea [(ngModel)]="newAddress" name="newAddress" rows="3" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500"></textarea>
            </div>

            @if (canManageCustomerRate()) {
              <div>
                <label class="block text-gray-500 mb-1">Unit Rate (₹ per part)</label>
                <input type="number" min="0.01" step="0.01" [(ngModel)]="newUnitRate" name="newUnitRate"
                       placeholder="Leave blank if rate is assigned per job"
                       class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500" />
                <p class="text-[10px] text-gray-500 mt-1">When set, jobs for this customer skip manual charge entry after QC and go straight to invoicing.</p>
              </div>
            }

            <div class="flex justify-end gap-3 pt-3">
              <button type="button" (click)="showCreateModal.set(false)" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Save</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Delete Confirmation Modal -->
      <div *ngIf="deleteConfirmId() !== null" class="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-sm p-6 bg-white border border-gray-200 shadow-sm rounded-2xl flex flex-col items-center text-center">
          <div class="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mb-4">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
          </div>
          <h3 class="font-bold text-gray-900 text-xl mb-2">Delete Customer</h3>
          <p class="text-gray-500 text-sm mb-6">Are you sure you want to delete this customer? This action cannot be undone.</p>
          <div class="flex gap-3 w-full">
            <button (click)="deleteConfirmId.set(null)" class="flex-1 px-4 py-2.5 border border-gray-200 text-gray-700 hover:bg-gray-50 rounded-lg font-semibold transition-all text-sm">Cancel</button>
            <button (click)="confirmDelete()" class="flex-1 px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold shadow-lg shadow-rose-600/20 transition-all text-sm">Delete</button>
          </div>
        </div>
      </div>

    </div>
  `
})
export class CustomersComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notification = inject(NotificationService);
  private readonly destroy$ = new Subject<void>();
  private readonly search$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();

  customers = signal<CustomerItem[]>([]);
  selectedCustomerLedger = signal<CustomerLedgerResponse | null>(null);
  selectedLedgerCustomerId = signal<number | null>(null);
  searchQuery = '';
  outstandingFilter = '';
  sortBy = 'company_name';
  showCreateModal = signal<boolean>(false);
  deleteConfirmId = signal<number | null>(null);
  loading = signal(false);
  ledgerLoading = signal(false);
  total = signal(0);
  page = signal(1);
  limit = signal(10);
  totalPages = signal(1);
  ledgerInvoicePage = signal(1);
  ledgerPaymentPage = signal(1);
  ledgerInvoiceTotal = signal(0);
  ledgerPaymentTotal = signal(0);
  ledgerInvoiceTotalPages = signal(1);
  ledgerPaymentTotalPages = signal(1);
  ledgerLimit = 10;

  // New customer form variables
  editCustomerId: number | null = null;
  newCompany = '';
  newName = '';
  newMobile = '';
  newEmail = '';
  newGST = '';
  newAddress = '';
  newUnitRate: number | null = null;

  canManageCustomerRate(): boolean {
    return this.auth.hasPermission('customers.rate.manage');
  }

  // Invoice & Payment State
  selectedInvoice = signal<InvoiceDetail | null>(null);
  showInvoiceModal = signal(false);
  invoiceLoading = signal(false);
  paymentSubmitting = signal(false);
  paymentAmount: number | '' = '';
  paymentMode = 'Bank Transfer';
  paymentReference = '';

  ngOnInit() {
    const fetchCustomers = () => {
      this.loading.set(true);
      return this.api.get<CustomerListResponse>('customers', this.buildQueryParams());
    };

    this.search$
      .pipe(debounceTime(300), switchMap(fetchCustomers), takeUntil(this.destroy$))
      .subscribe(this.handleCustomerResponse());

    this.reload$
      .pipe(switchMap(fetchCustomers), takeUntil(this.destroy$))
      .subscribe(this.handleCustomerResponse());

    this.loadCustomers();

    const ledgerId = this.route.snapshot.queryParamMap.get('ledger');
    if (ledgerId) {
      this.viewLedger(parseInt(ledgerId, 10));
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private handleCustomerResponse() {
    return {
      next: (res: CustomerListResponse) => {
        this.customers.set(res.customers ?? []);
        this.total.set(res.total ?? 0);
        this.page.set(res.page ?? 1);
        this.limit.set(res.limit ?? 10);
        this.totalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 10))));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Failed to load customers.');
      },
    };
  }

  buildQueryParams() {
    const params: Record<string, string | number> = {
      page: this.page(),
      limit: this.limit(),
      sortBy: this.sortBy,
      sortOrder: this.sortBy === 'outstanding_amount' ? 'DESC' : 'ASC',
    };
    if (this.searchQuery.trim()) {
      params['search'] = this.searchQuery.trim();
    }
    if (this.outstandingFilter) {
      params['has_outstanding'] = this.outstandingFilter;
    }
    return params;
  }

  onFilterChange() {
    this.page.set(1);
    this.reload$.next();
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

  loadCustomers(debounced = false) {
    if (debounced) {
      this.search$.next();
      return;
    }
    this.reload$.next();
  }

  trackCustomer(_index: number, customer: CustomerItem): number {
    return customer.id;
  }

  trackInvoice(_index: number, invoice: LedgerInvoice): number {
    return invoice.id;
  }

  trackPayment(_index: number, payment: LedgerPayment): number {
    return payment.id;
  }

  viewCustomer(id: number): void {
    this.router.navigate(['/customers', id]);
  }

  viewLedger(id: number) {
    this.selectedLedgerCustomerId.set(id);
    this.ledgerInvoicePage.set(1);
    this.ledgerPaymentPage.set(1);
    this.loadLedger();
  }

  loadLedger() {
    const id = this.selectedLedgerCustomerId();
    if (!id) return;

    this.ledgerLoading.set(true);
    this.api.get<CustomerLedgerResponse>(`customers/${id}/ledger`, {
      invoice_page: this.ledgerInvoicePage(),
      payment_page: this.ledgerPaymentPage(),
      limit: this.ledgerLimit,
      unpaid_only: true,
    }).subscribe({
      next: res => {
        this.selectedCustomerLedger.set(res);
        this.ledgerInvoiceTotal.set(res.pagination?.invoices?.total ?? 0);
        this.ledgerPaymentTotal.set(res.pagination?.payments?.total ?? 0);
        this.ledgerInvoiceTotalPages.set(res.pagination?.invoices?.totalPages ?? 1);
        this.ledgerPaymentTotalPages.set(res.pagination?.payments?.totalPages ?? 1);
        this.ledgerLoading.set(false);
      },
      error: () => {
        this.ledgerLoading.set(false);
        this.notification.error('Failed to load ledger details.');
      }
    });
  }

  goLedgerInvoicePage(nextPage: number) {
    if (nextPage < 1 || nextPage > this.ledgerInvoiceTotalPages()) return;
    this.ledgerInvoicePage.set(nextPage);
    this.loadLedger();
  }

  goLedgerPaymentPage(nextPage: number) {
    if (nextPage < 1 || nextPage > this.ledgerPaymentTotalPages()) return;
    this.ledgerPaymentPage.set(nextPage);
    this.loadLedger();
  }

  openAddModal() {
    this.editCustomerId = null;
    this.newCompany = '';
    this.newName = '';
    this.newMobile = '';
    this.newEmail = '';
    this.newGST = '';
    this.newAddress = '';
    this.newUnitRate = null;
    this.showCreateModal.set(true);
  }

  openEditModal(c: CustomerItem) {
    this.editCustomerId = c.id;
    this.newCompany = c.company_name;
    this.newName = c.name || '';
    this.newMobile = c.mobile;
    this.newEmail = c.email || '';
    this.newGST = c.gst_number || '';
    this.newAddress = c.address || '';
    this.newUnitRate = c.unit_rate != null ? Number(c.unit_rate) : null;
    this.showCreateModal.set(true);
  }

  promptDeleteCustomer(id: number) {
    this.deleteConfirmId.set(id);
  }

  confirmDelete() {
    const id = this.deleteConfirmId();
    if (!id) return;
    
    this.api.delete(`customers/${id}`).subscribe({
      next: () => {
        this.notification.success('Customer deleted successfully!');
        this.deleteConfirmId.set(null);
        this.loadCustomers();
      },
      error: (err: any) => {
        this.deleteConfirmId.set(null);
        const msg = err?.error?.error || 'Error deleting customer.';
        this.notification.error(msg);
      }
    });
  }

  onSaveCustomer() {
    if (!this.newCompany || !this.newMobile) {
      this.notification.error('Please fill in all required fields.');
      return;
    }

    if (this.newMobile.length !== 10 || !/^[0-9]{10}$/.test(this.newMobile)) {
      this.notification.error('Enter 10 digit number.');
      return;
    }

    if (this.newEmail && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(this.newEmail)) {
      this.notification.error('Correct email format required.');
      return;
    }

    const payload: Record<string, unknown> = {
      name: this.newName,
      company_name: this.newCompany,
      mobile: this.newMobile,
      email: this.newEmail,
      gst_number: this.newGST,
      address: this.newAddress,
      outstanding_amount: 0.00
    };

    if (this.canManageCustomerRate()) {
      payload['unit_rate'] = this.newUnitRate != null && !Number.isNaN(this.newUnitRate)
        ? this.newUnitRate
        : null;
    }

    if (this.editCustomerId) {
      this.api.put<any>(`customers/${this.editCustomerId}`, payload).subscribe({
        next: () => {
          this.notification.success('Customer updated successfully!');
          this.showCreateModal.set(false);
          this.loadCustomers();
        },
        error: () => this.notification.error('Error updating customer.')
      });
    } else {
      this.api.post<any>('customers', payload).subscribe({
        next: () => {
          this.notification.success('Customer registered successfully!');
          this.showCreateModal.set(false);
          this.loadCustomers();
        },
        error: () => this.notification.error('Error registering customer.')
      });
    }
  }

  // --- Invoice Viewing and Payment Logic ---
  
  openInvoice(invoiceId: number) {
    this.showInvoiceModal.set(true);
    this.invoiceLoading.set(true);
    this.selectedInvoice.set(null);
    this.paymentAmount = '';
    this.paymentReference = '';
    
    this.api.get<InvoiceDetail>(`invoices/${invoiceId}`).subscribe({
      next: (inv) => {
        this.selectedInvoice.set(inv);
        this.paymentAmount = inv.status === 'Paid' ? '' : Number(inv.total_amount);
        this.invoiceLoading.set(false);
      },
      error: () => {
        this.notification.error('Error fetching invoice details.');
        this.invoiceLoading.set(false);
        this.showInvoiceModal.set(false);
      }
    });
  }

  closeInvoice() {
    this.showInvoiceModal.set(false);
    this.selectedInvoice.set(null);
    this.paymentAmount = '';
    this.paymentReference = '';
  }

  submitPayment() {
    const inv = this.selectedInvoice();
    const customerId = this.selectedLedgerCustomerId();
    
    if (!inv || !customerId || !this.paymentAmount) return;

    this.paymentSubmitting.set(true);
    
    const payload = {
      invoice_id: inv.id,
      customer_id: customerId,
      amount: Number(this.paymentAmount),
      payment_mode: this.paymentMode,
      reference_no: this.paymentReference,
      payment_date: new Date().toISOString().split('T')[0]
    };

    this.api.post('payments', payload).subscribe({
      next: () => {
        this.notification.success('Payment recorded successfully');
        this.paymentSubmitting.set(false);
        this.closeInvoice();
        // Refresh the ledger
        this.loadLedger();
        // Also refresh customers to update global outstanding balances
        this.reload$.next();
      },
      error: (err: any) => {
        this.notification.error(err.error?.error || 'Failed to record payment');
        this.paymentSubmitting.set(false);
      }
    });
  }
}
