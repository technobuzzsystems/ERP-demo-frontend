import { inject } from '@angular/core';
import { Router, CanActivateFn, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const permissionGuard = (requiredPermission: string): CanActivateFn => {
  return (): boolean | UrlTree => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (!authService.isLoggedIn()) {
      return router.createUrlTree(['/login']);
    }

    if (authService.hasPermission(requiredPermission)) {
      return true;
    }

    console.warn(`Access Denied: Missing permission ${requiredPermission}`);

    if (authService.isProcurementUser()) {
      return router.createUrlTree(['/purchase-orders']);
    }

    return router.createUrlTree(['/dashboard']);
  };
};
