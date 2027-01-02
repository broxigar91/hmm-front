import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ModuleRole } from '../../core/models/hmm.models';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { extractApiErrorMessage } from '../../core/utils/api-error';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle/theme-toggle.component';

interface ModuleOption {
  role: ModuleRole;
  label: string;
  description: string;
}

const MODULE_OPTIONS: ModuleOption[] = [
  {
    role: 'Home',
    label: 'Hogar',
    description: 'Hogares, miembros, tareas con prioridades y lista de la compra.',
  },
  {
    role: 'Economy',
    label: 'Economía',
    description: 'Control de entradas y salidas personales y del hogar.',
  },
  {
    role: 'Kitchen',
    label: 'Cocina',
    description: 'Catálogo de productos y recetas con ingredientes.',
  },
];

@Component({
  selector: 'hmm-onboarding-page',
  imports: [ThemeToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './onboarding.page.scss',
  template: `
    <main class="onboarding-page">
      <div class="onboarding-card">
        <div class="onboarding-brand">
          <div class="onboarding-brand__group">
            <span class="onboarding-brand__mark" aria-hidden="true">H</span>
            <span class="onboarding-brand__name">HMM</span>
          </div>
          <hmm-theme-toggle [compact]="true" />
        </div>

        <h1 class="onboarding-title">
          ¡Bienvenido/a{{ auth.user()?.firstName ? ', ' + auth.user()?.firstName : '' }}!
        </h1>
        <p class="onboarding-subtitle">
          Elige los módulos que quieres activar. Podrás cambiarlos en cualquier momento desde tu
          perfil.
        </p>

        @if (errorMessage()) {
          <div class="alert alert--error onboarding-alert" role="alert">
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <form (submit)="submit($event)" novalidate>
          <fieldset class="module-fieldset" [disabled]="submitting()">
            <legend class="sr-only">Selecciona tus módulos</legend>
            <div class="module-list">
              @for (option of moduleOptions; track option.role) {
                <label
                  class="module-option"
                  [class.is-selected]="isSelected(option.role)"
                  [class.is-disabled]="submitting()"
                  [attr.for]="'onboarding-module-' + option.role"
                >
                  <input
                    [id]="'onboarding-module-' + option.role"
                    type="checkbox"
                    class="module-option__checkbox"
                    [checked]="isSelected(option.role)"
                    (change)="toggle(option.role)"
                  />
                  <span class="module-option__body">
                    <span class="module-option__label">{{ option.label }}</span>
                    <span class="module-option__desc">{{ option.description }}</span>
                  </span>
                </label>
              }
            </div>
          </fieldset>

          <button
            type="submit"
            class="btn btn--primary btn--block"
            [disabled]="submitting()"
            [attr.aria-busy]="submitting() ? 'true' : null"
          >
            @if (submitting()) {
              <span class="spinner" aria-hidden="true"></span>
              Guardando...
            } @else {
              Guardar y continuar
            }
          </button>

          <p class="onboarding-hint">
            Puedes continuar aunque no selecciones ningún módulo y configurarlos más tarde.
          </p>
        </form>
      </div>
    </main>
  `,
})
export class OnboardingPage {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly moduleOptions = MODULE_OPTIONS;
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly selectedRoles = signal<Set<ModuleRole>>(
    new Set(
      this.auth
        .roles()
        .filter((r): r is ModuleRole => r === 'Home' || r === 'Economy' || r === 'Kitchen'),
    ),
  );

  protected isSelected(role: ModuleRole): boolean {
    return this.selectedRoles().has(role);
  }

  protected toggle(role: ModuleRole): void {
    this.selectedRoles.update((current) => {
      const next = new Set(current);
      if (next.has(role)) next.delete(role);
      else next.add(role);
      return next;
    });
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;

    this.submitting.set(true);
    this.errorMessage.set(null);

    const roles = Array.from(this.selectedRoles());
    this.auth.updateRoles(roles).subscribe({
      next: () => {
        this.submitting.set(false);
        this.toast.success('Módulos configurados correctamente.');
        void this.router.navigateByUrl('/dashboard');
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }
}
