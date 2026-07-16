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
    <div class="min-h-screen flex bg-[#F8FAFC] text-gray-900 font-sans font-[Inter]">
      
      <!-- Floating Premium Sidebar -->
      <aside [class.translate-x-0]="sidebarOpen()" [class.-translate-x-[110%]]="!sidebarOpen()"
             class="fixed inset-y-4 left-4 z-50 w-[260px] bg-white rounded-3xl border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] transition-transform duration-300 md:translate-x-0 flex flex-col overflow-hidden">
        
        <!-- Sidebar Logo -->
        <div class="p-6 flex items-center gap-3">
          <div class="w-10 h-10 rounded-[12px] bg-gradient-to-br from-[#10B981] to-[#059669] flex items-center justify-center text-white font-black text-xl shadow-lg shadow-[#10B981]/30">
            HL
          </div>
          <div>
            <h1 class="font-extrabold tracking-tight text-lg text-gray-900 leading-tight">Hindustan ERP</h1>
            <p class="text-[10px] font-bold tracking-widest text-[#10B981] uppercase">Enterprise</p>
          </div>
        </div>

        <!-- Navigation Menu -->
        <nav class="flex-1 min-h-0 px-4 py-2 space-y-1.5 overflow-y-auto overscroll-contain custom-scrollbar">
          <ng-container *ngFor="let item of menuItems()">
            <!-- Collapsible group -->
            <div *ngIf="item.children; else flatLink">
              <button type="button"
                      (click)="toggleGroup(item.label)"
                      [class.bg-slate-50]="isGroupActive(item)"
                      [class.text-[#10B981]]="isGroupActive(item)"
                      [class.font-semibold]="isGroupActive(item)"
                      class="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all duration-200 font-medium text-sm group">
                <span class="flex items-center gap-3 min-w-0 flex-1">
                  <span class="text-[20px] shrink-0 transition-transform group-hover:scale-110" [ngClass]="item.iconClass">{{ item.icon }}</span>
                  <span class="truncate whitespace-nowrap">{{ item.label }}</span>
                </span>
                <span class="text-xs shrink-0 transition-transform duration-200"
                      [class.rotate-90]="isGroupExpanded(item.label)">›</span>
              </button>
              <div *ngIf="isGroupExpanded(item.label)" class="ml-4 mt-1.5 space-y-1 border-l-2 border-slate-100 pl-3">
                <a *ngFor="let child of item.children"
                   [routerLink]="child.path"
                   (click)="closeMobileSidebar()"
                   routerLinkActive="bg-[#10B981]/10 text-[#10B981] font-bold"
                   [routerLinkActiveOptions]="{ exact: child.exact ?? false }"
                   class="flex items-center gap-3 px-4 py-2.5 rounded-xl text-slate-500 hover:bg-slate-50 hover:text-slate-900 transition-all duration-200 font-medium text-xs group">
                  <span class="text-[16px] shrink-0 transition-transform group-hover:scale-110" [ngClass]="child.iconClass">{{ child.icon }}</span>
                  <span class="truncate">{{ child.label }}</span>
                </a>
              </div>
            </div>

            <!-- Flat link -->
            <ng-template #flatLink>
              <a [routerLink]="item.path"
                 (click)="closeMobileSidebar()"
                 routerLinkActive="bg-[#10B981]/10 text-[#10B981] font-bold"
                 [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
                 class="flex items-center gap-3 px-4 py-3 rounded-2xl text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all duration-200 font-medium text-sm group">
                <span class="text-[20px] shrink-0 transition-transform group-hover:scale-110" [ngClass]="item.iconClass">{{ item.icon }}</span>
                <span class="truncate whitespace-nowrap">{{ item.label }}</span>
              </a>
            </ng-template>
          </ng-container>
        </nav>

        <!-- Sidebar Footer -->
        <div class="p-5 mt-4">
          <button (click)="logout()" 
                  class="w-full py-3 rounded-2xl bg-slate-50 hover:bg-rose-50 hover:text-rose-600 transition-all duration-200 text-sm font-bold flex items-center justify-center gap-2 text-slate-600 group">
            <span class="group-hover:-translate-x-1 transition-transform">🚪</span> Logout
          </button>
        </div>
      </aside>

      <!-- Main Workspace Area -->
      <div class="flex-1 flex flex-col min-w-0 overflow-x-hidden p-4 md:p-8 md:pl-[300px]">
        
        <!-- Premium Header -->
        <header class="w-full flex items-center justify-between mb-8 bg-white/80 backdrop-blur-xl py-4 px-6 rounded-3xl shadow-[0_4px_24px_rgb(0,0,0,0.02)] border border-white/50 relative z-20">
          
          <!-- Sidebar Toggle -->
          <button (click)="sidebarOpen.set(!sidebarOpen())" class="md:hidden p-2.5 rounded-xl bg-white shadow-sm border border-slate-100 hover:bg-slate-50 text-slate-500">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"></path></svg>
          </button>
          
          <!-- Left side header -->
          <div class="hidden md:flex items-center gap-3 text-sm font-semibold text-slate-500">
            <span class="text-slate-900 text-base font-bold">{{ getPageTitle() }}</span>
          </div>

          <!-- Right side toolbar -->
          <div class="flex items-center gap-5">
            <!-- Notifications -->
            <div class="relative cursor-pointer p-2.5 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition-colors" title="Notifications">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"></path></svg>
              <span class="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white"></span>
            </div>

            <div class="h-8 w-[1px] bg-slate-200"></div>

            <!-- Profile Info -->
            <div class="flex items-center gap-3 cursor-pointer group">
              <div class="text-right hidden sm:block">
                <h4 class="font-bold text-sm text-slate-900 leading-none group-hover:text-[#10B981] transition-colors">{{ auth.currentUser()?.username }}</h4>
                <p class="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mt-1">{{ auth.currentUser()?.role }}</p>
              </div>
              <div class="w-10 h-10 rounded-full bg-gradient-to-tr from-[#10B981] to-[#34D399] flex items-center justify-center font-bold text-white shadow-md border-2 border-white">
                {{ auth.currentUser()?.username?.[0]?.toUpperCase() }}
              </div>
            </div>
          </div>
        </header>

        <!-- Sub-Route View Outlet -->
        <main class="flex-1 w-full max-w-[1440px] mx-auto">
          <router-outlet></router-outlet>
        </main>
      </div>

      <!-- Backdrop for mobile sidebar -->
      <div *ngIf="sidebarOpen()" (click)="sidebarOpen.set(false)" 
           class="fixed inset-0 z-40 bg-slate-900/40 md:hidden backdrop-blur-sm">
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

  getPageTitle(): string {
    const url = this.router.url;
    for (const item of this.menuItems()) {
      if (item.path && url.startsWith(item.path)) return item.label;
      if (item.children) {
        for (const child of item.children) {
          if (child.path && url.startsWith(child.path)) return child.label;
        }
      }
    }
    return 'Hindustan ERP';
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
