import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ModuleRole } from '../models/hmm.models';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isAuthenticated() ? true : router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return true;
  return router.createUrlTree([auth.hasCompletedOnboarding() ? '/dashboard' : '/onboarding']);
};

export const onboardingGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isAuthenticated() && !auth.hasCompletedOnboarding()) {
    return router.createUrlTree(['/onboarding']);
  }
  return true;
};

export const moduleGuard =
  (role: ModuleRole): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    return auth.hasModule(role) ? true : router.createUrlTree(['/dashboard']);
  };
