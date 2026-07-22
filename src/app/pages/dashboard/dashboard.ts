import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { PROCUREMENT_PERMISSIONS, canAccessJobCardRegister, isDesignerRole, hasOperationalPermissions } from '../../core/constants/role.constants';
import { extractListItems } from '../../core/utils/api-response.helper';
import { Router, RouterLink } from '@angular/router';
import { DesignerDashboardComponent } from './designer-dashboard';
import { OperatorDashboardComponent } from './operator-dashboard';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, DesignerDashboardComponent, OperatorDashboardComponent],
  template: `
    @if (isDesigner()) {
      <app-designer-dashboard></app-designer-dashboard>
    } @else if (isOperator()) {
      <app-operator-dashboard></app-operator-dashboard>
    } @else {
      <!-- Minimal Admin/Fallback Dashboard -->
      <div class="space-y-6">
        <header class="bg-white rounded-[24px] border border-gray-200 p-6 shadow-sm flex justify-between items-center">
          <div>
            <h2 class="text-2xl font-bold text-gray-900 capitalize">Welcome, {{ currentUser()?.username || 'User' }}</h2>
            <p class="text-gray-500 font-medium mt-1">{{ currentUser()?.role || 'Admin' }}</p>
          </div>
        </header>

        @if (getAuthorizedQuickLinks().length > 0) {
          <section class="space-y-4">
              <h3 class="font-bold text-gray-900">Quick Access Modules</h3>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  @for (link of getAuthorizedQuickLinks(); track link.route) {
                      <a [routerLink]="link.route" class="group bg-white p-5 rounded-[18px] border border-gray-200 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex items-center gap-4 cursor-pointer">
                          <div class="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border" [ngClass]="[link.color, link.border]">
                              <span class="material-symbols-outlined text-[24px]">{{ link.icon }}</span>
                          </div>
                          <div>
                              <h4 class="font-bold text-gray-900 group-hover:text-primary transition-colors">{{ link.name }}</h4>
                              <p class="text-[11px] text-gray-500 mt-0.5 tracking-wide uppercase">Manage</p>
                          </div>
                      </a>
                  }
              </div>
          </section>
        }
      </div>
    }
  `
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  get currentUser() {
    return this.auth.currentUser;
  }

  hasPermission(code: string): boolean {
    return this.auth.hasPermission(code);
  }

  hasAnyPermission(...codes: string[]): boolean {
    return this.auth.hasAnyPermission(...codes);
  }

  isDesigner() {
    return isDesignerRole(this.auth);
  }

  isOperator(): boolean {
    return hasOperationalPermissions(this.auth);
  }

  getAuthorizedQuickLinks() {
    const links = [];
    if (this.auth.hasPermission('inquiries.view')) {
      links.push({ name: 'Inquiries', icon: 'assignment', route: '/inquiries', color: 'text-blue-600 bg-blue-50', border: 'border-blue-100' });
    }
    if (this.auth.hasPermission('customers.view')) {
      links.push({ name: 'Customers', icon: 'people', route: '/customers', color: 'text-emerald-600 bg-emerald-50', border: 'border-emerald-100' });
    }
    if (this.canAccessJobCards()) {
      links.push({ name: 'Job Cards', icon: 'receipt_long', route: '/job-cards', color: 'text-purple-600 bg-purple-50', border: 'border-purple-100' });
    }
    if (this.auth.hasPermission('machines.view')) {
      links.push({ name: 'Machines', icon: 'precision_manufacturing', route: '/machines', color: 'text-slate-600 bg-slate-50', border: 'border-slate-200' });
    }
    if (this.canManageVendors()) {
      links.push({ name: 'Vendors', icon: 'store', route: '/vendors', color: 'text-amber-600 bg-amber-50', border: 'border-amber-100' });
    }
    if (this.canAccessProcurement()) {
      links.push({ name: 'Purchase Orders', icon: 'shopping_cart', route: '/purchase-orders', color: 'text-orange-600 bg-orange-50', border: 'border-orange-100' });
    }
    return links;
  }

  canAccessProcurement(): boolean {
    return this.auth.hasAnyPermission(...PROCUREMENT_PERMISSIONS);
  }

  canAccessJobCards(): boolean {
    return canAccessJobCardRegister(this.auth);
  }

  canManageVendors(): boolean {
    return this.auth.hasPermission('vendors.view');
  }

  ngOnInit() {
    // No longer need to load global stats or machines here because they are
    // handled by specific role dashboards.
  }
}
