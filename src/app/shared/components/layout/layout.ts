import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { filter, Subscription } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';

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
    <div class="min-h-screen flex transition-colors duration-300" 
         [ngClass]="theme.darkMode() ? 'bg-zinc-950 text-slate-100' : 'bg-slate-50 text-slate-900'">
      
      <!-- Glassmorphic Sidebar -->
      <aside [class.translate-x-0]="sidebarOpen()" [class.-translate-x-full]="!sidebarOpen()"
             class="fixed inset-y-0 left-0 z-50 w-64 max-h-[calc(100vh-2rem)] glass-panel m-4 rounded-2xl shadow-xl transition-all duration-300 md:translate-x-0 flex flex-col overflow-hidden">
        
        <!-- Sidebar Logo -->
        <div class="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white font-bold text-xl shadow-lg">
            HL
          </div>
          <div>
            <h1 class="font-bold tracking-wide text-lg bg-gradient-to-r from-emerald-500 to-teal-400 bg-clip-text text-transparent">HINDUSTAN</h1>
            <p class="text-[10px] tracking-widest text-slate-400 uppercase">Laser & Bending</p>
          </div>
        </div>

        <!-- Navigation Menu -->
        <nav class="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
          <ng-container *ngFor="let item of menuItems()">
            <!-- Collapsible group -->
            <div *ngIf="item.children; else flatLink">
              <button type="button"
                      (click)="toggleGroup(item.label)"
                      [class.bg-emerald-600]="isGroupActive(item)"
                      [class.text-white]="isGroupActive(item)"
                      [class.shadow-md]="isGroupActive(item)"
                      [class.shadow-emerald-500/20]="isGroupActive(item)"
                      class="w-full flex items-center justify-between gap-4 px-4 py-3 rounded-xl hover:bg-slate-200/50 dark:hover:bg-slate-800/40 transition-all duration-200 font-medium text-sm group">
                <span class="flex items-center gap-4">
                  <span class="text-lg transition-transform group-hover:scale-110" [ngClass]="item.iconClass">{{ item.icon }}</span>
                  <span>{{ item.label }}</span>
                </span>
                <span class="text-xs transition-transform duration-200"
                      [class.rotate-90]="isGroupExpanded(item.label)">›</span>
              </button>
              <div *ngIf="isGroupExpanded(item.label)" class="ml-4 mt-1 space-y-1 border-l-2 border-emerald-500/20 pl-2">
                <a *ngFor="let child of item.children"
                   [routerLink]="child.path"
                   (click)="closeMobileSidebar()"
                   routerLinkActive="bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                   [routerLinkActiveOptions]="{ exact: child.exact ?? false }"
                   class="flex items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-slate-200/50 dark:hover:bg-slate-800/40 transition-all duration-200 font-medium text-sm group">
                  <span class="text-base transition-transform group-hover:scale-110" [ngClass]="child.iconClass">{{ child.icon }}</span>
                  <span>{{ child.label }}</span>
                </a>
              </div>
            </div>

            <!-- Flat link -->
            <ng-template #flatLink>
              <a [routerLink]="item.path"
                 (click)="closeMobileSidebar()"
                 routerLinkActive="bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                 [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
                 class="flex items-center gap-4 px-4 py-3 rounded-xl hover:bg-slate-200/50 dark:hover:bg-slate-800/40 transition-all duration-200 font-medium text-sm group">
                <span class="text-lg transition-transform group-hover:scale-110" [ngClass]="item.iconClass">{{ item.icon }}</span>
                <span>{{ item.label }}</span>
              </a>
            </ng-template>
          </ng-container>
        </nav>

        <!-- Sidebar Footer -->
        <div class="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-200/20 dark:bg-slate-900/40">
          <div class="flex items-center gap-3 mb-4">
            <div class="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center font-bold text-emerald-500">
              {{ auth.currentUser()?.username?.[0]?.toUpperCase() }}
            </div>
            <div class="overflow-hidden">
              <h4 class="font-semibold text-xs truncate">{{ auth.currentUser()?.username }}</h4>
              <p class="text-[10px] text-slate-400 truncate">{{ auth.currentUser()?.role }}</p>
            </div>
          </div>
          <button (click)="logout()" 
                  class="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-800 hover:bg-rose-500 hover:text-white dark:hover:bg-rose-600/30 dark:hover:text-rose-400 hover:border-transparent transition-all duration-200 text-xs font-semibold flex items-center justify-center gap-2">
            <span>🚪</span> Logout
          </button>
        </div>
      </aside>

      <!-- Main Workspace Area -->
      <div class="flex-1 flex flex-col min-w-0 overflow-x-hidden p-4 md:p-6 md:ml-72">
        
        <!-- Header -->
        <header class="w-full flex items-center justify-between mb-6 glass-panel py-3.5 px-6 rounded-2xl shadow-sm">
          
          <!-- Sidebar Toggle -->
          <button (click)="sidebarOpen.set(!sidebarOpen())" class="md:hidden p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800">
            ☰
          </button>
          
          <!-- Left side header -->
          <div class="hidden md:flex items-center gap-2 text-sm font-medium text-slate-400">
            <span>Factory ERP Portal</span>
            <span>•</span>
            <span class="text-emerald-500 font-semibold">Live System</span>
          </div>

          <!-- Right side toolbar -->
          <div class="flex items-center gap-4">
            <!-- Theme Toggle -->
            <button (click)="theme.toggleTheme()" 
                    class="p-2.5 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors text-lg" 
                    title="Toggle Theme">
              {{ theme.darkMode() ? '☀️' : '🌙' }}
            </button>

            <!-- Notifications -->
            <div class="relative cursor-pointer p-2.5 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors" title="Notifications">
              <span class="text-lg">🔔</span>
              <span class="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500"></span>
            </div>

            <div class="h-6 w-[1px] bg-slate-200 dark:bg-slate-800"></div>

            <!-- Profile Info -->
            <div class="flex items-center gap-2.5">
              <span class="px-2.5 py-1 text-[10px] font-bold tracking-wider rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 uppercase">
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
           class="fixed inset-0 z-40 bg-black/40 md:hidden backdrop-blur-sm">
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

  private buildMenuItems(): MenuItem[] {
    const items: MenuItem[] = [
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
        label: 'Job Cards',
        path: '/job-cards',
        icon: '📋',
        iconClass: '',
        exact: false,
        permission: 'jobcards.view',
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
    ].filter(item => this.canShowMenuItem(item));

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
