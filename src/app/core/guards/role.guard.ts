import { inject } from '@angular/core';
import { Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const roleGuard = (allowedRoles: string[]) => {
  return (): boolean | UrlTree => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.isLoggedIn() || !auth.currentUser()) {
      auth.clearLocalSession();
      return router.createUrlTree(['/login']);
    }

    if (auth.hasRole(allowedRoles)) {
      return true;
    }

    console.warn('Unauthorized access blocked by roleGuard.');

    if (auth.isProcurementUser()) {
      return router.createUrlTree(['/purchase-orders']);
    }

    if (auth.hasRole(['Admin', 'Super Admin'])) {
      return router.createUrlTree(['/dashboard']);
    }

    auth.clearLocalSession();
    return router.createUrlTree(['/login']);
  };
};

export const homeRedirectGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn() || !auth.currentUser()) {
    auth.clearLocalSession();
    return router.createUrlTree(['/login']);
  }

  if (auth.isProcurementUser()) {
    return router.createUrlTree(['/purchase-orders']);
  }

  if (auth.hasRole(['Admin', 'Super Admin'])) {
    return router.createUrlTree(['/dashboard']);
  }

  auth.clearLocalSession();
  return router.createUrlTree(['/login']);
};
