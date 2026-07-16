import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { filter, Subscription } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';

import { PRODUCTION_STAGES } from '../../../features/production/constants/production-stages.config';
import { CUTTING_PRODUCTION_MENU } from '../../../features/cutting-workflow/constants/cutting-workflow.config';
import { CUTTING_QC_PRODUCTION_MENU } from '../../../features/cutting-qc-workflow/constants/cutting-qc-workflow.config';
import { BENDING_PRODUCTION_MENU } from '../../../features/bending-workflow/constants/bending-workflow.config';
import { BENDING_QC_PRODUCTION_MENU } from '../../../features/bending-qc-workflow/constants/bending-qc-workflow.config';
import { DISPATCH_PRODUCTION_MENU } from '../../../features/dispatch-workflow/constants/dispatch-workflow.config';
import { INVOICING_PRODUCTION_MENU } from '../../../features/invoicing-workflow/constants/invoicing-workflow.config';
import { JOB_CARD_REGISTER_PERMISSION } from '../../../core/constants/role.constants';

interface MenuItem {
  label: string;
  path?: string;
  icon: string;
  iconClass: string;
  exact?: boolean;
  permission?: string | string[];
  children?: MenuItem[];
}

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="min-h-screen flex bg-[#FAFAFA] text-gray-900 font-sans font-[Inter]">
      
      <!-- Clean White Sidebar -->
      <aside [class.translate-x-0]="sidebarOpen()" [class.-translate-x-full]="!sidebarOpen()"
             class="fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 shadow-[4px_0_24px_rgba(0,0,0,0.02)] transition-transform duration-300 md:translate-x-0 flex flex-col overflow-hidden">
        
        <!-- Sidebar Logo -->
        <div class="p-6 border-b border-gray-100 flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-[#10B981] to-[#059669] flex items-center justify-center text-white font-bold text-xl shadow-[0_4px_12px_rgba(16,185,129,0.3)] border border-[#10B981]/20">
            HL
          </div>
          <div>
            <h1 class="font-bold tracking-tight text-lg text-gray-900">Hindustan ERP</h1>
            <p class="text-[10px] font-bold tracking-widest text-[#10B981] uppercase">Enterprise</p>
          </div>
        </div>

        <!-- Navigation Menu -->
        <nav class="flex-1 min-h-0 px-3 py-4 space-y-1 overflow-y-auto overscroll-contain custom-scrollbar">
          <ng-container *ngFor="let item of menuItems()">
            <!-- Collapsible group -->
            <div *ngIf="item.children; else flatLink">
              <button type="button"
                      (click)="toggleGroup(item.label)"
                      [class.bg-[#10B981]/10]="isGroupActive(item)"
                      [class.text-[#10B981]]="isGroupActive(item)"
                      [class.font-semibold]="isGroupActive(item)"
                      class="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[10px] text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all duration-200 font-medium text-sm group">
                <span class="flex items-center gap-2.5 min-w-0 flex-1">
                  <span class="text-base shrink-0 transition-transform group-hover:scale-110" [ngClass]="item.iconClass">{{ item.icon }}</span>
                  <span class="truncate whitespace-nowrap">{{ item.label }}</span>
                </span>
                <span class="text-xs shrink-0 transition-transform duration-200"
                      [class.rotate-90]="isGroupExpanded(item.label)">›</span>
              </button>
              <div *ngIf="isGroupExpanded(item.label)" class="ml-3 mt-1 space-y-0.5 border-l-2 border-gray-100 pl-2">
                <a *ngFor="let child of item.children"
                   [routerLink]="child.path"
                   (click)="closeMobileSidebar()"
                   routerLinkActive="bg-[#10B981]/10 text-[#10B981] font-semibold"
                   [routerLinkActiveOptions]="{ exact: child.exact ?? false }"
                   class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-gray-500 hover:bg-gray-50 hover:text-gray-900 transition-all duration-200 font-medium text-xs group">
                  <span class="text-sm shrink-0 transition-transform group-hover:scale-110" [ngClass]="child.iconClass">{{ child.icon }}</span>
                  <span class="truncate">{{ child.label }}</span>
                </a>
              </div>
            </div>

            <!-- Flat link -->
            <ng-template #flatLink>
              <a [routerLink]="item.path"
                 (click)="closeMobileSidebar()"
                 routerLinkActive="bg-[#10B981]/10 text-[#10B981] font-semibold"
                 [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
                 class="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all duration-200 font-medium text-sm group">
                <span class="text-base shrink-0 transition-transform group-hover:scale-110" [ngClass]="item.iconClass">{{ item.icon }}</span>
                <span class="truncate whitespace-nowrap">{{ item.label }}</span>
              </a>
            </ng-template>
          </ng-container>
        </nav>

        <!-- Sidebar Footer -->
        <div class="p-4 border-t border-gray-100 bg-gray-50/50">
          <div class="flex items-center gap-3 mb-4">
            <div class="w-10 h-10 rounded-full bg-[#10B981]/10 flex items-center justify-center font-bold text-[#10B981]">
              {{ auth.currentUser()?.username?.[0]?.toUpperCase() }}
            </div>
            <div class="overflow-hidden">
              <h4 class="font-semibold text-xs text-gray-900 truncate">{{ auth.currentUser()?.username }}</h4>
              <p class="text-[10px] text-gray-500 truncate">{{ auth.currentUser()?.role }}</p>
            </div>
          </div>
          <button (click)="logout()" 
                  class="w-full py-2.5 rounded-[10px] border border-gray-200 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-all duration-200 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm text-gray-600">
            <span>🚪</span> Logout
          </button>
        </div>
      </aside>

      <!-- Main Workspace Area -->
      <div class="flex-1 flex flex-col min-w-0 overflow-x-hidden p-4 md:p-6 md:ml-64">
        
        <!-- Header -->
        <header class="w-full flex items-center justify-between mb-6 bg-white py-3.5 px-6 rounded-[16px] shadow-sm border border-gray-100 relative z-20">
          
          <!-- Sidebar Toggle -->
          <button (click)="sidebarOpen.set(!sidebarOpen())" class="md:hidden p-2 rounded-lg hover:bg-gray-50 text-gray-500">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"></path></svg>
          </button>
          
          <!-- Left side header -->
          <div class="hidden md:flex items-center gap-2 text-sm font-medium text-gray-400">
            <span>Technobuzz Systems</span>
            <span>•</span>
            <span class="text-[#10B981] font-semibold flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full bg-[#10B981] animate-pulse"></span>
              Live System
            </span>
          </div>

          <!-- Right side toolbar -->
          <div class="flex items-center gap-4">
            <!-- Notifications -->
            <div class="relative cursor-pointer p-2.5 rounded-xl hover:bg-gray-50 text-gray-400 hover:text-gray-900 transition-colors" title="Notifications">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"></path></svg>
              <span class="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white"></span>
            </div>

            <div class="h-6 w-[1px] bg-gray-200"></div>

            <!-- Profile Info -->
            <div class="flex items-center gap-2.5">
              <span class="px-2.5 py-1 text-[10px] font-bold tracking-wider rounded-lg bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20 uppercase">
                {{ auth.currentUser()?.role }}
              </span>
            </div>
          </div>
        </header>

        <!-- Sub-Route View Outlet -->
        <main class="flex-1">
          <router-outlet></router-outlet>
        </main>
      </div>

      <!-- Backdrop for mobile sidebar -->
      <div *ngIf="sidebarOpen()" (click)="sidebarOpen.set(false)" 
           class="fixed inset-0 z-40 bg-gray-900/40 md:hidden backdrop-blur-sm">
      </div>
    </div>
  `
})
export class LayoutComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private routerSub?: Subscription;

  sidebarOpen = signal<boolean>(false);
  expandedGroups = signal<Set<string>>(new Set());

  menuItems = computed(() => {
    this.auth.permissions();
    return this.buildMenuItems();
  });

  ngOnInit() {
    this.autoExpandActiveGroup(this.router.url);
    this.routerSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(event => {
        this.autoExpandActiveGroup(event.urlAfterRedirects);
        this.closeMobileSidebar();
      });
  }

  ngOnDestroy() {
    this.routerSub?.unsubscribe();
  }

  private procurementGroup(): MenuItem | null {
    const children: MenuItem[] = [
      {
        label: 'Purchase Orders',
        path: '/purchase-orders',
        icon: '📄',
        iconClass: '',
        exact: false,
        permission: 'purchase_orders.view',
      },
      {
        label: 'Unit Master',
        path: '/units',
        icon: '📏',
        iconClass: '',
        exact: false,
        permission: 'units.view',
      },
      {
        label: 'Vendor Master',
        path: '/vendors',
        icon: '🏭',
        iconClass: '',
        exact: false,
        permission: 'vendors.view',
      },
      {
        label: 'Item Master',
        path: '/items',
        icon: '📦',
        iconClass: '',
        exact: false,
        permission: 'items.view',
      },
    ].filter(item => this.canShowMenuItem(item));

    if (!children.length) {
      return null;
    }

    return {
      label: 'Purchase Orders',
      icon: '🛒',
      iconClass: '',
      children,
    };
  }

  private productionWorkflowGroup(): MenuItem | null {
    const children: MenuItem[] = [];

    for (const stage of PRODUCTION_STAGES.filter(s => !['completed', 'cutting', 'cutting-qc', 'bending', 'bending-qc', 'dispatch', 'invoicing'].includes(s.key))) {
      const menuItem = {
        label: stage.title,
        path: stage.routePath,
        icon: stage.icon,
        iconClass: '',
        exact: false,
        permission: stage.viewPermission,
      };

      if (this.canShowMenuItem(menuItem)) {
        children.push(menuItem);
      }

      if (stage.key === 'pending') {
        children.push(
          ...CUTTING_PRODUCTION_MENU.map(item => ({
            label: item.label,
            path: item.path,
            icon: item.icon,
            iconClass: '',
            exact: false,
            permission: item.permission,
          })).filter(item => this.canShowMenuItem(item))
        );
        children.push(
          ...CUTTING_QC_PRODUCTION_MENU.map(item => ({
            label: item.label,
            path: item.path,
            icon: item.icon,
            iconClass: '',
            exact: false,
            permission: item.permission,
          })).filter(item => this.canShowMenuItem(item))
        );
      }
    }

    children.push(
      ...INVOICING_PRODUCTION_MENU.map(item => ({
        label: item.label,
        path: item.path,
        icon: item.icon,
        iconClass: '',
        exact: false,
        permission: item.permission,
      })).filter(item => this.canShowMenuItem(item))
    );

    const bendingStage = PRODUCTION_STAGES.find(s => s.key === 'bending');
    if (bendingStage) {
      const bendingPendingItem = {
        label: 'Bending Jobs',
        path: '/production/bending/pending',
        icon: bendingStage.icon,
        iconClass: '',
        exact: false,
        permission: bendingStage.viewPermission,
      };
      if (this.canShowMenuItem(bendingPendingItem)) {
        children.push(bendingPendingItem);
      }
      children.push(
        ...BENDING_PRODUCTION_MENU.map(item => ({
          label: item.label,
          path: item.path,
          icon: item.icon,
          iconClass: '',
          exact: false,
          permission: item.permission,
        })).filter(item => this.canShowMenuItem(item))
      );
    }

    const bendingQcStage = PRODUCTION_STAGES.find(s => s.key === 'bending-qc');
    if (bendingQcStage) {
      children.push(
        ...BENDING_QC_PRODUCTION_MENU.map(item => ({
          label: item.label,
          path: item.path,
          icon: item.icon,
          iconClass: '',
          exact: false,
          permission: item.permission,
        })).filter(item => this.canShowMenuItem(item))
      );
    }

    children.push(
      ...DISPATCH_PRODUCTION_MENU.map(item => ({
        label: item.label,
        path: item.path,
        icon: item.icon,
        iconClass: '',
        exact: false,
        permission: item.permission,
      })).filter(item => this.canShowMenuItem(item))
    );

    if (!children.length) {
      return null;
    }

    return {
      label: 'Production Workflow',
      icon: '📁',
      iconClass: '',
      children,
    };
  }

  private buildMenuItems(): MenuItem[] {
    const flatItems: MenuItem[] = [
      {
        label: 'Dashboard',
        path: '/dashboard',
        icon: '📊',
        iconClass: '',
        exact: true,
      },
      {
        label: 'Inquiries',
        path: '/inquiries',
        icon: '📩',
        iconClass: '',
        exact: false,
        permission: 'inquiries.view',
      },
      {
        label: 'Customers',
        path: '/customers',
        icon: '👥',
        iconClass: '',
        exact: false,
        permission: 'customers.view',
      },
      {
        label: 'Job Cards',
        path: '/job-cards',
        icon: '📋',
        iconClass: '',
        exact: false,
        permission: JOB_CARD_REGISTER_PERMISSION,
      },
      {
        label: 'Machines',
        path: '/machines',
        icon: '⚙️',
        iconClass: '',
        exact: false,
        permission: 'machines.view',
      },
      {
        label: 'Profit Analysis',
        path: '/profit-analysis',
        icon: '💰',
        iconClass: '',
        exact: false,
        permission: 'production.view',
      },
      {
        label: 'User Management',
        path: '/users',
        icon: '👤',
        iconClass: '',
        exact: false,
        permission: 'users.view',
      },
      {
        label: 'Role Management',
        path: '/roles',
        icon: '🛡️',
        iconClass: '',
        exact: false,
        permission: 'roles.view',
      },
      {
        label: 'Permission Management',
        path: '/permissions',
        icon: '🔐',
        iconClass: '',
        exact: false,
        permission: 'permissions.view',
      },
    ];

    const items: MenuItem[] = [];

    for (const item of flatItems) {
      if (item.label === 'Customers') {
        const production = this.productionWorkflowGroup();
        if (production) {
          items.push(production);
        }
      }

      if (this.canShowMenuItem(item)) {
        items.push(item);
      }
    }

    const procurement = this.procurementGroup();
    if (procurement) {
      items.push(procurement);
    }

    return items;
  }

  private canShowMenuItem(item: MenuItem): boolean {
    if (!item.permission) {
      return this.auth.permissions().length > 0;
    }

    const codes = Array.isArray(item.permission) ? item.permission : [item.permission];
    return codes.some(code => this.auth.hasPermission(code));
  }

  toggleGroup(label: string) {
    const next = new Set(this.expandedGroups());
    if (next.has(label)) {
      next.delete(label);
    } else {
      next.add(label);
    }
    this.expandedGroups.set(next);
  }

  isGroupExpanded(label: string): boolean {
    return this.expandedGroups().has(label);
  }

  isGroupActive(item: MenuItem): boolean {
    return item.children?.some(child => child.path && this.router.url.startsWith(child.path)) ?? false;
  }

  private autoExpandActiveGroup(url: string) {
    for (const item of this.menuItems()) {
      const isProductionRoute = url.startsWith('/production');
      if (item.label === 'Production Workflow' && isProductionRoute) {
        const next = new Set(this.expandedGroups());
        next.add(item.label);
        this.expandedGroups.set(next);
        return;
      }

      if (item.children?.some(child => child.path && url.startsWith(child.path))) {
        const next = new Set(this.expandedGroups());
        next.add(item.label);
        this.expandedGroups.set(next);
        return;
      }
    }
  }

  closeMobileSidebar() {
    this.sidebarOpen.set(false);
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
