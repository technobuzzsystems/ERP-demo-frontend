import { inject } from '@angular/core';
import { Router, CanActivateFn, UrlTree } from '@angular/router';
import { map } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';
import { resolveUnauthorizedRedirect } from '../utils/navigation.helper';

function redirectMissingPermission(): UrlTree {
  const auth = inject(AuthService);
  const router = inject(Router);
  return router.createUrlTree([resolveUnauthorizedRedirect(auth)]);
}

export const permissionGuard = (requiredPermission: string | string[]): CanActivateFn => {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (!authService.isLoggedIn()) {
      return router.createUrlTree(['/login']);
    }

    return authService.ensurePermissionsLoaded().pipe(
      map((ready) => {
        if (!ready) {
          return router.createUrlTree(['/login']);
        }

        const codes = Array.isArray(requiredPermission) ? requiredPermission : [requiredPermission];
        const allowed = codes.some(code => authService.hasPermission(code));

        if (allowed) {
          return true;
        }

        console.warn(`Access denied: missing permission(s) ${codes.join(', ')}`);
        return redirectMissingPermission();
      })
    );
  };
};

export const anyPermissionGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isLoggedIn()) {
    return router.createUrlTree(['/login']);
  }

  return authService.ensurePermissionsLoaded().pipe(
    map((ready) => {
      if (!ready) {
        return router.createUrlTree(['/login']);
      }

      if (authService.permissions().length > 0) {
        return true;
      }

      return router.createUrlTree([resolveUnauthorizedRedirect(authService)]);
    })
  );
};
