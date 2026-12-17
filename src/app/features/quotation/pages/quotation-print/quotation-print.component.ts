import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NotificationService } from '../../../../core/services/notification.service';
import { Quotation, QuotationService } from '../../quotation.service';

@Component({
  selector: 'app-quotation-print',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="print-page-wrapper">
      <div class="no-print top-actions">
        <a routerLink="/quotations" class="action-link">← Back to Quotations</a>
        <div class="action-buttons">
          <a *ngIf="quote() as current" [routerLink]="['/quotations', current.id, 'edit']"
             class="btn-edit">Edit</a>
          <button type="button" (click)="print()"
                  class="btn-print">Print / Save PDF</button>
        </div>
      </div>

      <article *ngIf="quote() as current" class="quote-sheet">
        <table class="sheet">
          <colgroup>
            <col class="c-sr">
            <col class="c-part">
            <col class="c-qty">
            <col class="c-rate">
            <col class="c-amt">
          </colgroup>
          <tr>
            <td colspan="5" class="head">
              <div class="company">HINDUSTAN ENGINEERING SERVICES</div>
              <div>SR NO.132/2 DALVIWADI, OPP.LINE OF HANUMAN MANDIR</div>
              <div>SINHGAD ROAD, NANDED PHATA PUNE-411041</div>
              <div>E-mail: hindustanlaser7&#64;gmail.com</div>
              <div>GST NO.27ADSPH2627P2ZV</div>
              <div>Mob No.9822326514</div>
            </td>
          </tr>
          <tr>
            <td colspan="5" class="title">QUOTATION</td>
          </tr>
          <tr>
            <td colspan="2" rowspan="3" class="customer">
              <strong>{{ current.customer_name }}</strong>
              <div class="pre">{{ current.customer_address }}</div>
            </td>
            <td colspan="2" class="label">QUOTATION NO</td>
            <td class="meta-value">{{ current.quotation_number }}</td>
          </tr>
          <tr>
            <td colspan="2" class="label">DATE</td>
            <td class="meta-value">{{ formatDate(current.quotation_date) }}</td>
          </tr>
          <tr>
            <td colspan="2" class="label">PAYMENT TERMS</td>
            <td class="meta-value">{{ current.payment_terms }}</td>
          </tr>
          <tr class="cols">
            <th>SR NO.</th>
            <th>PARTICULAR</th>
            <th>QTY</th>
            <th>RATE</th>
            <th>AMOUNT</th>
          </tr>
          <tr *ngFor="let item of current.items">
            <td class="center">{{ item.sr_no }}</td>
            <td class="pre particular">{{ item.particular }}</td>
            <td class="center">{{ item.quantity | number:'1.0-2' }} {{ item.unit }}</td>
            <td class="num">{{ item.rate | number:'1.2-2' }}</td>
            <td class="num">{{ item.amount | number:'1.2-2' }}</td>
          </tr>
          <tr class="foot-row">
            <td colspan="2" class="terms">
              <p *ngIf="current.notes" class="note">* {{ current.notes }}</p>
              <p class="terms-title">Terms and Conditions:</p>
              <div class="pre">{{ current.terms_and_conditions }}</div>
            </td>
            <td colspan="3" class="totals-wrap">
              <table class="totals">
                <colgroup>
                  <col class="t-label">
                  <col class="t-value">
                  <col class="t-extra">
                  <col class="t-extra-value">
                </colgroup>
                <tr>
                  <td class="label" colspan="3">TOTAL AMOUNT</td>
                  <td class="num">{{ current.taxable_amount | number:'1.2-2' }}</td>
                </tr>
                <tr *ngIf="!current.igst_amount">
                  <td class="label">SGST 9%</td>
                  <td class="num">{{ current.sgst_amount | number:'1.2-2' }}</td>
                  <td class="label">EXTRA</td>
                  <td class="num">{{ current.extra_amount | number:'1.2-2' }}</td>
                </tr>
                <tr *ngIf="!current.igst_amount">
                  <td class="label">CGST 9%</td>
                  <td class="num">{{ current.cgst_amount | number:'1.2-2' }}</td>
                  <td></td>
                  <td></td>
                </tr>
                <tr *ngIf="current.igst_amount">
                  <td class="label">IGST 18%</td>
                  <td class="num">{{ current.igst_amount | number:'1.2-2' }}</td>
                  <td class="label">EXTRA</td>
                  <td class="num">{{ current.extra_amount | number:'1.2-2' }}</td>
                </tr>
                <tr>
                  <td class="label">R/O</td>
                  <td class="num">{{ current.round_off | number:'1.2-2' }}</td>
                  <td></td>
                  <td></td>
                </tr>
                <tr>
                  <td class="label grand" colspan="3">GRAND TOTAL</td>
                  <td class="num grand">{{ current.grand_total | number:'1.2-2' }}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td colspan="5" class="sign">FOR HINDUSTAN ENGINEERING SERVICES</td>
          </tr>
        </table>

        <div class="page-footer">1/1</div>
      </article>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      min-height: 100vh;
      background: #ffffff;
    }
    .print-page-wrapper {
      min-height: 100vh;
      background: #ffffff;
      padding: 14px 20px 28px;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .top-actions {
      width: 210mm;
      max-width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }
    .action-link {
      font-size: 12px;
      font-weight: 600;
      color: #047857;
      text-decoration: none;
    }
    .action-link:hover {
      text-decoration: underline;
    }
    .action-buttons {
      display: flex;
      gap: 8px;
    }
    .btn-edit {
      padding: 7px 14px;
      border-radius: 10px;
      border: 1px solid #e5e7eb;
      font-size: 12px;
      font-weight: 700;
      color: #1f2937;
      text-decoration: none;
      background: #fff;
    }
    .btn-print {
      padding: 7px 14px;
      border-radius: 10px;
      background: #059669;
      color: #fff;
      font-size: 12px;
      font-weight: 700;
      border: none;
      cursor: pointer;
    }
    .quote-sheet {
      width: 210mm;
      min-height: 280mm;
      max-width: 100%;
      margin: 0 auto;
      background: #fff;
      color: #000;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 12px;
      line-height: 1.35;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .sheet { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .c-sr { width: 8%; }
    .c-part { width: 46%; }
    .c-qty { width: 14%; }
    .c-rate { width: 16%; }
    .c-amt { width: 16%; }
    .sheet th, .sheet td { border: 1px solid #000; padding: 5px 6px; vertical-align: top; }
    .head { text-align: center; padding: 8px 8px 6px; }
    .company { font-size: 16px; font-weight: 700; letter-spacing: 0.4px; margin-bottom: 2px; }
    .head div { font-size: 11px; line-height: 1.35; }
    .title { text-align: center; font-weight: 700; letter-spacing: 1.5px; font-size: 13px; padding: 5px; }
    .customer strong { display: block; font-size: 13px; margin-bottom: 2px; }
    .label { font-weight: 700; white-space: nowrap; vertical-align: middle; }
    .meta-value { vertical-align: middle; word-break: break-word; }
    .cols th { text-align: center; font-weight: 700; vertical-align: middle; padding: 4px 6px; }
    .particular { word-break: break-word; }
    .num { text-align: right; white-space: nowrap; vertical-align: top; }
    .center { text-align: center; white-space: nowrap; vertical-align: top; }
    .pre { white-space: pre-wrap; }
    .foot-row { break-inside: avoid; page-break-inside: avoid; }
    .terms { padding: 6px 8px; }
    .terms-title { font-weight: 700; margin: 6px 0 2px; }
    .note { margin: 0 0 4px; }
    .totals-wrap { padding: 4px !important; vertical-align: top; }
    .totals { width: 100%; border-collapse: collapse; table-layout: fixed; border: 1px solid #000; }
    .t-label { width: 30%; }
    .t-value { width: 26%; }
    .t-extra { width: 18%; }
    .t-extra-value { width: 26%; }
    .totals td { border: 1px solid #000; padding: 5px 6px; }
    .grand { font-weight: 700; }
    .sign { text-align: right; font-weight: 700; letter-spacing: 0.3px; padding: 8px 8px 6px; vertical-align: bottom; }
    .page-footer {
      text-align: right;
      font-size: 11px;
      color: #000;
      margin-top: auto;
      padding-top: 24px;
    }
    @media print {
      :host, .print-page-wrapper, .quote-sheet {
        height: auto !important;
        min-height: 282mm !important;
        padding: 0 !important;
        margin: 0 !important;
      }
      .quote-sheet { width: 100% !important; max-width: none !important; }
      .sheet th, .sheet td, .totals td { padding: 4px 6px !important; }
      .sign { padding: 8px 8px 6px !important; }
    }
  `],
})
export class QuotationPrintComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly quotationsApi = inject(QuotationService);
  private readonly notification = inject(NotificationService);

  quote = signal<Quotation | null>(null);

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    const autoPrint = this.route.snapshot.queryParamMap.get('autoPrint') === '1';
    this.quotationsApi.get(id).subscribe({
      next: (quotation) => {
        this.quote.set(quotation);
        if (autoPrint) {
          setTimeout(() => window.print(), 250);
        }
      },
      error: () => this.notification.error('Quotation not found.'),
    });
  }

  formatDate(value: string) {
    const [year, month, day] = String(value || '').split('-');
    if (!year || !month || !day) return value;
    return `${day}/${month}/${year}`;
  }

  print() {
    window.print();
  }
}
