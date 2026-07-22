import { Component, inject, signal, computed, OnInit, OnDestroy, Input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { filter, Subscription } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { PageTitleService } from '../../../core/services/page-title.service';

import { PRODUCTION_STAGES } from '../../../features/production/constants/production-stages.config';
import { CUTTING_PRODUCTION_MENU } from '../../../features/cutting-workflow/constants/cutting-workflow.config';
import { CUTTING_QC_PRODUCTION_MENU } from '../../../features/cutting-qc-workflow/constants/cutting-qc-workflow.config';
import { BENDING_PRODUCTION_MENU } from '../../../features/bending-workflow/constants/bending-workflow.config';
import { BENDING_QC_PRODUCTION_MENU } from '../../../features/bending-qc-workflow/constants/bending-qc-workflow.config';
import { DISPATCH_PRODUCTION_MENU } from '../../../features/dispatch-workflow/constants/dispatch-workflow.config';
import { INVOICING_PRODUCTION_MENU } from '../../../features/invoicing-workflow/constants/invoicing-workflow.config';
import { JOB_CARD_REGISTER_PERMISSION, isDesignerRole, isAdminRole } from '../../../core/constants/role.constants';
import { DesignerDashboardService, DesignerNotification } from '../../../core/services/designer-dashboard.service';

import {
  LucideLayoutDashboard, LucideInbox, LucideUsers, LucideClipboardList, LucideSettings, LucideTrendingUp, LucideUserCog, LucideShield, LucideLock, 
  LucideShoppingCart, LucideFileText, LucideRuler, LucideFactory, LucidePackage, LucideFolder, LucideScissors, LucideSquare, LucideWrench, LucideTruck, 
  LucideReceipt, LucideLogOut, LucideChevronRight, LucideMenu, LucideBell, LucideCircle
} from '@lucide/angular';

interface MenuItem {
  label: string;
  path?: string;
  icon: string;
  iconClass: string;
  exact?: boolean;
  permission?: string | string[];
  children?: MenuItem[];
}

interface MenuSection {
  title: string;
  items: MenuItem[];
}

@Component({
  selector: 'app-sidebar-icon',
  standalone: true,
  imports: [
    CommonModule,
    LucideLayoutDashboard, LucideInbox, LucideUsers, LucideClipboardList, LucideSettings, LucideTrendingUp, LucideUserCog, LucideShield, LucideLock, 
    LucideShoppingCart, LucideFileText, LucideRuler, LucideFactory, LucidePackage, LucideFolder, LucideScissors, LucideSquare, LucideWrench, LucideTruck, 
    LucideReceipt, LucideLogOut, LucideChevronRight, LucideMenu, LucideBell, LucideCircle
  ],
  template: `
    <ng-container [ngSwitch]="getMapped(icon)">
      <svg *ngSwitchCase="'LayoutDashboard'" lucideLayoutDashboard [class]="customClass"></svg>
      <svg *ngSwitchCase="'Inbox'" lucideInbox [class]="customClass"></svg>
      <svg *ngSwitchCase="'Users'" lucideUsers [class]="customClass"></svg>
      <svg *ngSwitchCase="'ClipboardList'" lucideClipboardList [class]="customClass"></svg>
      <svg *ngSwitchCase="'Settings'" lucideSettings [class]="customClass"></svg>
      <svg *ngSwitchCase="'TrendingUp'" lucideTrendingUp [class]="customClass"></svg>
      <svg *ngSwitchCase="'UserCog'" lucideUserCog [class]="customClass"></svg>
      <svg *ngSwitchCase="'Shield'" lucideShield [class]="customClass"></svg>
      <svg *ngSwitchCase="'Lock'" lucideLock [class]="customClass"></svg>
      <svg *ngSwitchCase="'ShoppingCart'" lucideShoppingCart [class]="customClass"></svg>
      <svg *ngSwitchCase="'FileText'" lucideFileText [class]="customClass"></svg>
      <svg *ngSwitchCase="'Ruler'" lucideRuler [class]="customClass"></svg>
      <svg *ngSwitchCase="'Factory'" lucideFactory [class]="customClass"></svg>
      <svg *ngSwitchCase="'Package'" lucidePackage [class]="customClass"></svg>
      <svg *ngSwitchCase="'Folder'" lucideFolder [class]="customClass"></svg>
      <svg *ngSwitchCase="'Scissors'" lucideScissors [class]="customClass"></svg>
      <svg *ngSwitchCase="'Square'" lucideSquare [class]="customClass"></svg>
      <svg *ngSwitchCase="'Wrench'" lucideWrench [class]="customClass"></svg>
      <svg *ngSwitchCase="'Truck'" lucideTruck [class]="customClass"></svg>
      <svg *ngSwitchCase="'Receipt'" lucideReceipt [class]="customClass"></svg>
      <svg *ngSwitchCase="'LogOut'" lucideLogOut [class]="customClass"></svg>
      <svg *ngSwitchCase="'ChevronRight'" lucideChevronRight [class]="customClass"></svg>
      <svg *ngSwitchCase="'Menu'" lucideMenu [class]="customClass"></svg>
      <svg *ngSwitchCase="'Bell'" lucideBell [class]="customClass"></svg>
      <svg *ngSwitchDefault lucideCircle [class]="customClass"></svg>
    </ng-container>
  `
})
export class SidebarIconComponent {
  @Input() icon = '';
  @Input() customClass = '';

  getMapped(iconOrEmoji: string): string {
    const map: Record<string, string> = {
      '📊': 'LayoutDashboard',
      '📩': 'Inbox',
      '👥': 'Users',
      '📋': 'ClipboardList',
      '⚙️': 'Settings',
      '💰': 'TrendingUp',
      '👤': 'UserCog',
      '🛡️': 'Shield',
      '🔐': 'Lock',
      '🛒': 'ShoppingCart',
      '📄': 'FileText',
      '📏': 'Ruler',
      '🏭': 'Factory',
      '📦': 'Package',
      '📁': 'Folder',
      '✂️': 'Scissors',
      '📐': 'Square',
      '🛠️': 'Wrench',
      '🚚': 'Truck',
      '🧾': 'Receipt',
      'log-out': 'LogOut',
      'chevron-right': 'ChevronRight',
      'menu': 'Menu',
      'bell': 'Bell',
    };
    return map[iconOrEmoji] || 'Circle';
  }
}

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    CommonModule, 
    RouterOutlet, 
    RouterLink, 
    RouterLinkActive,
    SidebarIconComponent
  ],
  template: `
    <div class="min-h-screen flex bg-[#F8FAFC] text-gray-900 font-sans font-[Inter]">
      
      <!-- Floating Premium Sidebar -->
      <aside [class.translate-x-0]="sidebarOpen()" [class.-translate-x-[110%]]="!sidebarOpen()"
             class="fixed inset-y-5 left-5 z-50 w-[280px] bg-white rounded-[24px] border border-gray-200 shadow-[0_8px_30px_rgb(0,0,0,0.04)] transition-transform duration-300 md:translate-x-0 flex flex-col overflow-hidden">
        
        <!-- Sidebar Logo -->
        <div class="p-5 flex items-center gap-3 border-b border-gray-100">
          <div class="w-12 h-12 rounded-[14px] bg-emerald-50 text-emerald-600 flex items-center justify-center font-black text-xl border border-emerald-100/50 shadow-sm shrink-0">
            HL
          </div>
          <div class="flex flex-col justify-center">
            <h1 class="font-extrabold tracking-tight text-base text-gray-900 leading-none mb-1">Hindustan ERP</h1>
            <p class="text-[10px] font-bold tracking-widest text-emerald-600 uppercase leading-none">Enterprise</p>
          </div>
        </div>

        <!-- Navigation Menu -->
        <nav class="flex-1 min-h-0 px-3 py-4 overflow-y-auto overscroll-contain custom-scrollbar relative">
          <ng-container *ngFor="let section of menuSections(); let lastSection = last">
            <div class="mb-4" [class.mb-0]="lastSection">
              <h3 class="px-4 text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2">{{ section.title }}</h3>
              
              <div class="space-y-1">
                <ng-container *ngFor="let item of section.items">
                  <!-- Collapsible group -->
                  <div *ngIf="item.children; else flatLink">
                    <button type="button"
                            (click)="toggleGroup(item.label)"
                            [class.bg-emerald-50]="isGroupActive(item)"
                            [class.text-emerald-700]="isGroupActive(item)"
                            class="relative w-full flex items-center justify-between gap-3 px-3 h-[40px] rounded-xl text-gray-600 hover:bg-emerald-50 hover:text-emerald-700 transition-all duration-150 font-medium text-[13px] group overflow-hidden shadow-sm"
                            [class.shadow-none]="!isGroupActive(item)"
                            [class.font-semibold]="isGroupActive(item)">
                      <!-- Active Indicator -->
                      <div *ngIf="isGroupActive(item)" class="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-emerald-500 rounded-r-full shadow-[0_0_12px_rgba(16,185,129,0.5)]"></div>
                      
                      <span class="flex items-center gap-3.5 min-w-0 flex-1 relative z-10">
                        <app-sidebar-icon [icon]="item.icon" [customClass]="isGroupActive(item) ? 'w-[18px] h-[18px] text-emerald-600 transition-colors' : 'w-[18px] h-[18px] text-gray-400 group-hover:text-emerald-600 transition-colors'"></app-sidebar-icon>
                        <span class="truncate whitespace-nowrap">{{ item.label }}</span>
                      </span>
                      <app-sidebar-icon icon="chevron-right" customClass="w-4 h-4 shrink-0 transition-transform duration-200 text-gray-400"
                            [class.rotate-90]="isGroupExpanded(item.label)"></app-sidebar-icon>
                    </button>
                    
                    <!-- Children -->
                    <div *ngIf="isGroupExpanded(item.label)" class="ml-[34px] mt-1 space-y-1 border-l-2 border-gray-100 pl-3 py-1">
                      <a *ngFor="let child of item.children"
                         [routerLink]="child.path"
                         (click)="closeMobileSidebar()"
                         routerLinkActive="text-emerald-600 font-semibold bg-emerald-50/50"
                         [routerLinkActiveOptions]="{ exact: child.exact ?? false }"
                         class="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-500 hover:bg-emerald-50 hover:text-emerald-700 transition-all duration-150 font-medium text-[13px] group">
                        <app-sidebar-icon [icon]="child.icon" customClass="w-[16px] h-[16px] text-gray-400 group-hover:text-emerald-600 transition-colors"></app-sidebar-icon>
                        <span class="truncate">{{ child.label }}</span>
                      </a>
                    </div>
                  </div>

                  <!-- Flat link -->
                  <ng-template #flatLink>
                    <a [routerLink]="item.path"
                       (click)="closeMobileSidebar()"
                       routerLinkActive="active-menu-item"
                       #rla="routerLinkActive"
                       [class.bg-emerald-50]="rla.isActive"
                       [class.text-emerald-700]="rla.isActive"
                       [class.font-semibold]="rla.isActive"
                       [class.shadow-sm]="rla.isActive"
                       [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
                       class="relative flex items-center gap-3 px-3 h-[40px] rounded-xl text-gray-600 hover:bg-emerald-50 hover:text-emerald-700 transition-all duration-150 font-medium text-[13px] group overflow-hidden">
                      
                      <!-- Active Indicator -->
                      <div *ngIf="rla.isActive" class="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-emerald-500 rounded-r-full shadow-[0_0_12px_rgba(16,185,129,0.5)]"></div>
                      
                      <app-sidebar-icon [icon]="item.icon" [customClass]="rla.isActive ? 'w-[18px] h-[18px] text-emerald-600 relative z-10 transition-colors' : 'w-[18px] h-[18px] text-gray-400 group-hover:text-emerald-600 relative z-10 transition-colors'"></app-sidebar-icon>
                      <span class="truncate whitespace-nowrap relative z-10">{{ item.label }}</span>
                    </a>
                  </ng-template>
                </ng-container>
              </div>
            </div>
          </ng-container>
        </nav>

        <!-- Sidebar Footer (Profile & Logout) -->
        <div class="p-4 border-t border-gray-100 bg-gray-50/50 space-y-3">
          
          <!-- Premium Profile Card -->
          <div class="flex items-center gap-3 p-3 rounded-[14px] bg-white border border-gray-100 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
               (click)="goToProfile()">
            <div class="relative">
              <div class="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold border border-emerald-200">
                {{ auth.currentUser()?.username?.[0]?.toUpperCase() }}
              </div>
              <div class="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 border-2 border-white rounded-full"></div>
            </div>
            <div class="flex-1 min-w-0">
              <h4 class="font-bold text-sm text-gray-900 truncate">{{ auth.currentUser()?.username }}</h4>
              <p class="text-[10px] text-gray-500 font-semibold uppercase tracking-wider truncate mt-0.5">{{ auth.currentUser()?.role }}</p>
            </div>
          </div>

          <!-- Logout Button -->
          <button (click)="logout()" 
                  class="w-full h-11 rounded-[12px] border border-gray-200 bg-white hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all duration-150 text-[14px] font-semibold flex items-center justify-center gap-2 text-gray-600 group shadow-sm">
            <app-sidebar-icon icon="log-out" customClass="w-[18px] h-[18px] text-gray-400 group-hover:text-red-500 transition-colors"></app-sidebar-icon>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <!-- Main Workspace Area -->
      <div class="flex-1 flex flex-col min-w-0 px-4 pb-4 md:px-8 md:pb-8 md:pl-[320px]">
        
        <!-- Sticky Header Wrapper -->
        <div class="sticky top-0 z-50 bg-[#F8FAFC] pt-4 md:pt-8 pb-4 mb-4">
          <!-- Premium Header -->
          <header *ngIf="!isJobCardDetailView() && !isProfileView()" class="w-full flex items-center justify-between bg-white shadow-sm py-4 px-6 rounded-[24px] border border-gray-200">
          
          <!-- Sidebar Toggle -->
          <button (click)="sidebarOpen.set(!sidebarOpen())" class="md:hidden p-2.5 rounded-xl bg-white shadow-sm border border-gray-200 hover:bg-gray-50 text-gray-500 transition-colors">
            <app-sidebar-icon icon="menu" customClass="w-5 h-5"></app-sidebar-icon>
          </button>
          
          <!-- Left side header -->
          <div class="hidden md:flex items-center gap-3 text-sm font-semibold text-gray-500">
            @if (isDesignerUser() || isDashboardView()) {
              <div class="flex flex-col">
                <h1 class="text-lg font-bold text-gray-900 capitalize">{{ getGreeting() }}, {{ auth.currentUser()?.username }}</h1>
                @if (isDesignerUser()) {
                  <p class="text-xs text-gray-500 mt-0.5">Here's what needs your attention today.</p>
                } @else {
                  <p class="text-[11px] text-gray-500 mt-0.5 uppercase tracking-wider font-bold">{{ (auth.currentUser()?.role || '').replace('_', ' ') }} • Production Floor</p>
                }
              </div>
            } @else {
              <span class="text-gray-900 text-base font-bold">{{ getPageTitle() }}</span>
            }
          </div>

          <!-- Right side toolbar -->
          <div class="flex items-center gap-5">
            <!-- Notifications -->
            @if (isDesignerUser() || isAdminUser()) {
              <div class="relative">
                <button type="button"
                        (click)="toggleNotifications()"
                        class="relative p-2.5 rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-900 transition-colors"
                        title="Notifications">
                  <app-sidebar-icon icon="bell" customClass="w-5 h-5"></app-sidebar-icon>
                  @if (designerNotificationCount() > 0) {
                    <span class="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white">
                      {{ designerNotificationCount() > 9 ? '9+' : designerNotificationCount() }}
                    </span>
                  }
                </button>
                @if (notificationsOpen()) {
                  <div class="absolute right-0 top-full mt-2 w-80 max-h-96 overflow-y-auto bg-white rounded-xl border border-gray-200 shadow-lg z-50">
                    <div class="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between">
                      <span class="text-xs font-bold text-gray-900 uppercase tracking-wider">Notifications</span>
                      @if (designerNotificationCount() > 0) {
                        <span class="text-[10px] font-semibold text-rose-600">{{ designerNotificationCount() }} need action</span>
                      }
                    </div>
                    @if (!designerNotifications().length) {
                      <p class="px-4 py-6 text-xs text-gray-500 text-center">No notifications</p>
                    }
                    @for (n of designerNotifications(); track n.id) {
                      <button type="button" (click)="openNotification(n)"
                              class="w-full text-left px-4 py-3 border-b border-gray-50 hover:bg-gray-50 transition-colors"
                              [class.bg-amber-50/40]="n.severity === 'yellow'"
                              [class.bg-orange-50/40]="n.severity === 'orange'"
                              [class.bg-red-50/40]="n.severity === 'red'">
                        <p class="text-xs font-mono font-bold text-emerald-700">{{ n.title }}</p>
                        <p class="text-[11px] text-gray-700 mt-0.5">{{ n.message }}</p>
                      </button>
                    }
                  </div>
                }
              </div>
              <div class="h-8 w-[1px] bg-gray-200"></div>
            }
            <!-- Profile Info Mini -->
            <div class="flex items-center gap-3 cursor-pointer group" (click)="goToProfile()">
              <div class="text-right hidden sm:block">
                <h4 class="font-bold text-sm text-gray-900 leading-none group-hover:text-emerald-600 transition-colors">{{ auth.currentUser()?.username }}</h4>
                <p class="text-[10px] text-gray-500 font-semibold uppercase tracking-wider mt-1">{{ auth.currentUser()?.role }}</p>
              </div>
              <div class="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold border border-emerald-200">
                {{ auth.currentUser()?.username?.[0]?.toUpperCase() }}
              </div>
            </div>
          </div>
        </header>
        </div>

        <!-- Sub-Route View Outlet -->
        <main class="flex-1 w-full max-w-[1440px] mx-auto">
          <router-outlet></router-outlet>
        </main>
      </div>

      <!-- Backdrop for mobile sidebar -->
      <div *ngIf="sidebarOpen()" (click)="sidebarOpen.set(false)" 
           class="fixed inset-0 z-40 bg-gray-900/40 md:hidden backdrop-blur-sm transition-opacity">
      </div>
      
      <style>
        .custom-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .custom-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      </style>
    </div>
  `
})
export class LayoutComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly pageTitleService = inject(PageTitleService);
  private readonly router = inject(Router);
  private readonly designerDashboard = inject(DesignerDashboardService);
  private routerSub?: Subscription;

  notificationsOpen = signal(false);
  designerNotificationCount = this.designerDashboard.notificationCount;
  designerNotifications = this.designerDashboard.notifications;

  isJobCardDetailView(): boolean {
    return this.router.url.match(/\/job-cards\/\d+(?:\/edit)?$/) !== null;
  }

  isProfileView(): boolean {
    return this.router.url.startsWith('/profile');
  }

  isDashboardView(): boolean {
    const url = this.router.url;
    return url === '/' || url === '/dashboard';
  }

  isDesignerDashboardView(): boolean {
    return (this.router.url === '/dashboard' || this.router.url === '/') && isDesignerRole(this.auth);
  }

  isDesignerUser(): boolean {
    return isDesignerRole(this.auth);
  }

  isAdminUser(): boolean {
    return isAdminRole(this.auth.currentUser());
  }

  getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  sidebarOpen = signal<boolean>(false);
  expandedGroups = signal<Set<string>>(new Set());

  menuSections = computed(() => {
    this.auth.permissions();
    return this.buildMenuSections();
  });

  ngOnInit() {
    this.autoExpandActiveGroup(this.router.url);
    this.routerSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(event => {
        this.autoExpandActiveGroup(event.urlAfterRedirects);
        this.closeMobileSidebar();
        this.notificationsOpen.set(false);
      });

    if (isDesignerRole(this.auth)) {
      this.designerDashboard.load();
    }
  }

  toggleNotifications(): void {
    this.notificationsOpen.update((v) => !v);
    if (isDesignerRole(this.auth) && !this.designerDashboard.data()) {
      this.designerDashboard.load();
    }
  }

  openNotification(notification: DesignerNotification): void {
    this.notificationsOpen.set(false);
    if (notification.link_type === 'job_card') {
      this.router.navigate(['/job-cards', notification.link_id]);
      return;
    }
    this.router.navigate(['/inquiries']);
  }

  getPageTitle(): string {
    const url = this.router.url;
    if (url.startsWith('/inquiries') && isDesignerRole(this.auth)) {
      return '';
    }

    const customTitle = this.pageTitleService.title();
    if (customTitle) {
      return customTitle;
    }
    if (url.startsWith('/profile')) {
      return 'My Profile';
    }

    for (const section of this.menuSections()) {
      for (const item of section.items) {
        if (item.path && url.startsWith(item.path)) return item.label;
        if (item.children) {
          for (const child of item.children) {
            if (child.path && url.startsWith(child.path)) return child.label;
          }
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

  private buildMenuSections(): MenuSection[] {
    const flatItems: MenuItem[] = [
      { label: 'Dashboard', path: '/dashboard', icon: '📊', iconClass: '', exact: true },
      { label: 'Inquiries', path: '/inquiries', icon: '📩', iconClass: '', exact: false, permission: 'inquiries.view' },
      { label: 'Customers', path: '/customers', icon: '👥', iconClass: '', exact: false, permission: 'customers.view' },
      { label: 'Job Cards', path: '/job-cards', icon: '📋', iconClass: '', exact: false, permission: JOB_CARD_REGISTER_PERMISSION },
      { label: 'Machines', path: '/machines', icon: '⚙️', iconClass: '', exact: false, permission: 'machines.view' },
      { label: 'Profit Analysis', path: '/profit-analysis', icon: '💰', iconClass: '', exact: false, permission: 'production.view' },
      { label: 'User Management', path: '/users', icon: '👤', iconClass: '', exact: false, permission: 'users.view' },
      { label: 'Role Management', path: '/roles', icon: '🛡️', iconClass: '', exact: false, permission: 'roles.view' },
      { label: 'Permission Management', path: '/permissions', icon: '🔐', iconClass: '', exact: false, permission: 'permissions.view' },
    ];

    const mainItems: MenuItem[] = [];
    const prodItems: MenuItem[] = [];
    const adminItems: MenuItem[] = [];

    for (const item of flatItems) {
      if (['Dashboard', 'Inquiries', 'Customers'].includes(item.label)) {
        if (this.canShowMenuItem(item)) mainItems.push(item);
      } else if (['Job Cards', 'Machines'].includes(item.label)) {
        if (this.canShowMenuItem(item)) prodItems.push(item);
      } else {
        if (this.canShowMenuItem(item)) adminItems.push(item);
      }
    }
    
    // Add production workflow group under PRODUCTION section
    const productionGroup = this.productionWorkflowGroup();
    if (productionGroup) {
      prodItems.push(productionGroup);
    }
    
    // Add procurement group under PRODUCTION section
    const procurementGroup = this.procurementGroup();
    if (procurementGroup) {
      prodItems.push(procurementGroup);
    }

    const sections: MenuSection[] = [];
    if (mainItems.length > 0) sections.push({ title: 'Main', items: mainItems });
    if (prodItems.length > 0) sections.push({ title: 'Production', items: prodItems });
    if (adminItems.length > 0) sections.push({ title: 'Administration', items: adminItems });

    return sections;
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
    for (const section of this.menuSections()) {
      for (const item of section.items) {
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
  }

  closeMobileSidebar() {
    this.sidebarOpen.set(false);
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  goToProfile(): void {
    this.router.navigate(['/profile']);
    this.closeMobileSidebar();
  }
}
