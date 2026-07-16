import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { extractListItems } from '../../core/utils/api-response.helper';

@Component({
  selector: 'app-machines',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      
      <!-- Top Title -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Industrial Machine Assets</h2>
          <p class="text-xs text-gray-500">Track shopfloor machine status, running logs, and capacity details.</p>
        </div>
        <button (click)="showCreateModal.set(true)" 
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg flex items-center gap-2">
          <span>➕</span> Register Machine
        </button>
      </div>

      <!-- Machines Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div *ngFor="let m of machines()" 
             class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl border border-gray-200 shadow-sm space-y-4 flex flex-col justify-between">
          <div>
            <div class="flex justify-between items-start mb-2">
              <h3 class="font-bold text-base text-gray-900">{{ m.name }}</h3>
              <span class="px-2.5 py-1 text-[9px] font-bold uppercase rounded-lg"
                    [ngClass]="{
                      'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20': m.status === 'Active',
                      'bg-amber-500/10 text-amber-500 border border-amber-500/20': m.status === 'Under Maintenance',
                      'bg-slate-500/10 text-gray-500 border border-slate-500/20': m.status === 'Idle'
                    }">
                {{ m.status }}
              </span>
            </div>
            
            <div class="space-y-1.5 text-xs text-gray-500">
              <div class="flex justify-between"><span>Machine Type:</span><span class="font-semibold text-gray-900">{{ m.type }}</span></div>
              <div class="flex justify-between"><span>Capacity Rating:</span><span class="font-semibold text-gray-900">{{ m.capacity || 'N/A' }}</span></div>
              <div class="flex justify-between"><span>Accumulated Log:</span><span class="font-semibold text-gray-900">{{ m.running_hours }} hours</span></div>
            </div>
          </div>

          <div class="pt-3 border-t border-gray-200 flex gap-2">
            <button (click)="toggleStatus(m)" 
                    class="flex-1 py-2 rounded-lg border border-gray-200 hover:bg-gray-100 text-[10px] font-bold text-gray-900">
              Toggle Maintenance
            </button>
          </div>
        </div>
      </div>

      <!-- Create Machine Modal -->
      <div *ngIf="showCreateModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-md p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl border border-gray-200 bg-white space-y-4">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">Register Machine</h3>
          
          <form (ngSubmit)="onCreateMachine()" class="space-y-4 text-xs">
            <div>
              <label class="block text-gray-500 mb-1">Machine Name</label>
              <input type="text" [(ngModel)]="newName" name="newName" required class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none">
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Machine Type</label>
              <select [(ngModel)]="newType" name="newType" required class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900">
                <option value="Laser">Laser Cutter</option>
                <option value="Bending">Bending Press Brake</option>
              </select>
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Capacity Capacity (e.g. 3kW, 100 Ton)</label>
              <input type="text" [(ngModel)]="newCapacity" name="newCapacity" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none">
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Initial Running Hours</label>
              <input type="number" step="0.1" [(ngModel)]="newHours" name="newHours" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none">
            </div>

            <div class="flex justify-end gap-3 pt-3">
              <button type="button" (click)="showCreateModal.set(false)" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Save</button>
            </div>
          </form>
        </div>
      </div>

    </div>
  `
})
export class MachinesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);

  machines = signal<any[]>([]);
  showCreateModal = signal<boolean>(false);

  // Form
  newName = '';
  newType = 'Laser';
  newCapacity = '';
  newHours = 0;

  ngOnInit() {
    this.loadMachines();
  }

  loadMachines() {
    this.api.get<{ machines?: unknown[] } | unknown[]>('machines').subscribe({
      next: res => this.machines.set(extractListItems(res)),
      error: err => console.error(err)
    });
  }

  toggleStatus(machine: any) {
    const nextStatus = machine.status === 'Active' ? 'Under Maintenance' : 'Active';
    this.api.put<any>(`machines/${machine.id}`, { status: nextStatus }).subscribe({
      next: () => {
        this.notification.success('Machine status toggled successfully.');
        this.loadMachines();
      },
      error: () => this.notification.error('Failed to change status.')
    });
  }

  onCreateMachine() {
    if (!this.newName) {
      this.notification.error('Machine name is required.');
      return;
    }

    const payload = {
      name: this.newName,
      type: this.newType,
      capacity: this.newCapacity,
      running_hours: this.newHours,
      status: 'Active'
    };

    this.api.post<any>('machines', payload).subscribe({
      next: () => {
        this.notification.success('Machine registered successfully!');
        this.showCreateModal.set(false);
        this.loadMachines();
        this.newName = '';
        this.newCapacity = '';
        this.newHours = 0;
      },
      error: () => this.notification.error('Failed to register machine.')
    });
  }
}
