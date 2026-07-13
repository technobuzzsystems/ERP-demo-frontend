import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  tone?: 'danger' | 'primary';
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title class="!text-base !font-bold !text-slate-900 dark:!text-slate-100">{{ data.title }}</h2>
    <mat-dialog-content class="!text-sm !text-slate-500 dark:!text-slate-400">{{ data.message }}</mat-dialog-content>
    <mat-dialog-actions align="end" class="!gap-2">
      <button mat-button class="!text-slate-500 dark:!text-slate-400" (click)="close(false)">
        {{ data.cancelText || 'Cancel' }}
      </button>
      <button
        mat-flat-button
        [color]="data.tone === 'danger' ? 'warn' : 'primary'"
        (click)="close(true)"
      >
        {{ data.confirmText || 'Confirm' }}
      </button>
    </mat-dialog-actions>
  `,
})
export class ConfirmDialogComponent {
  readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<ConfirmDialogComponent, boolean>);

  close(result: boolean) {
    this.dialogRef.close(result);
  }
}
