import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-job-card-detail',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      
      <!-- Top Action Bar (hidden when printing) -->
      <div class="flex items-center justify-between no-print border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <button (click)="goBack()" class="text-xs text-slate-400 hover:text-white flex items-center gap-1 mb-2">
            ← Back to register
          </button>
          <h2 class="text-xl font-bold flex items-center gap-3">
            <span>Job Card Details:</span>
            <span class="text-emerald-500 font-semibold">{{ jobCard()?.job_number }}</span>
            <span *ngIf="jobCard()?.id" class="text-xs text-slate-500 font-mono">#{{ jobCard()?.id }}</span>
          </h2>
        </div>

        <div class="flex gap-2.5">
          <button (click)="activeView.set('workbench')"
                  [class]="activeView() === 'workbench' ? 'bg-emerald-600 text-white font-bold' : 'border border-slate-700 text-slate-300 hover:bg-slate-800'"
                  class="px-4 py-2.5 rounded-xl text-xs transition-all">
            🛠️ Workbench
          </button>
          <button (click)="activeView.set('print')"
                  [class]="activeView() === 'print' ? 'bg-emerald-600 text-white font-bold' : 'border border-slate-700 text-slate-300 hover:bg-slate-800'"
                  class="px-4 py-2.5 rounded-xl text-xs transition-all">
            🖨️ Printable Card
          </button>
        </div>
      </div>

      <!-- WORKBENCH VIEW (INTERACTIVE SHOPFLOOR CONTROLLER) -->
      <div *ngIf="activeView() === 'workbench'" class="grid grid-cols-1 lg:grid-cols-3 gap-6 no-print">
        
        <!-- Left: Workbench details and Progress Checklist (ColSpan 2) -->
        <div class="lg:col-span-2 space-y-6">
          
          <!-- Process checklist table -->
          <div class="p-6 rounded-2xl glass-panel shadow-sm border border-white/5 space-y-4">
            <h3 class="font-bold text-sm text-slate-200 border-b border-slate-800 pb-3 flex justify-between">
              <span>🛠️ Shopfloor Checklist Progress</span>
              <span class="text-[10px] text-amber-500 font-medium">Operator Update Required</span>
            </h3>

            <div class="overflow-x-auto text-xs">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="text-slate-400 border-b border-slate-800 pb-2">
                    <th class="py-2.5">Particular Process</th>
                    <th class="py-2.5 text-center">Required Qty</th>
                    <th class="py-2.5 text-center">Actual Qty</th>
                    <th class="py-2.5">Operator Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let proc of processes()" class="border-b border-slate-800/40">
                    <td class="py-3 font-semibold text-slate-300">{{ proc.particular }}</td>
                    <td class="py-3 text-center font-bold text-slate-400">{{ proc.required_qty }}</td>
                    <td class="py-3 text-center">
                      <input type="number" 
                             [(ngModel)]="proc.actual_qty" 
                             class="w-16 p-1.5 rounded bg-zinc-950 border border-white/10 outline-none focus:border-emerald-500 font-semibold text-center text-emerald-400">
                    </td>
                    <td class="py-3">
                      <input type="text" 
                             [(ngModel)]="proc.remark" 
                             class="w-full p-1.5 rounded bg-zinc-950 border border-white/10 outline-none focus:border-emerald-500 text-slate-300"
                             placeholder="Add note...">
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="flex justify-between items-center pt-3 border-t border-slate-800">
              <div>
                <label class="text-xs text-slate-400 mr-2">Transition Stage:</label>
                <select [(ngModel)]="workbenchStatus" class="p-2.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-slate-300 outline-none">
                  <option value="Pending">Pending</option>
                  <option value="Cutting">Cutting</option>
                  <option value="Cutting QC">Cutting QC</option>
                  <option value="Bending">Bending</option>
                  <option value="Bending QC">Bending QC</option>
                  <option value="Invoicing">Invoicing</option>
                  <option value="Dispatch">Dispatch</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              <button (click)="saveProgress()" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white rounded-xl shadow-lg transition-all">
                Save Progress
              </button>
            </div>
          </div>

          <!-- CNC Nesting Report Upload Panel -->
          <div *ngIf="jobCard()?.status === 'Cutting' || jobCard()?.status === 'Cutting QC'" class="p-6 rounded-2xl glass-panel shadow-sm border border-white/5 space-y-4">
            <h3 class="font-bold text-sm text-slate-200 border-b border-slate-800 pb-3 flex items-center gap-2">
              <span>🤖</span> Register CNC Nesting Production Report
            </h3>
            
            <form (ngSubmit)="submitNestingReport()" class="space-y-4 text-xs">
              <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label class="block text-slate-400 mb-1">Sheet Size (W x H)</label>
                  <input type="text" [(ngModel)]="nestSheetSize" name="nestSheetSize" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none" placeholder="e.g. 2000 x 1000">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">Cutting Size</label>
                  <input type="text" [(ngModel)]="nestCuttingSize" name="nestCuttingSize" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none" placeholder="e.g. 102 x 121">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">Sheet Count</label>
                  <input type="number" [(ngModel)]="nestNumSheets" name="nestNumSheets" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">Plate Name/Num</label>
                  <input type="text" [(ngModel)]="nestPlateNum" name="nestPlateNum" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none" placeholder="e.g. Base Bracket Nest">
                </div>
              </div>

              <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label class="block text-slate-400 mb-1">Utilization Rate (%)</label>
                  <input type="number" step="0.1" [(ngModel)]="nestUtilRate" name="nestUtilRate" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">Scrap Rate (%)</label>
                  <input type="number" step="0.1" [(ngModel)]="nestScrapRate" name="nestScrapRate" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">Cut Length (meters)</label>
                  <input type="number" step="0.001" [(ngModel)]="nestCutLength" name="nestCutLength" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">Punch Count (Punches)</label>
                  <input type="number" [(ngModel)]="nestPunchNum" name="nestPunchNum" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
                </div>
              </div>

              <div class="grid grid-cols-3 gap-4">
                <div>
                  <label class="block text-slate-400 mb-1">Sheet Price (₹/m2)</label>
                  <input type="number" step="0.001" [(ngModel)]="nestSheetPrice" name="nestSheetPrice" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">Cutting Price (₹/m)</label>
                  <input type="number" step="0.001" [(ngModel)]="nestCuttingPrice" name="nestCuttingPrice" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
                </div>
                <div>
                  <label class="block text-slate-400 mb-1">Punch Price (₹/punch)</label>
                  <input type="number" step="0.001" [(ngModel)]="nestPunchPrice" name="nestPunchPrice" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
                </div>
              </div>

              <button type="submit" class="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 font-bold rounded-xl text-white shadow-lg shadow-emerald-950/20 active:scale-[0.98] transition-all">
                Publish Production Nesting Report
              </button>
            </form>
          </div>
        </div>

        <!-- Right: Specs Summary and Billing Creation (ColSpan 1) -->
        <div class="space-y-6">
          <div *ngIf="canAssignDesigner()" class="p-6 rounded-2xl glass-panel shadow-sm border border-sky-500/20 space-y-4">
            <h3 class="font-bold text-sm text-slate-200 border-b border-slate-800 pb-3">Assign Designer</h3>
            <div class="space-y-3 text-xs">
              <div>
                <label class="block text-slate-400 mb-1">Designer</label>
                <select [(ngModel)]="assignDesignerId" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
                  <option value="">Select designer...</option>
                  <option *ngFor="let designer of designers()" [value]="designer.id">{{ designer.full_name }} ({{ designer.username }})</option>
                </select>
              </div>
              <button type="button" (click)="saveDesignerAssignment()" class="w-full py-2.5 bg-sky-600 hover:bg-sky-500 font-bold text-xs text-white rounded-xl">
                Save Designer Assignment
              </button>
            </div>
          </div>

          <div *ngIf="canAssignOperators()" class="p-6 rounded-2xl glass-panel shadow-sm border border-emerald-500/20 space-y-4">
            <h3 class="font-bold text-sm text-slate-200 border-b border-slate-800 pb-3">Assign Operators</h3>
            <div class="space-y-3 text-xs">
              <div>
                <label class="block text-slate-400 mb-1">Cutting Operator</label>
                <select [(ngModel)]="assignMachineOperatorId" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
                  <option value="">Select operator...</option>
                  <option *ngFor="let operator of machineOperators()" [value]="operator.id">{{ operator.full_name }} ({{ operator.username }})</option>
                </select>
              </div>
              <div *ngIf="jobCard()?.bending_required">
                <label class="block text-slate-400 mb-1">Bending Operator</label>
                <select [(ngModel)]="assignBendingOperatorId" class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
                  <option value="">Select operator...</option>
                  <option *ngFor="let operator of bendingOperators()" [value]="operator.id">{{ operator.full_name }} ({{ operator.username }})</option>
                </select>
              </div>
              <button type="button" (click)="saveAssignment()" class="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white rounded-xl">
                Save Assignment
              </button>
            </div>
          </div>

          <div class="p-6 rounded-2xl glass-panel shadow-sm border border-white/5 space-y-4">
            <h3 class="font-bold text-sm text-slate-200 border-b border-slate-800 pb-3">Job Card Specifications</h3>
            
            <div class="space-y-3 text-xs text-slate-400">
              <div class="flex justify-between border-b border-slate-800/40 pb-2"><span>Client:</span><span class="font-semibold text-slate-100">{{ jobCard()?.customer?.company_name }}</span></div>
              <div class="flex justify-between border-b border-slate-800/40 pb-2"><span>Drawing Name:</span><span class="font-semibold text-slate-100 font-mono">{{ jobCard()?.drawing?.filename || 'N/A' }}</span></div>
              <div class="flex justify-between border-b border-slate-800/40 pb-2"><span>Programmer:</span><span class="font-semibold text-slate-100">{{ jobCard()?.programmer_name || 'N/A' }}</span></div>
              <div class="flex justify-between border-b border-slate-800/40 pb-2"><span>Material Type:</span><span class="font-semibold text-slate-100">{{ jobCard()?.material_name }}</span></div>
              <div class="flex justify-between border-b border-slate-800/40 pb-2"><span>Thickness:</span><span class="font-semibold text-slate-100">{{ jobCard()?.thickness_mm }} mm</span></div>
              <div class="flex justify-between border-b border-slate-800/40 pb-2"><span>Assist Gas:</span><span class="font-semibold text-slate-100">{{ jobCard()?.gas_type }}</span></div>
              <div class="flex justify-between border-b border-slate-800/40 pb-2"><span>Machine Operator:</span><span class="font-semibold text-slate-100">{{ jobCard()?.machineOperatorUser?.full_name || jobCard()?.machine_operator || 'Unassigned' }}</span></div>
              <div class="flex justify-between border-b border-slate-800/40 pb-2"><span>Bending Operator:</span><span class="font-semibold text-slate-100">{{ jobCard()?.bending_required ? (jobCard()?.bendingOperatorUser?.full_name || jobCard()?.bending_operator || 'Unassigned') : 'No Bending' }}</span></div>
            </div>
          </div>

          <!-- Billing action panel -->
          <div *ngIf="canManageInvoicing() && (jobCard()?.status === 'Invoicing' || jobCard()?.status === 'Dispatch' || jobCard()?.status === 'Completed')" 
               class="p-6 rounded-2xl glass-panel shadow-sm border border-white/5 space-y-4">
            <h3 class="font-bold text-sm text-slate-200 border-b border-slate-800 pb-3 flex items-center gap-2">
              <span>🧾</span> Generate Finance Invoice
            </h3>
            
            <form (ngSubmit)="generateInvoice()" class="space-y-4 text-xs">
              <div>
                <label class="block text-slate-400 mb-1">Subtotal Amount (₹)</label>
                <input type="number" [(ngModel)]="invoiceSubtotal" name="invoiceSubtotal" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none">
              </div>
              <div>
                <label class="block text-slate-400 mb-1">Invoice Type</label>
                <select [(ngModel)]="invoiceType" name="invoiceType" required class="w-full p-2.5 rounded-lg bg-zinc-900 border border-white/10 outline-none text-slate-300">
                  <option value="Tax Invoice">Tax Invoice (18% GST)</option>
                  <option value="Proforma Invoice">Proforma Invoice</option>
                  <option value="Delivery Challan">Delivery Challan</option>
                </select>
              </div>

              <button type="submit" class="w-full py-3 bg-emerald-600 hover:bg-emerald-500 font-bold rounded-xl text-white shadow-md transition-all">
                Issue Invoice
              </button>
            </form>
          </div>
        </div>

      </div>

      <!-- PRINTABLE JOB CARD VIEW (MATCHES PAPER HINDUSTAN LASER PRINT DOCUMENT) -->
      <div *ngIf="activeView() === 'print'" class="p-6 rounded-2xl glass-panel shadow-sm space-y-6">
        
        <div class="no-print flex justify-end gap-3 pb-3 border-b border-slate-800">
          <button (click)="printDocument()" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white rounded-xl shadow-md transition-all flex items-center gap-2">
            <span>🖨️</span> Print A4 Sheet
          </button>
        </div>

        <!-- PRINT FRAME CONTAINER -->
        <div class="print-container bg-white text-black p-8 border border-slate-300 font-sans mx-auto max-w-[800px] shadow-sm rounded-lg" id="printableJobCard">
          
          <!-- Document Header -->
          <div class="flex items-center justify-between border border-black p-4 mb-4 text-center">
            <div class="w-20 h-20 border border-black flex flex-col items-center justify-center font-bold text-sm leading-tight">
              <span>HL</span>
              <span class="text-[9px] uppercase tracking-tighter">HINDUSTAN</span>
            </div>
            <div class="flex-1 px-4">
              <h1 class="text-xl font-bold tracking-wider leading-none">HINDUSTAN LASER</h1>
              <p class="text-[10px] leading-relaxed mt-1 font-medium">
                Sr. No. 24, Pasalkar Ind. Estate, Near Nanded City technical Office,<br>
                Nanded, Pune - 411068. Call : Design Dept. - 9588428696<br>
                Email : hindustanlaser7&#64;gmail.com Web: www.hindustanlaser.com
              </p>
            </div>
          </div>

          <!-- Document Title Banner -->
          <div class="text-center font-bold border-x border-b border-black py-2.5 uppercase tracking-widest text-sm bg-slate-100">
            JOB CARD - CUTTING & BENDING
          </div>

          <!-- Metadata Grid -->
          <div class="grid grid-cols-2 border-x border-b border-black text-xs">
            <div class="p-3 border-r border-black flex gap-2">
              <span class="font-bold">Job Card No:</span>
              <span class="font-semibold">{{ jobCard()?.job_number }}</span>
            </div>
            <div class="p-3 flex gap-2">
              <span class="font-bold">Date:</span>
              <span>{{ jobCard()?.billing_date || 'N/A' }}</span>
            </div>
          </div>

          <div class="border-x border-b border-black p-3 text-xs flex gap-2">
            <span class="font-bold">Company Name:</span>
            <span>{{ jobCard()?.customer?.company_name }}</span>
          </div>

          <div class="grid grid-cols-2 border-x border-b border-black text-xs">
            <div class="p-3 border-r border-black flex gap-2">
              <span class="font-bold">Customer Name:</span>
              <span>{{ jobCard()?.customer?.name }}</span>
            </div>
            <div class="p-3 flex gap-2">
              <span class="font-bold">Mo:</span>
              <span>{{ jobCard()?.customer?.mobile }}</span>
            </div>
          </div>

          <div class="grid grid-cols-2 border-x border-b border-black text-xs">
            <div class="p-3 border-r border-black flex gap-4">
              <span class="font-bold">Machine No:</span>
              <div class="flex gap-2">
                <span class="px-2 border border-black font-bold" [ngClass]="{'bg-black text-white': jobCard()?.machine_no === 1}">1</span>
                <span class="px-2 border border-black font-bold" [ngClass]="{'bg-black text-white': jobCard()?.machine_no === 2}">2</span>
              </div>
            </div>
            <div class="p-3 flex gap-2">
              <span class="font-bold">Machine Operator:</span>
              <span>{{ jobCard()?.machine_operator || 'N/A' }}</span>
            </div>
          </div>

          <!-- Job Specifications Table (Hindustan Laser style) -->
          <div class="grid grid-cols-2 border-x border-b border-black text-xs">
            
            <!-- Left Specifications Column -->
            <div class="border-r border-black">
              <div class="bg-slate-100 text-center font-bold border-b border-black py-1.5 uppercase text-[10px]">JOB SPECIFICATION</div>
              <div class="grid grid-cols-2 border-b border-black">
                <div class="p-2 border-r border-black font-bold">Programmer Name</div>
                <div class="p-2">{{ jobCard()?.programmer_name || 'N/A' }}</div>
              </div>
              <div class="grid grid-cols-2 border-b border-black">
                <div class="p-2 border-r border-black font-bold">Auto Card Drawing by Customer</div>
                <div class="p-2 font-bold">{{ jobCard()?.auto_card_drawing ? 'Yes' : 'No' }}</div>
              </div>
              <div class="grid grid-cols-2 border-b border-black">
                <div class="p-2 border-r border-black font-bold">With Material</div>
                <div class="p-2 font-bold">{{ jobCard()?.with_material ? 'Yes' : 'No' }}</div>
              </div>
              <div class="grid grid-cols-2 border-b border-black">
                <div class="p-2 border-r border-black font-bold">Material</div>
                <div class="p-2">{{ jobCard()?.material_name }}</div>
              </div>
              <div class="grid grid-cols-2 border-b border-black">
                <div class="p-2 border-r border-black font-bold">Job Thickness in mm</div>
                <div class="p-2 font-bold">{{ jobCard()?.thickness_mm }} mm</div>
              </div>
              <div class="grid grid-cols-2">
                <div class="p-2 border-r border-black font-bold">Gas</div>
                <div class="p-2">{{ jobCard()?.gas_type }}</div>
              </div>
            </div>

            <!-- Right Bending Specifications Column -->
            <div>
              <div class="bg-slate-100 text-center font-bold border-b border-black py-1.5 uppercase text-[10px]">Bending Details</div>
              <div class="grid grid-cols-2 border-b border-black">
                <div class="p-2 border-r border-black font-bold">Bending Stage</div>
                <div class="p-2">{{ jobCard()?.bending_required ? 'Yes' : 'No' }}</div>
              </div>
              <div class="grid grid-cols-2 border-b border-black">
                <div class="p-2 border-r border-black font-bold">Ben. Drawing Attached</div>
                <div class="p-2">{{ jobCard()?.bending_drawing_attached ? 'Yes' : 'No' }}</div>
              </div>
              <div class="grid grid-cols-2 border-b border-black">
                <div class="p-2 border-r border-black font-bold">Operator Name</div>
                <div class="p-2">{{ jobCard()?.bending_operator || 'N/A' }}</div>
              </div>
              <div class="grid grid-cols-2">
                <div class="p-2 border-r border-black font-bold">Date of Dispatch</div>
                <div class="p-2">{{ jobCard()?.date_of_dispatch || 'N/A' }}</div>
              </div>
            </div>

          </div>

          <!-- After Cutting Process Checklist Table -->
          <div class="border-x border-b border-black text-xs">
            <div class="bg-slate-100 text-center font-bold border-b border-black py-1.5 uppercase text-[10px]">AFTER CUTTING PROCESS</div>
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="border-b border-black bg-slate-50 font-bold">
                  <th class="py-2 px-3 border-r border-black">PARTICULAR</th>
                  <th class="py-2 px-3 border-r border-black text-center">REQUIRED QTY.</th>
                  <th class="py-2 px-3 border-r border-black text-center">ACTUAL QTY.</th>
                  <th class="py-2 px-3">REMARK</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let proc of processes()" class="border-b border-black last:border-b-0">
                  <td class="py-2 px-3 border-r border-black font-bold">{{ proc.particular }}</td>
                  <td class="py-2 px-3 border-r border-black text-center font-semibold">{{ proc.required_qty }}</td>
                  <td class="py-2 px-3 border-r border-black text-center font-bold">{{ proc.actual_qty }}</td>
                  <td class="py-2 px-3 text-slate-700 italic">{{ proc.remark || '---' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <!-- Signatures row -->
          <div class="grid grid-cols-3 border-x border-b border-black text-[10px] text-center pt-8 pb-3 font-semibold">
            <div class="px-2">
              <div class="border-t border-black w-3/4 mx-auto pt-1 mt-4">E-mail & Drawing read,<br>checked Properly</div>
            </div>
            <div class="px-2">
              <div class="border-t border-black w-3/4 mx-auto pt-1 mt-4">Inspecte By</div>
            </div>
            <div class="px-2">
              <div class="border-t border-black w-3/4 mx-auto pt-1 mt-4">Approved By</div>
            </div>
          </div>

          <!-- References for Billing Purpose -->
          <div class="border-x border-b border-black text-xs">
            <div class="bg-slate-100 text-center font-bold border-b border-black py-1.5 uppercase text-[10px]">REFERENCES FOR BILLING PURPOSE</div>
            <div class="grid grid-cols-2 border-b border-black">
              <div class="p-2.5 border-r border-black flex justify-between">
                <span class="font-bold">Customer Challan No:</span>
                <span>{{ jobCard()?.customer_challan_no || 'N/A' }}</span>
              </div>
              <div class="p-2.5 flex justify-between">
                <span class="font-bold">Our Bill & Challan:</span>
                <span>{{ jobCard()?.our_bill_challan || 'N/A' }}</span>
              </div>
            </div>
            <div class="grid grid-cols-2">
              <div class="p-2.5 border-r border-black flex justify-between">
                <span class="font-bold">Customer Po No:</span>
                <span>{{ jobCard()?.customer_po_no || 'N/A' }}</span>
              </div>
              <div class="p-2.5 flex justify-between">
                <span class="font-bold">Date:</span>
                <span>{{ jobCard()?.billing_date || 'N/A' }}</span>
              </div>
            </div>
          </div>

          <p class="text-[10px] text-center font-bold italic mt-3 text-slate-800">
            Please check the JOB CARD & give us APPROVAL for Cutting.
          </p>

        </div>

      </div>

    </div>
  `
})
export class JobCardDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  jobCard = signal<any | null>(null);
  processes = signal<any[]>([]);
  machineOperators = signal<any[]>([]);
  bendingOperators = signal<any[]>([]);
  designers = signal<any[]>([]);
  activeView = signal<string>('workbench');

  assignMachineOperatorId: number | '' = '';
  assignBendingOperatorId: number | '' = '';
  assignDesignerId: number | '' = '';

  // Workbench progress variables
  workbenchStatus = 'Pending';

  // Invoice variables
  invoiceSubtotal = 0;
  invoiceType = 'Tax Invoice';

  // Nesting Report Form Variables
  nestPlateNum = '';
  nestSheetSize = '2000 x 1000';
  nestCuttingSize = '102.000 x 121.446';
  nestNumSheets = 1;
  nestUtilRate = 82.5;
  nestScrapRate = 17.5;
  nestCutLength = 0.508;
  nestPunchNum = 4;
  nestSheetPrice = 1850.000;
  nestCuttingPrice = 25.400;
  nestPunchPrice = 4.000;

  parsedNestingParts() {
    const report = this.jobCard()?.productionReport;
    if (!report || !report.nesting_layout_data) return [];
    try {
      return JSON.parse(report.nesting_layout_data);
    } catch {
      return [];
    }
  }

  ngOnInit() {
    const viewParam = this.route.snapshot.queryParamMap.get('view');
    if (viewParam === 'print' || viewParam === 'workbench') {
      this.activeView.set(viewParam);
    }
    this.loadJobCard();
    this.loadOperators();
  }

  canAssignOperators(): boolean {
    return this.auth.hasPermission('jobcards.assign');
  }

  canAssignDesigner(): boolean {
    return this.auth.hasPermission('jobcards.view_all') && this.auth.hasPermission('jobcards.assign');
  }

  canManageInvoicing(): boolean {
    return this.auth.hasPermission('production.invoicing.manage');
  }

  loadOperators(): void {
    if (this.canAssignDesigner()) {
      this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'designer' }).subscribe({
        next: (res) => this.designers.set(res.operators || []),
        error: () => this.notification.error('Failed to load designers.'),
      });
    }

    if (!this.canAssignOperators()) {
      return;
    }

    this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'machine' }).subscribe({
      next: (res) => this.machineOperators.set(res.operators || []),
      error: () => this.notification.error('Failed to load cutting operators.'),
    });

    this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'bending' }).subscribe({
      next: (res) => this.bendingOperators.set(res.operators || []),
      error: () => this.notification.error('Failed to load bending operators.'),
    });
  }

  loadJobCard() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.api.get<any>(`job-cards/${id}`).subscribe({
      next: res => {
        this.jobCard.set(res);
        this.processes.set(res.processes || []);
        this.workbenchStatus = res.status;
        this.invoiceSubtotal = res.thickness_mm * 1200;
        this.assignMachineOperatorId = res.machine_operator_id || '';
        this.assignBendingOperatorId = res.bending_operator_id || '';
        this.assignDesignerId = res.programmer_user_id || '';
      },
      error: () => this.notification.error('Failed to load Job Card details.')
    });
  }

  saveProgress() {
    const payload = {
      processes: this.processes().map(p => ({
        id: p.id,
        actual_qty: p.actual_qty,
        remark: p.remark
      })),
      status: this.workbenchStatus
    };

    this.api.put<any>(`job-cards/${this.jobCard().id}/process`, payload).subscribe({
      next: res => {
        this.notification.success('Workbench progress saved successfully!');
        this.jobCard.set(res);
        this.processes.set(res.processes || []);
      },
      error: () => this.notification.error('Error saving progress.')
    });
  }

  submitNestingReport() {
    // Generate Mock coordinates to draw 1 sheet and 3 nested circles
    const nestingData = [
      { type: 'plate', x: 0, y: 0, w: 600, h: 400 },
      { type: 'circle', cx: 150, cy: 150, r: 45, label: 'Bracket #1' },
      { type: 'circle', cx: 350, cy: 100, r: 35, label: 'Bracket #2' },
      { type: 'circle', cx: 350, cy: 280, r: 40, label: 'Bracket #3' }
    ];

    // Auto-calculate remaining price details
    const total_price = this.nestSheetPrice + (this.nestCutLength * this.nestCuttingPrice) + (this.nestPunchNum * this.nestPunchPrice);

    const payload = {
      job_card_id: this.jobCard().id,
      build_time: new Date(),
      trade_name: 'HINDUSTAN LASER',
      job_num: this.jobCard().job_number,
      client_name: this.jobCard().customer?.company_name,
      plate_num: this.nestPlateNum || 'Parsed Layout',
      material_name: this.jobCard().material_name,
      thickness: `${this.jobCard().thickness_mm}mm`,
      sheet_size: this.nestSheetSize,
      cutting_size: this.nestCuttingSize,
      num_of_sheets: this.nestNumSheets,
      utilization_rate: this.nestUtilRate,
      scrap_rate: this.nestScrapRate,
      waste_weight_kg: 5.420,
      cut_length_m: this.nestCutLength,
      cutting_time_seconds: 10,
      punch_num: this.nestPunchNum,
      punch_time_seconds: 2,
      total_time_seconds: 16,
      sheet_price: this.nestSheetPrice,
      cutting_price: this.nestCuttingPrice * this.nestCutLength,
      working_price: 3.550,
      punch_price: this.nestPunchPrice * this.nestPunchNum,
      total_price,
      nesting_layout_data: nestingData
    };

    this.api.post<any>('production-reports', payload).subscribe({
      next: () => {
        this.notification.success('CNC Nesting Production Report published successfully!');
        this.loadJobCard(); // Reload details
      },
      error: () => this.notification.error('Failed to publish Nesting Report.')
    });
  }

  generateInvoice() {
    if (this.invoiceSubtotal <= 0) {
      this.notification.error('Invoice subtotal must be greater than zero.');
      return;
    }

    const payload = {
      job_card_id: this.jobCard().id,
      customer_id: this.jobCard().customer_id,
      invoice_type: this.invoiceType,
      subtotal: this.invoiceSubtotal
    };

    this.api.post<any>('invoices', payload).subscribe({
      next: () => {
        this.notification.success('Invoice issued successfully!');
        this.loadJobCard();
      },
      error: () => this.notification.error('Invoice generation failed.')
    });
  }

  printDocument() {
    window.print();
  }

  saveDesignerAssignment() {
    const job = this.jobCard();
    if (!job?.id) return;

    if (!this.assignDesignerId) {
      this.notification.error('Please select a designer.');
      return;
    }

    this.api.put<any>(`job-cards/${job.id}/assign`, {
      programmer_user_id: Number(this.assignDesignerId),
    }).subscribe({
      next: () => {
        this.notification.success('Designer assigned successfully.');
        this.loadJobCard();
      },
      error: (err) => this.notification.error(err?.error?.error || 'Failed to assign designer.'),
    });
  }

  saveAssignment() {
    const job = this.jobCard();
    if (!job?.id) return;

    if (!this.assignMachineOperatorId) {
      this.notification.error('Please select a machine operator.');
      return;
    }

    const payload: { machine_operator_id: number; bending_operator_id?: number | null } = {
      machine_operator_id: Number(this.assignMachineOperatorId),
    };

    if (job.bending_required && this.assignBendingOperatorId) {
      payload.bending_operator_id = Number(this.assignBendingOperatorId);
    }

    this.api.put<any>(`job-cards/${job.id}/assign`, payload).subscribe({
      next: () => {
        this.notification.success('Operators assigned successfully.');
        this.loadJobCard();
      },
      error: (err) => this.notification.error(err?.error?.error || 'Failed to assign operators.'),
    });
  }

  goBack() {
    this.router.navigate(['/job-cards']);
  }
}
