import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ModuleRole } from '../../../core/models/hmm.models';
import { AuthService } from '../../../core/services/auth.service';
import { PushNotificationService } from '../../../core/services/push-notification.service';
import { RealtimeNotificationService } from '../../../core/services/realtime-notification.service';
import { AvatarComponent } from '../avatar/avatar.component';
import { ThemeToggleComponent } from '../theme-toggle/theme-toggle.component';

interface NavItem {
  path: string;
  label: string;
  shortLabel: string;
  icon: 'dashboard' | 'home' | 'economy' | 'kitchen' | 'profile';
  moduleRole?: ModuleRole;
}

const NAV_ITEMS: NavItem[] = [
  { path: '/dashboard', label: 'Inicio', shortLabel: 'Inicio', icon: 'dashboard' },
  { path: '/home', label: 'Hogar', shortLabel: 'Hogar', icon: 'home', moduleRole: 'Home' },
  {
    path: '/economy',
    label: 'Economía',
    shortLabel: 'Econ.',
    icon: 'economy',
    moduleRole: 'Economy',
  },
  {
    path: '/kitchen',
    label: 'Cocina',
    shortLabel: 'Cocina',
    icon: 'kitchen',
    moduleRole: 'Kitchen',
  },
  { path: '/profile', label: 'Perfil', shortLabel: 'Perfil', icon: 'profile' },
];

@Component({
  selector: 'hmm-app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AvatarComponent, ThemeToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app-shell.component.scss',
  template: `
    <a href="#main-content" class="sr-only skip-link">Saltar al contenido principal</a>

    <div class="shell">
      <!-- Sidebar Desktop (>= 1024px) -->
      <aside class="sidebar" aria-label="Navegación principal">
        <a routerLink="/dashboard" class="brand">
          <span class="brand__mark" aria-hidden="true">H</span>
          <span class="brand__text">
            <strong>HMM</strong>
            <small>Gestión del hogar</small>
          </span>
        </a>

        <nav class="sidebar__nav">
          @for (item of desktopNavItems(); track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="is-active"
              ariaCurrentWhenActive="page"
              class="nav-link"
            >
              <svg
                class="nav-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                @switch (item.icon) {
                  @case ('dashboard') {
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                  }
                  @case ('home') {
                    <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
                  }
                  @case ('economy') {
                    <circle cx="12" cy="12" r="9" />
                    <path d="M14.5 9.5a3 3 0 1 0 0 5M9 12h4" />
                  }
                  @case ('kitchen') {
                    <path d="M6 3v7a2 2 0 0 0 2 2v9M10 3v7a2 2 0 0 1-2 2M17 3c2 2.5 2 6.5 0 9v9" />
                  }
                }
              </svg>
              <span>{{ item.label }}</span>
            </a>
          }
        </nav>

        <div class="sidebar__footer">
          <a
            routerLink="/profile"
            routerLinkActive="is-active"
            ariaCurrentWhenActive="page"
            class="user-card"
          >
            <hmm-avatar [src]="auth.user()?.avatarUrl" [name]="auth.fullName()" [size]="36" />
            <div class="user-card__info">
              <span class="user-card__name">{{ auth.fullName() || 'Mi cuenta' }}</span>
              <span class="user-card__email">{{ auth.user()?.email }}</span>
              @if (auth.isSuperAdmin()) {
                <span class="badge badge--primary user-card__badge">SuperAdmin</span>
              }
            </div>
          </a>
          <hmm-theme-toggle [fullWidth]="true" />
          <button type="button" class="btn btn--ghost btn--sm btn--block" (click)="logout()">
            Cerrar sesión
          </button>
        </div>
      </aside>

      <!-- Topbar Mobile (< 1024px) -->
      <header class="topbar">
        <button
          type="button"
          class="btn btn--ghost btn--icon"
          aria-label="Abrir menú de navegación"
          (click)="openDrawer()"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>

        <a routerLink="/dashboard" class="topbar__brand">HMM</a>

        <div style="display: flex; align-items: center; gap: 0.25rem">
          <hmm-theme-toggle [compact]="true" />
          <a routerLink="/profile" aria-label="Ir a mi perfil">
            <hmm-avatar [src]="auth.user()?.avatarUrl" [name]="auth.fullName()" [size]="32" />
          </a>
        </div>
      </header>

      <!-- Drawer Mobile (<dialog> nativo) -->
      <dialog
        #drawerEl
        class="drawer"
        aria-label="Menú de navegación"
        (click)="onDrawerBackdrop($event)"
      >
        <div class="drawer__content">
          <div class="drawer__header">
            <a routerLink="/dashboard" class="brand" (click)="closeDrawer()">
              <span class="brand__mark" aria-hidden="true">H</span>
              <span class="brand__text">
                <strong>HMM</strong>
                <small>Gestión del hogar</small>
              </span>
            </a>
            <button
              type="button"
              class="btn btn--ghost btn--icon"
              aria-label="Cerrar menú"
              (click)="closeDrawer()"
            >
              ×
            </button>
          </div>

          <nav class="drawer__nav">
            @for (item of navItems(); track item.path) {
              <a
                [routerLink]="item.path"
                routerLinkActive="is-active"
                ariaCurrentWhenActive="page"
                class="nav-link"
                (click)="closeDrawer()"
              >
                <span>{{ item.label }}</span>
              </a>
            }
          </nav>

          <div class="drawer__footer">
            <div class="user-card">
              <hmm-avatar [src]="auth.user()?.avatarUrl" [name]="auth.fullName()" [size]="36" />
              <div class="user-card__info">
                <span class="user-card__name">{{ auth.fullName() }}</span>
                <span class="user-card__email">{{ auth.user()?.email }}</span>
                @if (auth.isSuperAdmin()) {
                  <span class="badge badge--primary user-card__badge">SuperAdmin</span>
                }
              </div>
            </div>
            <hmm-theme-toggle [fullWidth]="true" />
            <button type="button" class="btn btn--danger-outline btn--sm btn--block" (click)="logout()">
              Cerrar sesión
            </button>
          </div>
        </div>
      </dialog>

      <!-- Contenido principal -->
      <main id="main-content" class="main" tabindex="-1">
        <div class="main__inner">
          <router-outlet />
        </div>
      </main>

      <!-- Bottom Nav Mobile (< 1024px) -->
      <nav
        class="bottom-nav"
        aria-label="Navegación rápida"
        [style.grid-template-columns]="'repeat(' + navItems().length + ', 1fr)'"
      >
        @for (item of navItems(); track item.path) {
          <a
            [routerLink]="item.path"
            routerLinkActive="is-active"
            ariaCurrentWhenActive="page"
            class="bottom-nav__link"
          >
            <svg
              class="nav-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              @switch (item.icon) {
                @case ('dashboard') {
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                  <rect x="14" y="14" width="7" height="7" rx="1.5" />
                }
                @case ('home') {
                  <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
                }
                @case ('economy') {
                  <circle cx="12" cy="12" r="9" />
                  <path d="M14.5 9.5a3 3 0 1 0 0 5M9 12h4" />
                }
                @case ('kitchen') {
                  <path d="M6 3v7a2 2 0 0 0 2 2v9M10 3v7a2 2 0 0 1-2 2M17 3c2 2.5 2 6.5 0 9v9" />
                }
                @case ('profile') {
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 20a8 8 0 0 1 16 0" />
                }
              }
            </svg>
            <span>{{ item.shortLabel }}</span>
          </a>
        }
      </nav>
    </div>
  `,
})
export class AppShellComponent {
  protected readonly auth = inject(AuthService);
  private readonly realtime = inject(RealtimeNotificationService);
  private readonly push = inject(PushNotificationService);
  protected readonly navItems = computed(() =>
    NAV_ITEMS.filter((item) => !item.moduleRole || this.auth.hasModule(item.moduleRole)),
  );
  protected readonly desktopNavItems = computed(() =>
    this.navItems().filter((i) => i.icon !== 'profile'),
  );

  private readonly drawerRef = viewChild<ElementRef<HTMLDialogElement>>('drawerEl');

  constructor() {
    if (this.auth.isAuthenticated()) {
      this.realtime.initialize();
    }
    void this.push;
  }

  protected openDrawer(): void {
    this.drawerRef()?.nativeElement.showModal?.();
  }

  protected closeDrawer(): void {
    const el = this.drawerRef()?.nativeElement;
    if (el?.open) el.close?.();
  }

  protected onDrawerBackdrop(event: MouseEvent): void {
    const el = this.drawerRef()?.nativeElement;
    if (el && event.target === el) {
      this.closeDrawer();
    }
  }

  protected logout(): void {
    this.closeDrawer();
    this.auth.logout(true);
  }
}
