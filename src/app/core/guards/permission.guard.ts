import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const permissionGuard = (requiredPermission: string): CanActivateFn => {
  return (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (!authService.isLoggedIn()) {
      router.navigate(['/login']);
      return false;
    }

    if (authService.hasPermission(requiredPermission)) {
      return true;
    }

    // Since we don't have a dedicated forbidden page, go to root or login
    console.warn(`Access Denied: Missing permission ${requiredPermission}`);
    router.navigate(['/']); 
    return false;
  };
};
