import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then(m => m.LoginComponent)
  },
  {
    path: '',
    loadComponent: () => import('./shared/components/layout/layout').then(m => m.LayoutComponent),
    canActivate: [authGuard],
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/dashboard/dashboard').then(m => m.DashboardComponent)
      },
      {
        path: 'customers',
        loadComponent: () => import('./pages/customers/customers').then(m => m.CustomersComponent)
      },
      {
        path: 'inquiries',
        loadComponent: () => import('./pages/inquiries/inquiries').then(m => m.InquiriesComponent)
      },
      {
        path: 'job-cards',
        loadComponent: () => import('./pages/job-cards/job-cards').then(m => m.JobCardsComponent)
      },
      {
        path: 'job-cards/:id',
        loadComponent: () => import('./pages/job-cards/job-card-detail/job-card-detail').then(m => m.JobCardDetailComponent)
      },
      {
        path: 'production-report/:jobCardId',
        loadComponent: () => import('./pages/production/production-report/production-report').then(m => m.ProductionReportComponent)
      },
      {
        path: 'machines',
        loadComponent: () => import('./pages/machines/machines').then(m => m.MachinesComponent)
      },
      {
        path: 'profit-analysis',
        loadComponent: () => import('./pages/profit-analysis/profit-analysis').then(m => m.ProfitAnalysisComponent)
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'login'
  }
];
