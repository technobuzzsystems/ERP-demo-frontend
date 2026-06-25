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
    <!-- Access Control Guard Block -->
    <div *ngIf="!canView()" class="min-h-[60vh] flex flex-col items-center justify-center text-center p-8 space-y-4">
      <div class="w-20 h-20 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-500 text-3xl shadow-lg border border-rose-500/20">
        🔒
      </div>
      <h3 class="text-xl font-bold text-rose-500">Access Denied</h3>
      <p class="text-sm text-slate-400 max-w-md">
        You do not have administrative privileges to manage the Item Master. Please switch to an Administrator account.
      </p>
    </div>

    <!-- Main Item Master Page -->
    <div *ngIf="canView()" class="space-y-6 font-sans">
      
      <!-- Top Title and Create Trigger -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Item Master</h2>
          <p class="text-xs text-slate-400">Register and configure parts, materials, categories, units, and tax details.</p>
        </div>
        <button *ngIf="isAdmin()" (click)="openCreateModal()" 
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center gap-2 self-start sm:self-auto transition-all">
          <span>➕</span> Register Item
        </button>
      </div>

      <!-- Search & Filters -->
      <div class="p-6 rounded-2xl glass-panel shadow-sm space-y-4">
        <div class="flex flex-col md:flex-row gap-4">
          <div class="flex-1 max-w-md">
            <input type="text" 
                   [(ngModel)]="searchQuery" 
                   (ngModelChange)="loadItems()"
                   class="w-full px-4 py-3 rounded-xl bg-zinc-900/80 border border-white/10 text-sm outline-none focus:border-emerald-500 transition-colors"
                   placeholder="🔍 Search items by name, category or code...">
          </div>
          <div class="w-full md:w-48">
            <select [(ngModel)]="categoryFilter" 
                    (ngModelChange)="loadItems()"
                    class="w-full px-4 py-3.5 rounded-xl bg-zinc-900/80 border border-white/10 text-sm outline-none focus:border-emerald-500 text-slate-300">
              <option value="">All Categories</option>
              <option *ngFor="let cat of categories()" [value]="cat">{{ cat }}</option>
            </select>
          </div>
        </div>

        <!-- Table View -->
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th class="py-3 px-3">Item Code</th>
                <th class="py-3 px-3">Item Name & Desc</th>
                <th class="py-3 px-3">Category</th>
                <th class="py-3 px-3">Base Unit</th>
                <th class="py-3 px-3">GST Applicable</th>
                <th class="py-3 px-3">Tax Rates (CGST/SGST/IGST)</th>
                <th class="py-3 px-3 text-right" *ngIf="isAdmin()">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let item of items()" class="border-b border-slate-200/50 dark:border-slate-800/30 hover:bg-slate-200/20 dark:hover:bg-slate-800/20 transition-all">
                <td class="py-4 px-3 font-mono font-semibold text-emerald-400">{{ item.item_code }}</td>
                <td class="py-4 px-3">
                  <div class="font-semibold text-slate-200">{{ item.item_name }}</div>
                  <div class="text-[10px] text-slate-400 truncate max-w-[200px]">{{ item.description || 'No description' }}</div>
                </td>
                <td class="py-4 px-3 text-slate-300">
                  <span class="px-2 py-1 rounded bg-zinc-800 border border-white/5 text-[10px] text-slate-400">
                    {{ item.category || 'Unassigned' }}
                  </span>
                </td>
                <td class="py-4 px-3 font-semibold text-slate-300">
                  {{ item.unit?.unit_name }} ({{ item.unit?.short_name }})
                </td>
                <td class="py-4 px-3">
                  <span class="px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider"
                        [ngClass]="item.gst_applicable ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-slate-550/10 text-slate-400 border border-slate-500/20'">
                    {{ item.gst_applicable ? 'YES' : 'NO' }}
                  </span>
                </td>
                <td class="py-4 px-3 font-mono text-slate-300">
                  <div *ngIf="item.gst_applicable">
                    <span class="text-teal-400 font-semibold">{{ item.gst_percentage }}%</span>
                    <span class="text-[10px] text-slate-500"> (C:{{ item.cgst_pct }}% S:{{ item.sgst_pct }}% I:{{ item.igst_pct }}%)</span>
                  </div>
                  <div *ngIf="!item.gst_applicable" class="text-slate-500">0.00%</div>
                </td>
                <td class="py-4 px-3 text-right space-x-2 whitespace-nowrap" *ngIf="isAdmin()">
                  <button (click)="openEditModal(item)" class="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white rounded-lg font-semibold transition-all">
                    Edit
                  </button>
                  <button (click)="onDeleteItem(item.id)" class="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg font-semibold transition-all">
                    Delete
                  </button>
                </td>
              </tr>
              <tr *ngIf="!items().length">
                <td colspan="7" class="text-center py-6 text-slate-400">No items registered yet.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Add/Edit Item Modal -->
      <div *ngIf="showModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-lg p-6 rounded-2xl glass-panel border border-white/10 bg-slate-950/90 space-y-4 max-h-[90vh] overflow-y-auto">
          <h3 class="font-bold text-lg border-b border-slate-800 pb-3">
            {{ isEditMode() ? 'Modify Item Configuration' : 'Register New Item' }}
          </h3>
          
          <form (ngSubmit)="onSubmit()" class="space-y-4 text-xs">
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-slate-400 mb-1">Item Name</label>
                <input type="text" [(ngModel)]="itemName" name="itemName" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500">
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Category</label>
                <input type="text" [(ngModel)]="category" name="category" placeholder="e.g. Raw Material, Sheet, Fastener" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500">
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-slate-400 mb-1">Measurement Unit</label>
                <select [(ngModel)]="unitId" name="unitId" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500">
                  <option value="">Select Unit</option>
                  <option *ngFor="let u of unitsList()" [value]="u.id">{{ u.unit_name }} ({{ u.short_name }})</option>
                </select>
              </div>
              <div>
                <label class="block text-slate-400 mb-1">GST Applicable?</label>
                <select [(ngModel)]="gstApplicable" (ngModelChange)="onGstToggle()" name="gstApplicable" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500">
                  <option [value]="true">Yes</option>
                  <option [value]="false">No</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-slate-400 mb-1">Item Description</label>
              <textarea [(ngModel)]="description" name="description" rows="2" placeholder="Item size, specifications, grade etc." class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 focus:border-emerald-500"></textarea>
            </div>

            <!-- Tax Rate Splits (visible and computed if GST applicable) -->
            <div *ngIf="gstApplicable" class="p-4 rounded-xl border border-white/5 bg-zinc-900/40 space-y-3">
              <h4 class="font-bold text-slate-300 text-[10px] uppercase tracking-wider">GST Tax Split Matrix</h4>
              
              <div class="grid grid-cols-4 gap-3">
                <div>
                  <label class="block text-slate-400 mb-1">Total GST %</label>
                  <input type="number" step="0.01" [(ngModel)]="gstPercentage" (ngModelChange)="onGstPercentChange()" name="gstPercentage" class="w-full p-2 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 text-center font-mono">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">CGST %</label>
                  <input type="number" step="0.01" [(ngModel)]="cgstPct" name="cgstPct" class="w-full p-2 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 text-center font-mono">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">SGST %</label>
                  <input type="number" step="0.01" [(ngModel)]="sgstPct" name="sgstPct" class="w-full p-2 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 text-center font-mono">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">IGST %</label>
                  <input type="number" step="0.01" [(ngModel)]="igstPct" name="igstPct" class="w-full p-2 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-200 text-center font-mono">
                </div>
              </div>
            </div>

            <div class="flex justify-end gap-3 pt-3 border-t border-slate-850">
              <button type="button" (click)="closeModal()" class="px-4 py-2 border border-slate-800 rounded-lg hover:bg-slate-900 font-semibold transition-colors">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white transition-colors">Save</button>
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

  canView(): boolean {
    return this.isAdmin() || this.auth.hasRole(['PO Manager']);
  }
  items = signal<any[]>([]);
  unitsList = signal<any[]>([]);
  categories = signal<string[]>([]);
  searchQuery = '';
  categoryFilter = '';

  // Modal State
  showModal = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  selectedItemId: string | null = null;

  // Form Properties
  itemName = '';
  description = '';
  category = '';
  unitId = '';
  gstApplicable = true;
  gstPercentage = 18;
  cgstPct = 9;
  sgstPct = 9;
  igstPct = 18;

  ngOnInit() {
    this.isAdmin.set(this.auth.hasRole(['Admin']));
    if (this.canView()) {
      this.loadItems();
      this.loadUnits();
    }
  }

  loadUnits() {
    this.api.get<any>('units', { limit: 100 }).subscribe({
      next: (res) => {
        this.unitsList.set(res.units || []);
      },
      error: (err) => console.error('Failed to load units', err)
    });
  }

  loadItems() {
    const params: any = {};
    if (this.searchQuery) {
      params.search = this.searchQuery;
    }
    if (this.categoryFilter) {
      params.category = this.categoryFilter;
    }

    this.api.get<any>('items', params).subscribe({
      next: (res) => {
        this.items.set(res.items || []);
        
        // Extract unique categories for filter
        const uniqueCats = Array.from(
          new Set(
            (res.items || [])
              .map((itm: any) => itm.category)
              .filter((cat: any) => !!cat)
          )
        ) as string[];
        this.categories.set(uniqueCats);
      },
      error: (err) => {
        console.error(err);
        this.notification.error('Failed to load items.');
      }
    });
  }

  openCreateModal() {
    this.isEditMode.set(false);
    this.selectedItemId = null;
    this.itemName = '';
    this.description = '';
    this.category = '';
    this.unitId = '';
    this.gstApplicable = true;
    this.gstPercentage = 18;
    this.cgstPct = 9;
    this.sgstPct = 9;
    this.igstPct = 18;
    this.showModal.set(true);
  }

  openEditModal(item: any) {
    this.isEditMode.set(true);
    this.selectedItemId = item.id;
    this.itemName = item.item_name;
    this.description = item.description || '';
    this.category = item.category || '';
    this.unitId = item.unit_id;
    this.gstApplicable = item.gst_applicable;
    this.gstPercentage = parseFloat(item.gst_percentage) || 0;
    this.cgstPct = parseFloat(item.cgst_pct) || 0;
    this.sgstPct = parseFloat(item.sgst_pct) || 0;
    this.igstPct = parseFloat(item.igst_pct) || 0;
    this.showModal.set(true);
  }

  closeModal() {
    this.showModal.set(false);
  }

  onGstToggle() {
    // If setting to string representation from binding
    const isApp = String(this.gstApplicable) === 'true';
    if (!isApp) {
      this.gstPercentage = 0;
      this.cgstPct = 0;
      this.sgstPct = 0;
      this.igstPct = 0;
    } else {
      this.gstPercentage = 18;
      this.cgstPct = 9;
      this.sgstPct = 9;
      this.igstPct = 18;
    }
  }

  onGstPercentChange() {
    const pct = parseFloat(String(this.gstPercentage)) || 0;
    this.cgstPct = pct / 2;
    this.sgstPct = pct / 2;
    this.igstPct = pct;
  }

  onSubmit() {
    if (!this.itemName || !this.unitId) {
      this.notification.error('Item Name and Measurement Unit are required.');
      return;
    }

    const isApp = String(this.gstApplicable) === 'true';

    const payload = {
      item_name: this.itemName,
      description: this.description || null,
      category: this.category || null,
      unit_id: this.unitId,
      gst_applicable: isApp,
      gst_percentage: isApp ? parseFloat(String(this.gstPercentage)) : 0,
      cgst_pct: isApp ? parseFloat(String(this.cgstPct)) : 0,
      sgst_pct: isApp ? parseFloat(String(this.sgstPct)) : 0,
      igst_pct: isApp ? parseFloat(String(this.igstPct)) : 0
    };

    if (this.isEditMode() && this.selectedItemId) {
      this.api.put<any>(`items/${this.selectedItemId}`, payload).subscribe({
        next: () => {
          this.notification.success('Item configuration updated successfully.');
          this.closeModal();
          this.loadItems();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to update item.');
        }
      });
    } else {
      this.api.post<any>('items', payload).subscribe({
        next: () => {
          this.notification.success('Item registered successfully.');
          this.closeModal();
          this.loadItems();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to register item.');
        }
      });
    }
  }

  onDeleteItem(id: string) {
    if (confirm('Are you sure you want to delete this item?')) {
      this.api.delete<any>(`items/${id}`).subscribe({
        next: () => {
          this.notification.success('Item deleted successfully.');
          this.loadItems();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to delete item.');
        }
      });
    }
  }
}
