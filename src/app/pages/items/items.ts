import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-items',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div *ngIf="!canView()" class="min-h-[60vh] flex flex-col items-center justify-center text-center p-8 space-y-4">
      <div class="w-20 h-20 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-500 text-3xl shadow-lg border border-rose-500/20">🔒</div>
      <h3 class="text-xl font-bold text-rose-500">Access Denied</h3>
      <p class="text-sm text-slate-400 max-w-md">You do not have permission to view Item Master.</p>
    </div>

    <div *ngIf="canView()" class="space-y-6 font-sans">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Item Master</h2>
          <p class="text-xs text-slate-400">Register items linked to vendors with unit and GST configuration.</p>
        </div>
        <button *ngIf="isAdmin()" (click)="openCreateModal()"
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center gap-2 self-start sm:self-auto transition-all">
          <span>➕</span> Register Item
        </button>
      </div>

      <div class="p-6 rounded-2xl glass-panel shadow-sm space-y-4">
        <div class="flex flex-col md:flex-row gap-4">
          <div class="flex-1 max-w-md">
            <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="loadItems()"
                   class="w-full px-4 py-3 rounded-xl bg-zinc-900/80 border border-white/10 text-sm outline-none focus:border-emerald-500 transition-colors"
                   placeholder="🔍 Search items by name, category or code...">
          </div>
          <div class="w-full md:w-48">
            <select [(ngModel)]="categoryFilter" (ngModelChange)="loadItems()"
                    class="w-full px-4 py-3.5 rounded-xl bg-zinc-900/80 border border-white/10 text-sm outline-none focus:border-emerald-500 text-slate-300">
              <option value="">All Categories</option>
              <option *ngFor="let cat of categories()" [value]="cat">{{ cat }}</option>
            </select>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th class="py-3 px-3">Item Code</th>
                <th class="py-3 px-3">Item Name</th>
                <th class="py-3 px-3">Vendor</th>
                <th class="py-3 px-3">Category</th>
                <th class="py-3 px-3">Unit</th>
                <th class="py-3 px-3">GST</th>
                <th class="py-3 px-3">Tax Detail</th>
                <th class="py-3 px-3 text-right" *ngIf="isAdmin()">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let item of items()" class="border-b border-slate-200/50 dark:border-slate-800/30 hover:bg-slate-200/20 dark:hover:bg-slate-800/20 transition-all">
                <td class="py-4 px-3 font-mono font-semibold text-emerald-400">{{ item.item_code }}</td>
                <td class="py-4 px-3">
                  <div class="font-semibold text-slate-200">{{ item.item_name }}</div>
                  <div class="text-[10px] text-slate-400 truncate max-w-[200px]">{{ item.description || '—' }}</div>
                </td>
                <td class="py-4 px-3 text-slate-300">{{ item.vendor?.vendor_name || '—' }}</td>
                <td class="py-4 px-3 text-slate-300">{{ item.category || '—' }}</td>
                <td class="py-4 px-3">{{ item.unit?.unit_name }} ({{ item.unit?.short_name }})</td>
                <td class="py-4 px-3">
                  <span class="px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase"
                        [ngClass]="item.gst_applicable ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-slate-500/10 text-slate-400 border border-slate-500/20'">
                    {{ item.gst_applicable ? 'YES' : 'NO' }}
                  </span>
                </td>
                <td class="py-4 px-3 font-mono text-slate-300">
                  <span *ngIf="item.gst_applicable">
                    {{ item.gst_percentage }}% —
                    <span *ngIf="item.gst_type === 'IGST'">IGST {{ item.igst_pct }}%</span>
                    <span *ngIf="item.gst_type !== 'IGST'">CGST {{ item.cgst_pct }}% + SGST {{ item.sgst_pct }}%</span>
                  </span>
                  <span *ngIf="!item.gst_applicable" class="text-slate-500">—</span>
                </td>
                <td class="py-4 px-3 text-right space-x-2" *ngIf="isAdmin()">
                  <button (click)="openEditModal(item)" class="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white rounded-lg font-semibold transition-all">Edit</button>
                  <button (click)="onDeleteItem(item.id)" class="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg font-semibold transition-all">Delete</button>
                </td>
              </tr>
              <tr *ngIf="!items().length">
                <td colspan="8" class="text-center py-6 text-slate-400">No items registered yet.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div *ngIf="showModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-lg p-6 rounded-2xl glass-panel border border-white/10 bg-slate-950/90 space-y-4 max-h-[90vh] overflow-y-auto">
          <h3 class="font-bold text-lg border-b border-slate-800 pb-3">
            {{ isEditMode() ? 'Modify Item' : 'Register New Item' }}
          </h3>

          <form (ngSubmit)="onSubmit()" class="space-y-4 text-xs">
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-slate-400 mb-1">Item Name</label>
                <input type="text" [(ngModel)]="itemName" name="itemName" required
                       class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500">
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Category</label>
                <input type="text" [(ngModel)]="category" name="category" placeholder="e.g. Raw Material"
                       class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500">
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-slate-400 mb-1">Vendor</label>
                <select [(ngModel)]="vendorId" name="vendorId" required
                        class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500">
                  <option value="">Select Vendor</option>
                  <option *ngFor="let v of vendorsList()" [value]="v.id">{{ v.vendor_name }} ({{ v.vendor_code }})</option>
                </select>
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Measurement Unit</label>
                <select [(ngModel)]="unitId" name="unitId" required
                        class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500">
                  <option value="">Select Unit</option>
                  <option *ngFor="let u of unitsList()" [value]="u.id">{{ u.unit_name }} ({{ u.short_name }})</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-slate-400 mb-1">Description</label>
              <textarea [(ngModel)]="description" name="description" rows="2"
                        class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500"></textarea>
            </div>

            <div>
              <label class="block text-slate-400 mb-1">GST Applicable?</label>
              <select [(ngModel)]="gstApplicable" (ngModelChange)="onGstToggle()" name="gstApplicable"
                      class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500">
                <option [ngValue]="false">No</option>
                <option [ngValue]="true">Yes</option>
              </select>
            </div>

            <div *ngIf="gstApplicable" class="p-4 rounded-xl border border-white/5 bg-zinc-900/40 space-y-3">
              <h4 class="font-bold text-slate-300 text-[10px] uppercase tracking-wider">GST Configuration</h4>
              <div>
                <label class="block text-slate-400 mb-2">Tax Type (select one)</label>
                <div class="flex gap-4">
                  <label class="flex items-center gap-2 cursor-pointer">
                    <input type="radio" [(ngModel)]="gstType" name="gstType" value="CGST_SGST" (change)="onGstTypeChange()"
                           class="accent-emerald-500"> CGST + SGST
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer">
                    <input type="radio" [(ngModel)]="gstType" name="gstType" value="IGST" (change)="onGstTypeChange()"
                           class="accent-emerald-500"> IGST
                  </label>
                </div>
              </div>
              <div>
                <label class="block text-slate-400 mb-1">GST Percentage (%)</label>
                <input type="number" step="0.01" [(ngModel)]="gstPercentage" (ngModelChange)="onGstPercentChange()" name="gstPercentage"
                       class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 font-mono">
              </div>
              <div *ngIf="gstType === 'CGST_SGST'" class="text-[10px] text-slate-400 font-mono">
                CGST: {{ displayCgst }}% &nbsp; SGST: {{ displaySgst }}%
              </div>
              <div *ngIf="gstType === 'IGST'" class="text-[10px] text-slate-400 font-mono">
                IGST: {{ displayIgst }}%
              </div>
            </div>

            <div class="flex justify-end gap-3 pt-3 border-t border-slate-850">
              <button type="button" (click)="closeModal()" class="px-4 py-2 border border-slate-800 rounded-lg hover:bg-slate-900 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Save</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `
})
export class ItemsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  isAdmin = signal<boolean>(false);
  items = signal<any[]>([]);
  unitsList = signal<any[]>([]);
  vendorsList = signal<any[]>([]);
  categories = signal<string[]>([]);
  searchQuery = '';
  categoryFilter = '';

  showModal = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  selectedItemId: string | null = null;

  itemName = '';
  description = '';
  category = '';
  vendorId = '';
  unitId = '';
  gstApplicable = false;
  gstType: 'CGST_SGST' | 'IGST' = 'CGST_SGST';
  gstPercentage = 18;
  displayCgst = 9;
  displaySgst = 9;
  displayIgst = 18;

  canView(): boolean {
    return this.isAdmin() || this.auth.hasRole(['PO Manager']);
  }

  ngOnInit() {
    this.isAdmin.set(this.auth.hasRole(['Admin']));
    if (this.canView()) {
      this.loadItems();
      this.loadUnits();
      this.loadVendors();
    }
  }

  loadVendors() {
    this.api.get<any>('vendors', { limit: 200 }).subscribe({
      next: (res) => this.vendorsList.set(res.vendors || []),
      error: (err) => console.error('Failed to load vendors', err)
    });
  }

  loadUnits() {
    this.api.get<any>('units', { limit: 100 }).subscribe({
      next: (res) => this.unitsList.set(res.units || []),
      error: (err) => console.error('Failed to load units', err)
    });
  }

  loadItems() {
    const params: any = {};
    if (this.searchQuery) params.search = this.searchQuery;
    if (this.categoryFilter) params.category = this.categoryFilter;

    this.api.get<any>('items', params).subscribe({
      next: (res) => {
        this.items.set(res.items || []);
        const uniqueCats = Array.from(
          new Set((res.items || []).map((itm: any) => itm.category).filter((cat: any) => !!cat))
        ) as string[];
        this.categories.set(uniqueCats);
      },
      error: () => this.notification.error('Failed to load items.')
    });
  }

  openCreateModal() {
    this.isEditMode.set(false);
    this.selectedItemId = null;
    this.itemName = '';
    this.description = '';
    this.category = '';
    this.vendorId = '';
    this.unitId = '';
    this.gstApplicable = false;
    this.gstType = 'CGST_SGST';
    this.gstPercentage = 18;
    this.onGstPercentChange();
    this.showModal.set(true);
  }

  openEditModal(item: any) {
    this.isEditMode.set(true);
    this.selectedItemId = item.id;
    this.itemName = item.item_name;
    this.description = item.description || '';
    this.category = item.category || '';
    this.vendorId = item.vendor_id || '';
    this.unitId = item.unit_id;
    this.gstApplicable = item.gst_applicable;
    this.gstType = item.gst_type === 'IGST' ? 'IGST' : 'CGST_SGST';
    this.gstPercentage = parseFloat(item.gst_percentage) || 0;
    this.onGstPercentChange();
    this.showModal.set(true);
  }

  closeModal() {
    this.showModal.set(false);
  }

  onGstToggle() {
    if (!this.gstApplicable) {
      this.gstPercentage = 0;
      this.displayCgst = 0;
      this.displaySgst = 0;
      this.displayIgst = 0;
    } else {
      this.gstPercentage = 18;
      this.gstType = 'CGST_SGST';
      this.onGstPercentChange();
    }
  }

  onGstTypeChange() {
    this.onGstPercentChange();
  }

  onGstPercentChange() {
    const pct = parseFloat(String(this.gstPercentage)) || 0;
    if (this.gstType === 'IGST') {
      this.displayCgst = 0;
      this.displaySgst = 0;
      this.displayIgst = pct;
    } else {
      const half = Math.round((pct / 2) * 100) / 100;
      this.displayCgst = half;
      this.displaySgst = half;
      this.displayIgst = 0;
    }
  }

  onSubmit() {
    if (!this.itemName || !this.unitId || !this.vendorId) {
      this.notification.error('Item Name, Vendor, and Unit are required.');
      return;
    }

    const payload: any = {
      item_name: this.itemName,
      description: this.description || null,
      category: this.category || null,
      vendor_id: this.vendorId,
      unit_id: this.unitId,
      gst_applicable: this.gstApplicable,
    };

    if (this.gstApplicable) {
      payload.gst_type = this.gstType;
      payload.gst_percentage = parseFloat(String(this.gstPercentage));
    }

    const req = this.isEditMode() && this.selectedItemId
      ? this.api.put(`items/${this.selectedItemId}`, payload)
      : this.api.post('items', payload);

    req.subscribe({
      next: () => {
        this.notification.success('Item saved successfully.');
        this.closeModal();
        this.loadItems();
      },
      error: (err) => this.notification.error(err.error?.error || 'Failed to save item.')
    });
  }

  onDeleteItem(id: string) {
    if (confirm('Are you sure you want to delete this item?')) {
      this.api.delete(`items/${id}`).subscribe({
        next: () => {
          this.notification.success('Item deleted successfully.');
          this.loadItems();
        },
        error: (err) => this.notification.error(err.error?.error || 'Failed to delete item.')
      });
    }
  }
}
