import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-units',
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
        You do not have administrative privileges to manage the Unit Master. Please switch to an Administrator account.
      </p>
    </div>

    <!-- Main Unit Master Page -->
    <div *ngIf="canView()" class="space-y-6">
      
      <!-- Top Title and Create Trigger -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Unit Master</h2>
          <p class="text-xs text-slate-400">Manage stock and measurement units (e.g. PCS, KG, BOX, SHEET).</p>
        </div>
        <button *ngIf="isAdmin()" (click)="openCreateModal()" 
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center gap-2 self-start sm:self-auto transition-all">
          <span>➕</span> Register Unit
        </button>
      </div>

      <!-- Search & Filters -->
      <div class="p-6 rounded-2xl glass-panel shadow-sm space-y-4">
        <div class="max-w-md">
          <input type="text" 
                 [(ngModel)]="searchQuery" 
                 (ngModelChange)="loadUnits()"
                 class="w-full px-4 py-3 rounded-xl bg-zinc-900/80 border border-white/10 text-sm outline-none focus:border-emerald-500 transition-colors"
                 placeholder="🔍 Search units by name or short code...">
        </div>

        <!-- Table View -->
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th class="py-3 px-3">Unit Name</th>
                <th class="py-3 px-3">Short Code / Symbol</th>
                <th class="py-3 px-3 text-right" *ngIf="isAdmin()">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let u of units()" class="border-b border-slate-200/50 dark:border-slate-800/30 hover:bg-slate-200/20 dark:hover:bg-slate-800/20 transition-all">
                <td class="py-4 px-3">
                  <div class="font-semibold text-slate-200">{{ u.unit_name }}</div>
                </td>
                <td class="py-4 px-3">
                  <span class="px-2.5 py-1 text-[10px] font-mono font-bold tracking-wider rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20 uppercase">
                    {{ u.short_name }}
                  </span>
                </td>
                <td class="py-4 px-3 text-right space-x-2" *ngIf="isAdmin()">
                  <button (click)="openEditModal(u)" class="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white rounded-lg font-semibold transition-all font-sans">
                    Edit
                  </button>
                  <button (click)="onDeleteUnit(u.id)" class="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg font-semibold transition-all font-sans">
                    Delete
                  </button>
                </td>
              </tr>
              <tr *ngIf="!units().length">
                <td colspan="3" class="text-center py-6 text-slate-400">No measurement units found.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Add/Edit Unit Modal -->
      <div *ngIf="showModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-md p-6 rounded-2xl glass-panel border border-white/10 bg-slate-950/90 space-y-4">
          <h3 class="font-bold text-lg border-b border-slate-800 pb-3">
            {{ isEditMode() ? 'Modify Unit Details' : 'Register New Unit' }}
          </h3>
          
          <form (ngSubmit)="onSubmit()" class="space-y-4 text-xs">
            <div>
              <label class="block text-slate-400 mb-1">Unit Name</label>
              <input type="text" 
                     [(ngModel)]="unitName" 
                     name="unitName" 
                     required 
                     placeholder="e.g. Pieces, Kilograms"
                     class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none focus:border-emerald-500 text-slate-200">
            </div>

            <div>
              <label class="block text-slate-400 mb-1">Short Code / Symbol</label>
              <input type="text" 
                     [(ngModel)]="shortName" 
                     name="shortName" 
                     required 
                     placeholder="e.g. PCS, KG"
                     class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none focus:border-emerald-500 text-slate-200">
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
export class UnitsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  isAdmin = signal<boolean>(false);

  canView(): boolean {
    return this.isAdmin() || this.auth.hasRole(['PO Manager']);
  }
  units = signal<any[]>([]);
  searchQuery = '';

  // Modal State
  showModal = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  selectedUnitId: number | null = null;

  // Form Properties
  unitName = '';
  shortName = '';

  ngOnInit() {
    this.isAdmin.set(this.auth.hasRole(['Admin']));
    if (this.canView()) {
      this.loadUnits();
    }
  }

  loadUnits() {
    const params: any = {};
    if (this.searchQuery) {
      params.search = this.searchQuery;
    }
    this.api.get<any>('units', params).subscribe({
      next: (res) => {
        this.units.set(res.units || []);
      },
      error: (err) => {
        console.error(err);
        this.notification.error('Failed to load measurement units.');
      }
    });
  }

  openCreateModal() {
    this.isEditMode.set(false);
    this.selectedUnitId = null;
    this.unitName = '';
    this.shortName = '';
    this.showModal.set(true);
  }

  openEditModal(unit: any) {
    this.isEditMode.set(true);
    this.selectedUnitId = unit.id;
    this.unitName = unit.unit_name;
    this.shortName = unit.short_name;
    this.showModal.set(true);
  }

  closeModal() {
    this.showModal.set(false);
  }

  onSubmit() {
    if (!this.unitName || !this.shortName) {
      this.notification.error('Both Unit Name and Short Code are required.');
      return;
    }

    const payload = {
      unit_name: this.unitName,
      short_name: this.shortName
    };

    if (this.isEditMode() && this.selectedUnitId) {
      this.api.put<any>(`units/${this.selectedUnitId}`, payload).subscribe({
        next: () => {
          this.notification.success('Unit updated successfully.');
          this.closeModal();
          this.loadUnits();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to update unit.');
        }
      });
    } else {
      this.api.post<any>('units', payload).subscribe({
        next: () => {
          this.notification.success('Unit registered successfully.');
          this.closeModal();
          this.loadUnits();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to register unit.');
        }
      });
    }
  }

  onDeleteUnit(id: number) {
    if (confirm('Are you sure you want to delete this measurement unit?')) {
      this.api.delete<any>(`units/${id}`).subscribe({
        next: () => {
          this.notification.success('Unit deleted successfully.');
          this.loadUnits();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to delete unit.');
        }
      });
    }
  }
}
