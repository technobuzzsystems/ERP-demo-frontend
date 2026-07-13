import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const roleGuard = (allowedRoles: string[]) => {
  return (route: any, state: any) => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.isLoggedIn() || !auth.currentUser()) {
      auth.clearLocalSession();
      router.navigate(['/login']);
      return false;
    }

    if (auth.hasRole(allowedRoles)) {
      return true;
    }

    // Handle unauthorized access
    console.warn('Unauthorized access blocked by roleGuard.');
    
    // Fallbacks to avoid infinite redirect loops
    if (auth.hasRole(['PO Manager']) && state.url !== '/purchase-orders') {
      router.navigate(['/purchase-orders']);
    } else if ((auth.hasRole(['Admin', 'Super Admin'])) && state.url !== '/dashboard') {
      router.navigate(['/dashboard']);
    } else {
      // If we don't have a specific home for this role, logout
      auth.clearLocalSession();
      router.navigate(['/login']);
    }
    return false;
  };
};

export const homeRedirectGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn() || !auth.currentUser()) {
    auth.clearLocalSession();
    return router.createUrlTree(['/login']);
  }

  if (auth.hasRole(['PO Manager'])) {
    return router.createUrlTree(['/purchase-orders']);
  }

  if (auth.hasRole(['Admin', 'Super Admin'])) {
    return router.createUrlTree(['/dashboard']);
  }

  auth.clearLocalSession();
  return router.createUrlTree(['/login']);
};
