import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const roleGuard = (allowedRoles: string[]) => {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.isLoggedIn()) {
      router.navigate(['/login']);
      return false;
    }

    if (auth.hasRole(allowedRoles)) {
      return true;
    }

    if (auth.hasRole(['PO Manager'])) {
      router.navigate(['/purchase-orders']);
    } else {
      router.navigate(['/dashboard']);
    }
    return false;
  };
};

export const homeRedirectGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.hasRole(['PO Manager'])) {
    router.navigate(['/purchase-orders'], { replaceUrl: true });
  } else {
    router.navigate(['/dashboard'], { replaceUrl: true });
  }
  return false;
};
