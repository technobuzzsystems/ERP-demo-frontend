import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

interface POLineItem {
  item_id: string;
  item_name?: string;
  unit_id: string;
  unit_name?: string;
  unit_short?: string;
  quantity: number;
  last_purchase_price: number;
  current_purchase_price: number;
  gst_applicable: boolean;
  gst_percentage: number;
  cgst_pct: number;
  sgst_pct: number;
  igst_pct: number;
  amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_gst: number;
  grand_total: number;
}

@Component({
  selector: 'app-purchase-orders',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6 font-sans">
      
      <!-- Top Title and Actions -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Purchase Orders</h2>
          <p class="text-xs text-slate-400">Generate, modify, and track procurement orders with vendor tax calculations.</p>
        </div>
        <button (click)="openCreateModal()" 
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center gap-2 self-start sm:self-auto transition-all">
          <span>➕</span> Create Purchase Order
        </button>
      </div>

      <!-- Filters & Listing -->
      <div class="p-6 rounded-2xl glass-panel shadow-sm space-y-4">
        
        <!-- Search and Date Filter controls -->
        <div class="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div class="md:col-span-2">
            <label class="block text-[10px] text-slate-400 mb-1 font-semibold uppercase tracking-wider">Search</label>
            <input type="text" 
                   [(ngModel)]="searchQuery" 
                   (ngModelChange)="loadPOs()"
                   class="w-full px-4 py-3 rounded-xl bg-zinc-900/80 border border-white/10 text-xs outline-none focus:border-emerald-500 text-slate-200 transition-colors"
                   placeholder="🔍 Search PO number or vendor name...">
          </div>
          <div>
            <label class="block text-[10px] text-slate-400 mb-1 font-semibold uppercase tracking-wider">Vendor</label>
            <select [(ngModel)]="vendorFilter"
                    (ngModelChange)="loadPOs()"
                    class="w-full px-4 py-2.5 rounded-xl bg-zinc-900/80 border border-white/10 text-xs outline-none focus:border-emerald-500 text-slate-200">
              <option value="">All Vendors</option>
              <option *ngFor="let v of vendorsList()" [value]="v.id">{{ v.vendor_name }}</option>
            </select>
          </div>
          <div>
            <label class="block text-[10px] text-slate-400 mb-1 font-semibold uppercase tracking-wider">From Date</label>
            <input type="date" 
                   [(ngModel)]="fromDate" 
                   (ngModelChange)="loadPOs()"
                   class="w-full px-4 py-2.5 rounded-xl bg-zinc-900/80 border border-white/10 text-xs outline-none focus:border-emerald-500 text-slate-200 text-center font-mono">
          </div>
          <div>
            <label class="block text-[10px] text-slate-400 mb-1 font-semibold uppercase tracking-wider">To Date</label>
            <input type="date" 
                   [(ngModel)]="toDate" 
                   (ngModelChange)="loadPOs()"
                   class="w-full px-4 py-2.5 rounded-xl bg-zinc-900/80 border border-white/10 text-xs outline-none focus:border-emerald-500 text-slate-200 text-center font-mono">
          </div>
        </div>

        <!-- PO Table List -->
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th class="py-3 px-3">PO Number</th>
                <th class="py-3 px-3">Vendor</th>
                <th class="py-3 px-3">PO Date</th>
                <th class="py-3 px-3">Exp. Delivery</th>
                <th class="py-3 px-3">Subtotal</th>
                <th class="py-3 px-3">Tax (GST)</th>
                <th class="py-3 px-3 font-semibold text-emerald-400">Grand Total</th>
                <th class="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let po of purchaseOrders()" class="border-b border-slate-200/50 dark:border-slate-800/30 hover:bg-slate-200/20 dark:hover:bg-slate-800/20 transition-all">
                <td class="py-4 px-3 font-mono font-bold text-slate-200">{{ po.po_number }}</td>
                <td class="py-4 px-3">
                  <div class="font-semibold text-slate-200">{{ po.vendor?.vendor_name }}</div>
                  <div class="text-[10px] text-slate-400 font-mono">{{ po.vendor?.vendor_code }}</div>
                </td>
                <td class="py-4 px-3 font-mono text-slate-300">{{ po.po_date }}</td>
                <td class="py-4 px-3 font-mono text-slate-400">{{ po.expected_delivery_date || 'N/A' }}</td>
                <td class="py-4 px-3 text-slate-300">₹{{ po.subtotal | number:'1.2-2' }}</td>
                <td class="py-4 px-3 text-slate-400">₹{{ po.total_gst | number:'1.2-2' }}</td>
                <td class="py-4 px-3 font-bold text-emerald-400">₹{{ po.grand_total | number:'1.2-2' }}</td>
                <td class="py-4 px-3 text-right space-x-1.5 whitespace-nowrap">
                  <button (click)="viewPODetails(po.id)" class="px-2.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-500 hover:text-white rounded-lg font-semibold transition-all">
                    View
                  </button>
                  <button *ngIf="canManagePO()" (click)="openEditModal(po)" class="px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white rounded-lg font-semibold transition-all">
                    Edit
                  </button>
                  <button *ngIf="canManagePO()" (click)="onDeletePO(po.id)" class="px-2.5 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg font-semibold transition-all">
                    Delete
                  </button>
                </td>
              </tr>
              <tr *ngIf="!purchaseOrders().length">
                <td colspan="8" class="text-center py-6 text-slate-400">No purchase orders found.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Detail Drawer / Modal -->
      <div *ngIf="selectedPODetails()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-4xl p-6 rounded-2xl glass-panel border border-white/10 bg-slate-950/95 space-y-6 max-h-[90vh] overflow-y-auto">
          
          <div class="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <span class="px-2.5 py-1 text-[9px] font-bold tracking-wider rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase font-mono mr-2">
                PURCHASE ORDER
              </span>
              <h3 class="font-bold text-lg text-slate-200 inline-block font-mono">{{ selectedPODetails().po_number }}</h3>
            </div>
            <button (click)="selectedPODetails.set(null)" class="text-slate-400 hover:text-white transition-colors text-lg">✕</button>
          </div>

          <!-- Header details grid -->
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div class="p-3 bg-zinc-900/40 rounded-xl border border-white/5">
              <span class="text-slate-400 block mb-0.5">Vendor Name</span>
              <span class="font-bold text-slate-200 block">{{ selectedPODetails().vendor?.vendor_name }}</span>
              <span class="text-[10px] font-mono text-slate-450 block">{{ selectedPODetails().vendor?.vendor_code }}</span>
            </div>
            <div class="p-3 bg-zinc-900/40 rounded-xl border border-white/5 font-mono">
              <span class="text-slate-400 block mb-0.5 font-sans">PO Date</span>
              <span class="font-bold text-slate-200">{{ selectedPODetails().po_date }}</span>
            </div>
            <div class="p-3 bg-zinc-900/40 rounded-xl border border-white/5 font-mono">
              <span class="text-slate-400 block mb-0.5 font-sans">Expected Delivery</span>
              <span class="font-bold text-slate-200">{{ selectedPODetails().expected_delivery_date || 'N/A' }}</span>
            </div>
            <div class="p-3 bg-zinc-900/40 rounded-xl border border-white/5">
              <span class="text-slate-400 block mb-0.5">Grand Total</span>
              <span class="font-bold text-emerald-400 text-sm">₹{{ selectedPODetails().grand_total | number:'1.2-2' }}</span>
            </div>
          </div>

          <div *ngIf="selectedPODetails().remarks" class="p-3.5 bg-zinc-900/40 rounded-xl border border-white/5 text-xs text-slate-300">
            <span class="font-bold text-slate-400 block mb-1">Remarks / Terms</span>
            {{ selectedPODetails().remarks }}
          </div>

          <!-- Line items table -->
          <div class="space-y-2">
            <h4 class="font-bold text-slate-300 text-xs border-b border-slate-900 pb-1">Order Items</h4>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs border-collapse">
                <thead>
                  <tr class="text-slate-400 border-b border-slate-800">
                    <th class="py-2 px-2">Item Name & Code</th>
                    <th class="py-2 px-2 text-right">Quantity</th>
                    <th class="py-2 px-2">Unit</th>
                    <th class="py-2 px-2 text-right">Current Price</th>
                    <th class="py-2 px-2 text-right">Last Price</th>
                    <th class="py-2 px-2 text-right">Amount</th>
                    <th class="py-2 px-2 text-right">GST Details</th>
                    <th class="py-2 px-2 text-right font-semibold text-emerald-450">Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let item of selectedPODetails().items" class="border-b border-slate-900 hover:bg-slate-900/40">
                    <td class="py-3 px-2">
                      <div class="font-semibold text-slate-200">{{ item.item_name }}</div>
                      <div class="text-[9px] font-mono text-slate-500">{{ item.item?.item_code }}</div>
                    </td>
                    <td class="py-3 px-2 text-right font-mono font-semibold">{{ item.quantity }}</td>
                    <td class="py-3 px-2 text-slate-400">{{ item.unit?.short_name || 'N/A' }}</td>
                    <td class="py-3 px-2 text-right font-mono">₹{{ item.current_purchase_price | number:'1.2-2' }}</td>
                    <td class="py-3 px-2 text-right font-mono text-slate-500">₹{{ item.last_purchase_price | number:'1.2-2' }}</td>
                    <td class="py-3 px-2 text-right font-mono text-slate-300">₹{{ item.amount | number:'1.2-2' }}</td>
                    <td class="py-3 px-2 text-right font-mono text-[10px] text-slate-400">
                      <div *ngIf="item.gst_applicable">
                        <span class="text-teal-400">{{ item.gst_percentage }}%</span>
                        <span class="text-[9px] block text-slate-550">(₹{{ item.total_gst | number:'1.2-2' }})</span>
                      </div>
                      <span *ngIf="!item.gst_applicable" class="text-slate-600">No Tax</span>
                    </td>
                    <td class="py-3 px-2 text-right font-mono font-bold text-emerald-400">₹{{ item.grand_total | number:'1.2-2' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Total summary block -->
          <div class="flex justify-end pt-4 border-t border-slate-900 text-xs">
            <div class="w-64 space-y-2 text-right">
              <div class="flex justify-between text-slate-400">
                <span>Subtotal:</span>
                <span class="font-mono text-slate-200">₹{{ selectedPODetails().subtotal | number:'1.2-2' }}</span>
              </div>
              <div class="flex justify-between text-slate-400">
                <span>Total GST:</span>
                <span class="font-mono text-slate-200">₹{{ selectedPODetails().total_gst | number:'1.2-2' }}</span>
              </div>
              <div class="flex justify-between text-emerald-400 font-bold border-t border-slate-800 pt-2 text-sm">
                <span>Grand Total:</span>
                <span class="font-mono">₹{{ selectedPODetails().grand_total | number:'1.2-2' }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Create / Edit Purchase Order Modal -->
      <div *ngIf="showModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-5xl p-6 rounded-2xl glass-panel border border-white/10 bg-slate-950/95 space-y-6 max-h-[90vh] overflow-y-auto">
          
          <div class="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 class="font-bold text-lg text-slate-200">
              {{ isEditMode() ? 'Modify Purchase Order: ' + poNumber : 'Create Purchase Order' }}
            </h3>
            <button (click)="closeModal()" class="text-slate-400 hover:text-white transition-colors text-lg">✕</button>
          </div>

          <form (ngSubmit)="onSubmit()" class="space-y-6 text-xs">
            <!-- Header section fields -->
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label class="block text-slate-400 mb-1.5 font-semibold">Select Vendor</label>
                <select [(ngModel)]="vendorId" name="vendorId" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500">
                  <option value="">Choose Supplier</option>
                  <option *ngFor="let v of vendorsList()" [value]="v.id">{{ v.vendor_name }} ({{ v.vendor_code }})</option>
                </select>
              </div>

              <div>
                <label class="block text-slate-400 mb-1.5 font-semibold">PO Date</label>
                <input type="date" [(ngModel)]="poDate" name="poDate" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500 font-mono text-center">
              </div>

              <div>
                <label class="block text-slate-400 mb-1.5 font-semibold">Expected Delivery Date</label>
                <input type="date" [(ngModel)]="expectedDeliveryDate" name="expectedDeliveryDate" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500 font-mono text-center">
              </div>

              <div>
                <label class="block text-slate-400 mb-1.5 font-semibold">Remarks / Instructions</label>
                <input type="text" [(ngModel)]="remarks" name="remarks" placeholder="Optional notes for the supplier" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500">
              </div>
            </div>

            <!-- Line Items section -->
            <div class="space-y-3">
              <div class="flex justify-between items-center border-b border-slate-900 pb-2">
                <h4 class="font-bold text-slate-350">Purchase Order Line Items</h4>
                <button type="button" (click)="addLineItem()" class="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-500 hover:text-white rounded-lg font-bold transition-all">
                  ➕ Add Line
                </button>
              </div>

              <!-- List of current PO lines -->
              <div class="space-y-3 max-h-60 overflow-y-auto pr-1">
                <div *ngFor="let item of lineItems; let i = index" class="p-4 rounded-xl border border-white/5 bg-zinc-900/30 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end relative">
                  
                  <!-- Absolute Delete Button for Line -->
                  <button type="button" (click)="removeLineItem(i)" class="absolute top-2 right-2 text-rose-500 hover:text-rose-400 text-base font-bold">
                    ✕
                  </button>

                  <div class="sm:col-span-3">
                    <label class="block text-slate-450 text-[10px] mb-1 font-semibold">Item</label>
                    <select [(ngModel)]="item.item_id" [name]="'item_id_' + i" (change)="onItemSelect(i)" required class="w-full p-2 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 text-xs">
                      <option value="">Select Item</option>
                      <option *ngFor="let itm of itemsList()" [value]="itm.id">{{ itm.item_name }} ({{ itm.item_code }})</option>
                    </select>
                  </div>

                  <div class="sm:col-span-1.5">
                    <label class="block text-slate-450 text-[10px] mb-1 font-semibold">Unit</label>
                    <input type="text" [value]="item.unit_short || 'N/A'" readonly class="w-full p-2 rounded-lg bg-zinc-950 border border-white/5 outline-none text-slate-500 text-center font-semibold">
                  </div>

                  <div class="sm:col-span-1.5">
                    <label class="block text-slate-450 text-[10px] mb-1 font-semibold">Quantity</label>
                    <input type="number" step="1" [(ngModel)]="item.quantity" [name]="'quantity_' + i" (ngModelChange)="calculateLineTotals(i)" required class="w-full p-2 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-250 font-mono text-center text-xs">
                  </div>

                  <div class="sm:col-span-2">
                    <label class="block text-slate-450 text-[10px] mb-1 font-semibold">Current Price (₹)</label>
                    <input type="number" step="0.01" [(ngModel)]="item.current_purchase_price" [name]="'current_price_' + i" (ngModelChange)="calculateLineTotals(i)" required class="w-full p-2 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-250 font-mono text-right text-xs">
                  </div>

                  <div class="sm:col-span-1.5">
                    <label class="block text-slate-450 text-[10px] mb-1 font-semibold">Last Price (₹)</label>
                    <input type="text" [value]="item.last_purchase_price | number:'1.2-2'" readonly class="w-full p-2 rounded-lg bg-zinc-950 border border-white/5 outline-none text-slate-500 text-right font-mono">
                  </div>

                  <div class="sm:col-span-1.5">
                    <label class="block text-slate-455 text-[10px] mb-1 font-semibold">Tax Rates</label>
                    <div class="text-[9px] text-slate-400 pt-2 text-center leading-normal">
                      <div *ngIf="item.gst_applicable">
                        <span class="text-teal-400 font-bold">{{ item.gst_percentage }}%</span>
                        <span class="text-[8px] text-slate-500 block">(C:{{item.cgst_pct}} S:{{item.sgst_pct}} I:{{item.igst_pct}})</span>
                      </div>
                      <span *ngIf="!item.gst_applicable" class="text-slate-600">No Tax</span>
                    </div>
                  </div>

                  <div class="sm:col-span-1 text-right">
                    <label class="block text-slate-450 text-[10px] mb-1 font-semibold">Subtotal</label>
                    <div class="py-2 font-mono text-xs text-slate-300">₹{{ item.amount | number:'1.2-2' }}</div>
                  </div>

                  <div class="sm:col-span-1 text-right">
                    <label class="block text-emerald-450 text-[10px] mb-1 font-bold">Line Total</label>
                    <div class="py-2 font-mono text-xs font-bold text-emerald-400">₹{{ item.grand_total | number:'1.2-2' }}</div>
                  </div>

                </div>
              </div>
              <p *ngIf="!lineItems.length" class="text-slate-500 text-center py-4">No line items added yet. Click 'Add Line' to begin.</p>
            </div>

            <!-- Grand totals and footer -->
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pt-4 border-t border-slate-900 text-xs">
              <div class="text-slate-400">
                <span class="font-bold">Summary:</span>
                {{ lineItems.length }} item line(s) added
              </div>

              <div class="w-64 space-y-2 text-right">
                <div class="flex justify-between text-slate-400">
                  <span>Subtotal:</span>
                  <span class="font-mono text-slate-200">₹{{ totalSubtotal | number:'1.2-2' }}</span>
                </div>
                <div class="flex justify-between text-slate-400">
                  <span>Total GST:</span>
                  <span class="font-mono text-slate-200">₹{{ totalGstAmount | number:'1.2-2' }}</span>
                </div>
                <div class="flex justify-between text-emerald-400 font-bold border-t border-slate-800 pt-2 text-sm">
                  <span>Grand Total:</span>
                  <span class="font-mono">₹{{ totalGrandTotal | number:'1.2-2' }}</span>
                </div>
              </div>
            </div>

            <!-- Buttons -->
            <div class="flex justify-end gap-3 pt-3 border-t border-slate-850">
              <button type="button" (click)="closeModal()" class="px-4 py-2 border border-slate-800 rounded-lg hover:bg-slate-900 font-semibold transition-colors">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white transition-colors">Save Purchase Order</button>
            </div>

          </form>
        </div>
      </div>

    </div>
  `
})
export class PurchaseOrdersComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  canManagePO = signal<boolean>(false);
  purchaseOrders = signal<any[]>([]);
  vendorsList = signal<any[]>([]);
  itemsList = signal<any[]>([]);

  // Filters
  searchQuery = '';
  vendorFilter = '';
  fromDate = '';
  toDate = '';

  // View Details Modal State
  selectedPODetails = signal<any | null>(null);

  // Edit/Create Modal State
  showModal = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  selectedPOId: string | null = null;
  poNumber = ''; // Auto-generated in creation, read-only/shown in edit

  // Form Fields
  vendorId = '';
  poDate = '';
  expectedDeliveryDate = '';
  remarks = '';
  lineItems: POLineItem[] = [];

  // Computed Totals
  totalSubtotal = 0;
  totalGstAmount = 0;
  totalGrandTotal = 0;

  ngOnInit() {
    this.canManagePO.set(this.auth.hasRole(['Admin', 'PO Manager']));
    this.loadPOs();
    this.loadDropdownData();
  }

  loadPOs() {
    const params: any = {};
    if (this.searchQuery) params.search = this.searchQuery;
    if (this.vendorFilter) params.vendor_id = this.vendorFilter;
    if (this.fromDate) params.from_date = this.fromDate;
    if (this.toDate) params.to_date = this.toDate;

    this.api.get<any>('purchase-orders', params).subscribe({
      next: (res) => {
        this.purchaseOrders.set(res.purchaseOrders || []);
      },
      error: (err) => {
        console.error(err);
        this.notification.error('Failed to load purchase orders.');
      }
    });
  }

  loadDropdownData() {
    // Load vendors
    this.api.get<any>('vendors', { limit: 100 }).subscribe({
      next: (res) => this.vendorsList.set(res.vendors || []),
      error: (err) => console.error('Failed to load vendors list', err)
    });

    // Load items
    this.api.get<any>('items', { limit: 100 }).subscribe({
      next: (res) => this.itemsList.set(res.items || []),
      error: (err) => console.error('Failed to load items list', err)
    });
  }

  viewPODetails(id: string) {
    this.api.get<any>(`purchase-orders/${id}`).subscribe({
      next: (res) => this.selectedPODetails.set(res),
      error: (err) => {
        console.error(err);
        this.notification.error('Failed to load purchase order details.');
      }
    });
  }

  openCreateModal() {
    this.isEditMode.set(false);
    this.selectedPOId = null;
    this.poNumber = '';
    this.vendorId = '';
    // Default PO Date to today (YYYY-MM-DD)
    const today = new Date();
    this.poDate = today.toISOString().split('T')[0];
    this.expectedDeliveryDate = '';
    this.remarks = '';
    this.lineItems = [];
    this.recomputeHeaderTotals();
    this.showModal.set(true);
  }

  openEditModal(po: any) {
    this.api.get<any>(`purchase-orders/${po.id}`).subscribe({
      next: (fullPo) => {
        this.isEditMode.set(true);
        this.selectedPOId = po.id;
        this.poNumber = fullPo.po_number;
        this.vendorId = fullPo.vendor_id;
        this.poDate = fullPo.po_date;
        this.expectedDeliveryDate = fullPo.expected_delivery_date || '';
        this.remarks = fullPo.remarks || '';
        
        // Map backend line items to frontend line items format
        this.lineItems = (fullPo.items || []).map((itm: any) => ({
          item_id: itm.item_id,
          item_name: itm.item_name,
          unit_id: itm.unit_id,
          unit_short: itm.unit?.short_name,
          quantity: parseFloat(itm.quantity),
          last_purchase_price: parseFloat(itm.last_purchase_price),
          current_purchase_price: parseFloat(itm.current_purchase_price),
          gst_applicable: itm.gst_applicable,
          gst_percentage: parseFloat(itm.gst_percentage),
          cgst_pct: parseFloat(itm.cgst_pct),
          sgst_pct: parseFloat(itm.sgst_pct),
          igst_pct: parseFloat(itm.igst_pct),
          amount: parseFloat(itm.amount),
          cgst_amount: parseFloat(itm.cgst_amount),
          sgst_amount: parseFloat(itm.sgst_amount),
          igst_amount: parseFloat(itm.igst_amount),
          total_gst: parseFloat(itm.total_gst),
          grand_total: parseFloat(itm.grand_total)
        }));

        this.recomputeHeaderTotals();
        this.showModal.set(true);
      },
      error: (err) => {
        console.error(err);
        this.notification.error('Failed to load purchase order details for editing.');
      }
    });
  }

  closeModal() {
    this.showModal.set(false);
  }

  addLineItem() {
    this.lineItems.push({
      item_id: '',
      unit_id: '',
      quantity: 1,
      last_purchase_price: 0,
      current_purchase_price: 0,
      gst_applicable: false,
      gst_percentage: 0,
      cgst_pct: 0,
      sgst_pct: 0,
      igst_pct: 0,
      amount: 0,
      cgst_amount: 0,
      sgst_amount: 0,
      igst_amount: 0,
      total_gst: 0,
      grand_total: 0
    });
  }

  removeLineItem(index: number) {
    this.lineItems.splice(index, 1);
    this.recomputeHeaderTotals();
  }

  onItemSelect(index: number) {
    const itemLine = this.lineItems[index];
    if (!itemLine.item_id) {
      return;
    }

    // Call /api/items/:id/for-po to fetch item particulars
    this.api.get<any>(`items/${itemLine.item_id}/for-po`).subscribe({
      next: (data) => {
        itemLine.item_name = data.item_name;
        itemLine.unit_id = data.unit_id;
        itemLine.unit_short = data.unit?.short_name;
        itemLine.gst_applicable = data.gst_applicable;
        itemLine.gst_percentage = parseFloat(data.gst_percentage) || 0;
        itemLine.cgst_pct = parseFloat(data.cgst_pct) || 0;
        itemLine.sgst_pct = parseFloat(data.sgst_pct) || 0;
        itemLine.igst_pct = parseFloat(data.igst_pct) || 0;
        itemLine.last_purchase_price = parseFloat(data.last_purchase_price) || 0;
        // Pre-fill current price with last purchase price if available, otherwise 0
        itemLine.current_purchase_price = itemLine.last_purchase_price > 0 ? itemLine.last_purchase_price : 0;

        this.calculateLineTotals(index);
      },
      error: (err) => {
        console.error(err);
        this.notification.error('Failed to load item particulars.');
      }
    });
  }

  calculateLineTotals(index: number) {
    const line = this.lineItems[index];
    const qty = parseFloat(String(line.quantity)) || 0;
    const price = parseFloat(String(line.current_purchase_price)) || 0;
    
    // Amount = Qty * Price
    const amount = this.roundToTwo(qty * price);
    line.amount = amount;

    if (line.gst_applicable) {
      line.cgst_amount = this.roundToTwo(amount * (line.cgst_pct / 100));
      line.sgst_amount = this.roundToTwo(amount * (line.sgst_pct / 100));
      line.igst_amount = this.roundToTwo(amount * (line.igst_pct / 100));
      line.total_gst = this.roundToTwo(line.cgst_amount + line.sgst_amount + line.igst_amount);
      line.grand_total = this.roundToTwo(amount + line.total_gst);
    } else {
      line.cgst_amount = 0;
      line.sgst_amount = 0;
      line.igst_amount = 0;
      line.total_gst = 0;
      line.grand_total = amount;
    }

    this.recomputeHeaderTotals();
  }

  recomputeHeaderTotals() {
    let subtotal = 0;
    let totalGst = 0;
    let grandTotal = 0;

    for (const line of this.lineItems) {
      subtotal += line.amount;
      totalGst += line.total_gst;
      grandTotal += line.grand_total;
    }

    this.totalSubtotal = this.roundToTwo(subtotal);
    this.totalGstAmount = this.roundToTwo(totalGst);
    this.totalGrandTotal = this.roundToTwo(grandTotal);
  }

  roundToTwo(num: number): number {
    return Math.round(num * 100) / 100;
  }

  onSubmit() {
    if (!this.vendorId || !this.poDate) {
      this.notification.error('Vendor and PO Date are required.');
      return;
    }

    if (this.lineItems.length === 0) {
      this.notification.error('Purchase Order must have at least one line item.');
      return;
    }

    // Verify all lines have item selected, quantity > 0 and price > 0
    for (let i = 0; i < this.lineItems.length; i++) {
      const line = this.lineItems[i];
      if (!line.item_id) {
        this.notification.error(`Line ${i + 1}: Please select an item.`);
        return;
      }
      if (line.quantity <= 0) {
        this.notification.error(`Line ${i + 1}: Quantity must be greater than 0.`);
        return;
      }
      if (line.current_purchase_price <= 0) {
        this.notification.error(`Line ${i + 1}: Purchase Price must be greater than 0.`);
        return;
      }
    }

    // Format payload matching backend expectations
    const payload = {
      vendor_id: this.vendorId,
      po_date: this.poDate,
      expected_delivery_date: this.expectedDeliveryDate || null,
      remarks: this.remarks || null,
      items: this.lineItems.map(itm => ({
        item_id: itm.item_id,
        quantity: itm.quantity,
        current_purchase_price: itm.current_purchase_price
      }))
    };

    if (this.isEditMode() && this.selectedPOId) {
      this.api.put<any>(`purchase-orders/${this.selectedPOId}`, payload).subscribe({
        next: () => {
          this.notification.success('Purchase Order updated successfully.');
          this.closeModal();
          this.loadPOs();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to update Purchase Order.');
        }
      });
    } else {
      this.api.post<any>('purchase-orders', payload).subscribe({
        next: () => {
          this.notification.success('Purchase Order created successfully.');
          this.closeModal();
          this.loadPOs();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to create Purchase Order.');
        }
      });
    }
  }

  onDeletePO(id: string) {
    if (confirm('Are you sure you want to delete this purchase order? This is a destructive operation.')) {
      this.api.delete<any>(`purchase-orders/${id}`).subscribe({
        next: () => {
          this.notification.success('Purchase Order deleted successfully.');
          this.loadPOs();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to delete Purchase Order.');
        }
      });
    }
  }
}
