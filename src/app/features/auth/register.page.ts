import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { extractApiErrorMessage } from '../../core/utils/api-error';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle/theme-toggle.component';

const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value as string | undefined;
  const confirm = group.get('confirmPassword')?.value as string | undefined;
  if (!confirm) return null;
  return password === confirm ? null : { passwordMismatch: true };
}

@Component({
  selector: 'hmm-register-page',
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

        <h1 class="auth-title">Crear cuenta</h1>
        <p class="auth-subtitle">Organiza tus hogares y tu economía personal desde el primer día.</p>

        @if (errorMessage()) {
          <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-4)">
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <form class="auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="form-grid form-grid--2">
            <div class="field">
              <label class="field__label" for="reg-first">Nombre</label>
              <input
                id="reg-first"
                type="text"
                class="input"
                formControlName="firstName"
                autocomplete="given-name"
                [attr.aria-invalid]="isInvalid('firstName') ? 'true' : null"
              />
              @if (isInvalid('firstName')) {
                <span class="field__error">Obligatorio (máx. 100 caracteres).</span>
              }
            </div>

            <div class="field">
              <label class="field__label" for="reg-last">Apellidos</label>
              <input
                id="reg-last"
                type="text"
                class="input"
                formControlName="lastName"
                autocomplete="family-name"
                [attr.aria-invalid]="isInvalid('lastName') ? 'true' : null"
              />
              @if (isInvalid('lastName')) {
                <span class="field__error">Obligatorio (máx. 100 caracteres).</span>
              }
            </div>
          </div>

          <div class="field">
            <label class="field__label" for="reg-email">Correo electrónico</label>
            <input
              id="reg-email"
              type="email"
              class="input"
              formControlName="email"
              autocomplete="email"
              placeholder="tu@correo.com"
              [attr.aria-invalid]="isInvalid('email') ? 'true' : null"
            />
            @if (isInvalid('email')) {
              <span class="field__error">Introduce un correo electrónico válido.</span>
            }
          </div>

          <div class="field">
            <label class="field__label" for="reg-password">Contraseña</label>
            <div class="password-wrap">
              <input
                id="reg-password"
                [type]="showPassword() ? 'text' : 'password'"
                class="input"
                formControlName="password"
                autocomplete="new-password"
                [attr.aria-invalid]="isInvalid('password') ? 'true' : null"
                aria-describedby="reg-password-hint"
              />
              <button
                type="button"
                class="password-toggle"
                (click)="showPassword.set(!showPassword())"
              >
                {{ showPassword() ? 'Ocultar' : 'Mostrar' }}
              </button>
            </div>
            <span id="reg-password-hint" class="field__hint">
              Mínimo 8 caracteres con al menos una letra y un número.
            </span>
            @if (isInvalid('password')) {
              <span class="field__error">Debe tener al menos 8 caracteres, una letra y un número.</span>
            }
          </div>

          <div class="field">
            <label class="field__label" for="reg-confirm">Confirmar contraseña</label>
            <input
              id="reg-confirm"
              [type]="showPassword() ? 'text' : 'password'"
              class="input"
              formControlName="confirmPassword"
              autocomplete="new-password"
              [attr.aria-invalid]="hasMismatch() || isInvalid('confirmPassword') ? 'true' : null"
            />
            @if (hasMismatch()) {
              <span class="field__error">Las contraseñas no coinciden.</span>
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
              Creando cuenta...
            } @else {
              Crear cuenta
            }
          </button>
        </form>

        <p class="auth-footer">
          ¿Ya tienes cuenta? <a routerLink="/login">Inicia sesión</a>
        </p>
      </div>
    </main>
  `,
})
export class RegisterPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group(
    {
      firstName: ['', [Validators.required, Validators.maxLength(100)]],
      lastName: ['', [Validators.required, Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
      password: ['', [Validators.required, Validators.pattern(PASSWORD_RULE)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: [passwordMatchValidator] },
  );

  protected isInvalid(
    controlName: 'firstName' | 'lastName' | 'email' | 'password' | 'confirmPassword',
  ): boolean {
    const ctrl = this.form.controls[controlName];
    return ctrl.invalid && (ctrl.touched || this.submitted());
  }

  protected hasMismatch(): boolean {
    const confirmCtrl = this.form.controls.confirmPassword;
    return (
      Boolean(this.form.errors?.['passwordMismatch']) &&
      (confirmCtrl.touched || this.submitted())
    );
  }

  protected submit(): void {
    this.submitted.set(true);
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const { firstName, lastName, email, password } = this.form.getRawValue();
    this.auth
      .register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
      })
      .subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.toast.success(`¡Bienvenido/a, ${res.user.firstName}!`);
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
