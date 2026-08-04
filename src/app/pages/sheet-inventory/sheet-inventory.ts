import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

interface MaterialItem {
  id: number;
  material_code: string;
  material_name: string;
}

interface SheetStockItem {
  id: number;
  material_id: number;
  material_name: string;
  material_code: string;
  thickness_mm: number;
  length_mm: number;
  width_mm: number;
  sheet_size: string;
  quantity_on_hand: number;
  min_stock_level: number;
  is_low_stock: boolean;
}

interface LedgerEntry {
  id: number;
  transaction_type: 'IN' | 'OUT' | 'ADJUST';
  quantity: number;
  balance_after: number;
  reference_type: string | null;
  notes: string | null;
  created_at: string;
  createdByUser?: { full_name: string } | null;
}

@Component({
  selector: 'app-sheet-inventory',
  standalone: true,
  imports: [CommonModule, FormsModule, MatPaginatorModule],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Sheet Inventory</h2>
          <p class="text-xs text-gray-500">Track metal sheets by material, thickness, and size. Stock reduces when production reports are submitted.</p>
        </div>
        <button *ngIf="canManage()" (click)="openStockInModal()"
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center gap-2 self-start sm:self-auto transition-all">
          <span>➕</span> Add Stock (Stock IN)
        </button>
      </div>

      <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input type="text"
                 [(ngModel)]="searchQuery"
                 (ngModelChange)="onFilterChange()"
                 class="w-full px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none focus:border-emerald-500"
                 placeholder="Search material..." />

          <select [(ngModel)]="filterMaterialId" (ngModelChange)="onFilterChange()"
                  class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500">
            <option value="">All materials</option>
            <option *ngFor="let m of materials()" [value]="m.id">{{ m.material_name }}</option>
          </select>

          <input type="number"
                 [(ngModel)]="filterThickness"
                 (ngModelChange)="onFilterChange()"
                 step="0.1"
                 min="0"
                 class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500"
                 placeholder="Filter thickness (mm)" />

          <label class="flex items-center gap-2 px-4 py-3 rounded-xl border border-gray-200 text-sm cursor-pointer">
            <input type="checkbox" [(ngModel)]="lowStockOnly" (ngModelChange)="onFilterChange()" />
            Low stock only
          </label>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200">
                <th class="py-3 px-3">Material</th>
                <th class="py-3 px-3">Thickness</th>
                <th class="py-3 px-3">Sheet Size</th>
                <th class="py-3 px-3">On Hand</th>
                <th class="py-3 px-3">Min Level</th>
                <th class="py-3 px-3">Status</th>
                <th class="py-3 px-3 text-right" *ngIf="canManage()">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let s of stocks()" class="border-b border-gray-200 hover:bg-gray-50/50 transition-all">
                <td class="py-4 px-3">
                  <div class="font-semibold text-gray-900">{{ s.material_name }}</div>
                  <div class="text-[10px] text-gray-400 font-mono">{{ s.material_code }}</div>
                </td>
                <td class="py-4 px-3 font-mono">{{ s.thickness_mm }} mm</td>
                <td class="py-4 px-3 font-mono">{{ s.sheet_size }}</td>
                <td class="py-4 px-3 font-bold text-gray-900">{{ s.quantity_on_hand }}</td>
                <td class="py-4 px-3 text-gray-600">{{ s.min_stock_level }}</td>
                <td class="py-4 px-3">
                  <span *ngIf="s.is_low_stock" class="px-2 py-1 rounded-full bg-rose-100 text-rose-700 font-semibold">Low</span>
                  <span *ngIf="!s.is_low_stock" class="px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 font-semibold">OK</span>
                </td>
                <td class="py-4 px-3 text-right space-x-2" *ngIf="canManage()">
                  <button (click)="openAdjustModal(s)"
                          class="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-600 hover:text-white rounded-lg font-semibold transition-all">
                    Adjust
                  </button>
                  <button (click)="openLedgerModal(s)"
                          class="px-3 py-1.5 bg-sky-500/10 hover:bg-sky-500 text-sky-600 hover:text-white rounded-lg font-semibold transition-all">
                    History
                  </button>
                </td>
              </tr>
              <tr *ngIf="!loading() && !stocks().length">
                <td [attr.colspan]="canManage() ? 7 : 6" class="text-center py-8 text-gray-500">
                  No sheet stock found. Add stock using Stock IN.
                </td>
              </tr>
              <tr *ngIf="loading()">
                <td [attr.colspan]="canManage() ? 7 : 6" class="text-center py-8 text-gray-500">Loading inventory...</td>
              </tr>
            </tbody>
          </table>
        </div>

        <mat-paginator
          *ngIf="total() > 0"
          class="bg-gray-50/50 border-t border-gray-200 -mx-6 -mb-6 mt-2"
          [length]="total()"
          [pageIndex]="pageIndex()"
          [pageSize]="pageSize()"
          [pageSizeOptions]="pageSizeOptions"
          (page)="onPageChange($event)"
          showFirstLastButtons
        />
      </div>

      <!-- Stock IN Modal -->
      <div *ngIf="showStockInModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-lg p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">Add Sheet Stock (Stock IN)</h3>
          <form (ngSubmit)="submitStockIn()" class="space-y-4 text-xs">
            <div>
              <label class="block text-gray-500 mb-1">Material <span class="text-rose-500">*</span></label>
              <select [(ngModel)]="stockInMaterialId" name="stockInMaterialId" required
                      class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500">
                <option [ngValue]="null">Select material</option>
                <option *ngFor="let m of materials()" [ngValue]="m.id">{{ m.material_name }}</option>
              </select>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-gray-500 mb-1">Thickness (mm) <span class="text-rose-500">*</span></label>
                <input type="number" [(ngModel)]="stockInThickness" name="stockInThickness" required min="0.1" step="0.1"
                       class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Quantity (sheets) <span class="text-rose-500">*</span></label>
                <input type="number" [(ngModel)]="stockInQuantity" name="stockInQuantity" required min="1" step="1"
                       class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
              </div>
            </div>
            <div>
              <label class="block text-gray-500 mb-1">Sheet Size <span class="text-rose-500">*</span></label>
              <input type="text" [(ngModel)]="stockInSheetSize" name="stockInSheetSize" required placeholder="e.g. 2000 x 1000"
                     class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-gray-500 mb-1">Min Stock Level</label>
                <input type="number" [(ngModel)]="stockInMinLevel" name="stockInMinLevel" min="0" step="1"
                       class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Notes</label>
                <input type="text" [(ngModel)]="stockInNotes" name="stockInNotes" placeholder="Purchase ref, vendor..."
                       class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
              </div>
            </div>
            <div class="flex justify-end gap-3 pt-3 border-t border-gray-200">
              <button type="button" (click)="closeStockInModal()" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Add Stock</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Adjust Modal -->
      <div *ngIf="showAdjustModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-md p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">Adjust Stock</h3>
          <p *ngIf="selectedStock()" class="text-xs text-gray-500">
            {{ selectedStock()?.material_name }} · {{ selectedStock()?.thickness_mm }}mm · {{ selectedStock()?.sheet_size }}
          </p>
          <form (ngSubmit)="submitAdjust()" class="space-y-4 text-xs">
            <div>
              <label class="block text-gray-500 mb-1">Quantity On Hand <span class="text-rose-500">*</span></label>
              <input type="number" [(ngModel)]="adjustQuantity" name="adjustQuantity" required min="0" step="1"
                     class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label class="block text-gray-500 mb-1">Min Stock Level</label>
              <input type="number" [(ngModel)]="adjustMinLevel" name="adjustMinLevel" min="0" step="1"
                     class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label class="block text-gray-500 mb-1">Reason / Notes</label>
              <input type="text" [(ngModel)]="adjustNotes" name="adjustNotes"
                     class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
            </div>
            <div class="flex justify-end gap-3 pt-3 border-t border-gray-200">
              <button type="button" (click)="closeAdjustModal()" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-amber-500 hover:bg-amber-400 rounded-lg font-bold text-white">Save</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Ledger Modal -->
      <div *ngIf="showLedgerModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-2xl p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between border-b border-gray-200 pb-3">
            <div>
              <h3 class="font-bold text-lg">Stock History</h3>
              <p *ngIf="selectedStock()" class="text-xs text-gray-500">
                {{ selectedStock()?.material_name }} · {{ selectedStock()?.thickness_mm }}mm · {{ selectedStock()?.sheet_size }}
              </p>
            </div>
            <button type="button" (click)="closeLedgerModal()" class="text-gray-400 hover:text-gray-700 text-xl">×</button>
          </div>

          <div *ngIf="ledgerLoading()" class="text-center py-6 text-gray-500 text-xs">Loading history...</div>

          <table *ngIf="!ledgerLoading()" class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200">
                <th class="py-2 px-2">Date</th>
                <th class="py-2 px-2">Type</th>
                <th class="py-2 px-2">Qty</th>
                <th class="py-2 px-2">Balance</th>
                <th class="py-2 px-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let row of ledger()" class="border-b border-gray-100">
                <td class="py-2 px-2 text-gray-600">{{ row.created_at | date:'dd MMM yyyy HH:mm' }}</td>
                <td class="py-2 px-2">
                  <span class="font-semibold"
                        [class.text-emerald-600]="row.transaction_type === 'IN'"
                        [class.text-rose-600]="row.transaction_type === 'OUT'"
                        [class.text-amber-600]="row.transaction_type === 'ADJUST'">
                    {{ row.transaction_type }}
                  </span>
                </td>
                <td class="py-2 px-2 font-mono">{{ row.quantity > 0 ? '+' : '' }}{{ row.quantity }}</td>
                <td class="py-2 px-2 font-mono font-bold">{{ row.balance_after }}</td>
                <td class="py-2 px-2 text-gray-600">{{ row.notes || '—' }}</td>
              </tr>
              <tr *ngIf="!ledger().length">
                <td colspan="5" class="text-center py-6 text-gray-500">No transactions yet.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class SheetInventoryComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  readonly pageSizeOptions = [10, 25, 50];

  materials = signal<MaterialItem[]>([]);
  stocks = signal<SheetStockItem[]>([]);
  ledger = signal<LedgerEntry[]>([]);
  selectedStock = signal<SheetStockItem | null>(null);

  loading = signal(false);
  ledgerLoading = signal(false);
  total = signal(0);
  pageIndex = signal(0);
  pageSize = signal(25);

  searchQuery = '';
  filterMaterialId = '';
  filterThickness: number | null = null;
  lowStockOnly = false;

  showStockInModal = signal(false);
  showAdjustModal = signal(false);
  showLedgerModal = signal(false);

  stockInMaterialId: number | null = null;
  stockInThickness: number | null = 1.5;
  stockInQuantity: number | null = null;
  stockInSheetSize = '2000 x 1000';
  stockInMinLevel = 5;
  stockInNotes = '';

  adjustQuantity: number | null = null;
  adjustMinLevel = 0;
  adjustNotes = '';

  canManage(): boolean {
    return this.auth.hasPermission('sheet_inventory.manage');
  }

  ngOnInit(): void {
    this.loadMaterials();
    this.loadStocks();
  }

  onFilterChange(): void {
    this.pageIndex.set(0);
    this.loadStocks();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadStocks();
  }

  loadMaterials(): void {
    this.api.get<{ materials: MaterialItem[] }>('materials', { limit: 200 }).subscribe({
      next: (res) => this.materials.set(res.materials ?? []),
      error: () => this.notification.error('Failed to load materials.'),
    });
  }

  loadStocks(): void {
    this.loading.set(true);
    const params: Record<string, string | number | boolean> = {
      page: this.pageIndex() + 1,
      limit: this.pageSize(),
    };
    if (this.searchQuery.trim()) params['search'] = this.searchQuery.trim();
    if (this.filterMaterialId) params['material_id'] = this.filterMaterialId;
    if (this.filterThickness != null && this.filterThickness > 0) params['thickness_mm'] = this.filterThickness;
    if (this.lowStockOnly) params['low_stock_only'] = true;

    this.api.get<{ stocks: SheetStockItem[]; total: number; page: number; limit: number }>('sheet-inventory', params).subscribe({
      next: (res) => {
        this.stocks.set(res.stocks ?? []);
        this.total.set(res.total ?? 0);
        this.pageIndex.set(Math.max(0, (res.page ?? 1) - 1));
        this.pageSize.set(res.limit ?? 25);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Failed to load sheet inventory.');
      },
    });
  }

  openStockInModal(): void {
    this.stockInMaterialId = this.materials()[0]?.id ?? null;
    this.stockInThickness = 1.5;
    this.stockInQuantity = null;
    this.stockInSheetSize = '2000 x 1000';
    this.stockInMinLevel = 5;
    this.stockInNotes = '';
    this.showStockInModal.set(true);
  }

  closeStockInModal(): void {
    this.showStockInModal.set(false);
  }

  submitStockIn(): void {
    if (!this.stockInMaterialId || !this.stockInThickness || !this.stockInQuantity || !this.stockInSheetSize?.trim()) {
      this.notification.error('Material, thickness, quantity, and sheet size are required.');
      return;
    }

    this.api.post<{ stock: SheetStockItem }>('sheet-inventory/stock-in', {
      material_id: this.stockInMaterialId,
      thickness_mm: this.stockInThickness,
      quantity: this.stockInQuantity,
      sheet_size: this.stockInSheetSize.trim(),
      min_stock_level: this.stockInMinLevel ?? 0,
      notes: this.stockInNotes?.trim() || undefined,
    }).subscribe({
      next: () => {
        this.notification.success('Stock added successfully.');
        this.closeStockInModal();
        this.loadStocks();
      },
      error: (err) => this.notification.error(err.error?.error || 'Failed to add stock.'),
    });
  }

  openAdjustModal(stock: SheetStockItem): void {
    this.selectedStock.set(stock);
    this.adjustQuantity = stock.quantity_on_hand;
    this.adjustMinLevel = stock.min_stock_level;
    this.adjustNotes = '';
    this.showAdjustModal.set(true);
  }

  closeAdjustModal(): void {
    this.showAdjustModal.set(false);
  }

  submitAdjust(): void {
    const stock = this.selectedStock();
    if (!stock || this.adjustQuantity == null) return;

    this.api.put<{ stock: SheetStockItem }>(`sheet-inventory/${stock.id}/adjust`, {
      quantity_on_hand: this.adjustQuantity,
      min_stock_level: this.adjustMinLevel,
      notes: this.adjustNotes?.trim() || undefined,
    }).subscribe({
      next: () => {
        this.notification.success('Stock updated.');
        this.closeAdjustModal();
        this.loadStocks();
      },
      error: (err) => this.notification.error(err.error?.error || 'Failed to adjust stock.'),
    });
  }

  openLedgerModal(stock: SheetStockItem): void {
    this.selectedStock.set(stock);
    this.ledger.set([]);
    this.showLedgerModal.set(true);
    this.ledgerLoading.set(true);

    this.api.get<{ ledger: LedgerEntry[] }>(`sheet-inventory/${stock.id}/ledger`, { limit: 50 }).subscribe({
      next: (res) => {
        this.ledger.set(res.ledger ?? []);
        this.ledgerLoading.set(false);
      },
      error: () => {
        this.ledgerLoading.set(false);
        this.notification.error('Failed to load stock history.');
      },
    });
  }

  closeLedgerModal(): void {
    this.showLedgerModal.set(false);
  }
}
