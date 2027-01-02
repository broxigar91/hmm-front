import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { extractApiErrorMessage } from '../../core/utils/api-error';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle/theme-toggle.component';

@Component({
  selector: 'hmm-login-page',
  imports: [ReactiveFormsModule, RouterLink, ThemeToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth.scss',
  template: `
    <main class="auth-page">
      <div class="auth-card">
        <div class="auth-brand" style="justify-content: space-between; width: 100%">
          <div style="display: flex; align-items: center; gap: var(--space-3)">
            <span class="auth-brand__mark" aria-hidden="true">H</span>
            <span style="font-weight: 700; font-size: 1.25rem">HMM</span>
          </div>
          <hmm-theme-toggle [compact]="true" />
        </div>

        <h1 class="auth-title">Iniciar sesión</h1>
        <p class="auth-subtitle">Accede a tus hogares, tareas, economía y cocina.</p>

        @if (errorMessage()) {
          <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-4)">
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <form class="auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="field">
            <label class="field__label" for="login-email">Correo electrónico</label>
            <input
              id="login-email"
              type="email"
              class="input"
              formControlName="email"
              autocomplete="email"
              placeholder="tu@correo.com"
              [attr.aria-invalid]="isInvalid('email') ? 'true' : null"
              [attr.aria-describedby]="isInvalid('email') ? 'login-email-error' : null"
            />
            @if (isInvalid('email')) {
              <span id="login-email-error" class="field__error">
                Introduce un correo electrónico válido.
              </span>
            }
          </div>

          <div class="field">
            <label class="field__label" for="login-password">Contraseña</label>
            <div class="password-wrap">
              <input
                id="login-password"
                [type]="showPassword() ? 'text' : 'password'"
                class="input"
                formControlName="password"
                autocomplete="current-password"
                [attr.aria-invalid]="isInvalid('password') ? 'true' : null"
                [attr.aria-describedby]="isInvalid('password') ? 'login-password-error' : null"
              />
              <button
                type="button"
                class="password-toggle"
                (click)="showPassword.set(!showPassword())"
                [attr.aria-label]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
              >
                {{ showPassword() ? 'Ocultar' : 'Mostrar' }}
              </button>
            </div>
            @if (isInvalid('password')) {
              <span id="login-password-error" class="field__error">
                La contraseña es obligatoria.
              </span>
            }
          </div>

          <button
            type="submit"
            class="btn btn--primary btn--block"
            [disabled]="submitting()"
            [attr.aria-busy]="submitting() ? 'true' : null"
          >
            @if (submitting()) {
              <span class="spinner" aria-hidden="true"></span>
              Iniciando sesión...
            } @else {
              Iniciar sesión
            }
          </button>
        </form>

        <p class="auth-footer">
          ¿No tienes cuenta? <a routerLink="/register">Crear una cuenta</a>
        </p>
      </div>
    </main>
  `,
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected isInvalid(controlName: 'email' | 'password'): boolean {
    const ctrl = this.form.controls[controlName];
    return ctrl.invalid && (ctrl.touched || this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const { email, password } = this.form.getRawValue();
    this.auth.login({ email: email.trim(), password }).subscribe({
      next: (res) => {
        this.submitting.set(false);
        const target = res.user.hasCompletedOnboarding ? '/dashboard' : '/onboarding';
        void this.router.navigateByUrl(target);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }
}
