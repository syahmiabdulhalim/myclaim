import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { UserRole } from '../models/claim.model';

export const roleGuard = (allowedRoles: UserRole[]): CanActivateFn => {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.isLoggedIn()) {
      return router.createUrlTree(['/login']);
    }

    const currentRole = auth.role();
    if (currentRole && allowedRoles.includes(currentRole)) {
      return true;
    }

    return router.createUrlTree([currentRole ? `/${currentRole.toLowerCase()}` : '/login']);
  };
};