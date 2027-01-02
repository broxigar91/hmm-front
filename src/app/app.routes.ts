import { Routes } from '@angular/router';
import { authGuard, guestGuard, moduleGuard, onboardingGuard } from './core/guards/auth.guard';
import { AppShellComponent } from './shared/components/app-shell/app-shell.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'onboarding',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/onboarding/onboarding.page').then((m) => m.OnboardingPage),
  },
  {
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        canActivate: [onboardingGuard],
        loadComponent: () =>
          import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'home',
        canActivate: [onboardingGuard, moduleGuard('Home')],
        loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
      },
      {
        path: 'economy',
        canActivate: [onboardingGuard, moduleGuard('Economy')],
        loadComponent: () => import('./features/economy/economy.page').then((m) => m.EconomyPage),
      },
      {
        path: 'kitchen',
        canActivate: [onboardingGuard, moduleGuard('Kitchen')],
        loadComponent: () => import('./features/kitchen/kitchen.page').then((m) => m.KitchenPage),
      },
      {
        path: 'profile',
        canActivate: [onboardingGuard],
        loadComponent: () => import('./features/profile/profile.page').then((m) => m.ProfilePage),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
