import { inject } from '@angular/core';
import { Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { resolveLandingRoute } from '../utils/navigation.helper';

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
    const landing = resolveLandingRoute(auth);
    return router.createUrlTree([landing ?? '/login']);
  };
};

export const homeRedirectGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn() || !auth.currentUser()) {
    auth.clearLocalSession();
    return router.createUrlTree(['/login']);
  }

  const landing = resolveLandingRoute(auth);
  if (landing) {
    return router.createUrlTree([landing]);
  }

  auth.clearLocalSession();
  return router.createUrlTree(['/login']);
};
