import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard, homeRedirectGuard } from './core/guards/role.guard';
import { permissionGuard } from './core/guards/permission.guard';

const adminOnly = roleGuard(['Admin', 'Super Admin']);

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then(m => m.LoginComponent)
  },
  {
    path: '',
    pathMatch: 'full',
    canActivate: [homeRedirectGuard],
    children: []
  },
  {
    path: '',
    loadComponent: () => import('./shared/components/layout/layout').then(m => m.LayoutComponent),
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        canActivate: [adminOnly],
        loadComponent: () => import('./pages/dashboard/dashboard').then(m => m.DashboardComponent)
      },
      {
        path: 'customers',
        canActivate: [adminOnly],
        loadComponent: () => import('./pages/customers/customers').then(m => m.CustomersComponent)
      },
      {
        path: 'inquiries',
        canActivate: [adminOnly],
        loadComponent: () => import('./pages/inquiries/inquiries').then(m => m.InquiriesComponent)
      },
      {
        path: 'job-cards',
        canActivate: [adminOnly],
        loadComponent: () => import('./pages/job-cards/job-cards').then(m => m.JobCardsComponent)
      },
      {
        path: 'job-cards/:id',
        canActivate: [adminOnly],
        loadComponent: () => import('./pages/job-cards/job-card-detail/job-card-detail').then(m => m.JobCardDetailComponent)
      },
      {
        path: 'production-report/:jobCardId',
        canActivate: [adminOnly],
        loadComponent: () => import('./pages/production/production-report/production-report').then(m => m.ProductionReportComponent)
      },
      {
        path: 'machines',
        canActivate: [adminOnly],
        loadComponent: () => import('./pages/machines/machines').then(m => m.MachinesComponent)
      },
      {
        path: 'profit-analysis',
        canActivate: [adminOnly],
        loadComponent: () => import('./pages/profit-analysis/profit-analysis').then(m => m.ProfitAnalysisComponent)
      },
      {
        path: 'units',
        canActivate: [permissionGuard('VIEW_UNITS')],
        loadComponent: () => import('./pages/units/units').then(m => m.UnitsComponent)
      },
      {
        path: 'vendors',
        canActivate: [permissionGuard('VIEW_VENDORS')],
        loadComponent: () => import('./pages/vendors/vendors').then(m => m.VendorsComponent)
      },
      {
        path: 'items',
        canActivate: [permissionGuard('VIEW_ITEMS')],
        loadComponent: () => import('./pages/items/items').then(m => m.ItemsComponent)
      },
      {
        path: 'purchase-orders',
        canActivate: [permissionGuard('VIEW_PURCHASE_ORDERS')],
        loadComponent: () => import('./pages/purchase-orders/purchase-orders').then(m => m.PurchaseOrdersComponent)
      },
      {
        path: 'roles',
        canActivate: [adminOnly],
        loadComponent: () =>
          import('./features/roles/pages/role-list/role-list.component').then(m => m.RoleListComponent)
      },
      {
        path: 'roles/add',
        canActivate: [adminOnly],
        loadComponent: () =>
          import('./features/roles/pages/role-add/role-add.component').then(m => m.RoleAddComponent)
      },
      {
        path: 'roles/edit/:id',
        canActivate: [adminOnly],
        loadComponent: () =>
          import('./features/roles/pages/role-edit/role-edit.component').then(m => m.RoleEditComponent)
      },
      {
        path: 'roles/view/:id',
        canActivate: [adminOnly],
        loadComponent: () =>
          import('./features/roles/pages/role-view/role-view.component').then(m => m.RoleViewComponent)
      },
      {
        path: 'users',
        canActivate: [adminOnly],
        loadComponent: () =>
          import('./features/users/pages/user-list/user-list.component').then(m => m.UserListComponent)
      },
      {
        path: 'users/add',
        canActivate: [adminOnly],
        loadComponent: () =>
          import('./features/users/pages/user-add/user-add.component').then(m => m.UserAddComponent)
      },
      {
        path: 'users/edit/:id',
        canActivate: [adminOnly],
        loadComponent: () =>
          import('./features/users/pages/user-edit/user-edit.component').then(m => m.UserEditComponent)
      },
      {
        path: 'users/view/:id',
        canActivate: [adminOnly],
        loadComponent: () =>
          import('./features/users/pages/user-view/user-view.component').then(m => m.UserViewComponent)
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'login'
  }
];
