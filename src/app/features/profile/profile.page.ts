import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ModuleRole } from '../../core/models/hmm.models';
import { AuthService } from '../../core/services/auth.service';
import { PushNotificationService } from '../../core/services/push-notification.service';
import { ToastService } from '../../core/services/toast.service';
import { extractApiErrorMessage } from '../../core/utils/api-error';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

function matchNewPassword(group: AbstractControl): ValidationErrors | null {
  const newPwd = group.get('newPassword')?.value as string | undefined;
  const confirm = group.get('confirmPassword')?.value as string | undefined;
  if (!confirm) return null;
  return newPwd === confirm ? null : { passwordMismatch: true };
}

const MODULE_OPTIONS: { role: ModuleRole; label: string; description: string }[] = [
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
  selector: 'hmm-profile-page',
  imports: [ReactiveFormsModule, PageHeaderComponent, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './profile.page.scss',
  template: `
    <hmm-page-header
      title="Mi perfil"
      subtitle="Administra tu foto de avatar, tus datos personales y la seguridad de tu cuenta."
    />

    <div class="profile-stack">
      <!-- Avatar -->
      <section class="card" aria-labelledby="profile-avatar-title">
        <h2 id="profile-avatar-title" class="section-title">Foto de perfil</h2>
        <div class="avatar-row">
          <hmm-avatar
            [src]="previewUrl() ?? auth.user()?.avatarUrl"
            [name]="auth.fullName() || 'Usuario'"
            [size]="88"
          />
          <div class="avatar-controls">
            <div class="avatar-actions">
              <label class="btn btn--secondary btn--sm file-btn">
                Seleccionar imagen
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  class="sr-only"
                  (change)="onFileSelected($event)"
                />
              </label>

              @if (selectedFile()) {
                <button
                  type="button"
                  class="btn btn--primary btn--sm"
                  [disabled]="savingAvatar()"
                  (click)="uploadAvatar()"
                >
                  @if (savingAvatar()) {
                    <span class="spinner" aria-hidden="true"></span>
                  }
                  Guardar foto
                </button>
              }

              @if (auth.user()?.avatarUrl) {
                <button
                  type="button"
                  class="btn btn--danger-outline btn--sm"
                  [disabled]="savingAvatar()"
                  (click)="removeAvatar()"
                >
                  Eliminar foto
                </button>
              }
            </div>
            <p class="field__hint">PNG, JPEG o WebP. Tamaño máximo: 2 MB.</p>
            @if (avatarError()) {
              <p class="field__error" role="alert">{{ avatarError() }}</p>
            }
          </div>
        </div>
      </section>

      <!-- Datos personales -->
      <section class="card" aria-labelledby="profile-info-title">
        <h2 id="profile-info-title" class="section-title">Datos personales</h2>

        @if (profileError()) {
          <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-4)">
            <span>{{ profileError() }}</span>
          </div>
        }

        <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="form-grid" novalidate>
          <div class="form-grid form-grid--2">
            <div class="field">
              <label class="field__label" for="prof-first">Nombre</label>
              <input
                id="prof-first"
                type="text"
                class="input"
                formControlName="firstName"
                autocomplete="given-name"
                [attr.aria-invalid]="profileForm.controls.firstName.invalid && profileForm.controls.firstName.touched ? 'true' : null"
              />
              @if (profileForm.controls.firstName.invalid && profileForm.controls.firstName.touched) {
                <span class="field__error">El nombre es obligatorio (máx. 100).</span>
              }
            </div>

            <div class="field">
              <label class="field__label" for="prof-last">Apellidos</label>
              <input
                id="prof-last"
                type="text"
                class="input"
                formControlName="lastName"
                autocomplete="family-name"
                [attr.aria-invalid]="profileForm.controls.lastName.invalid && profileForm.controls.lastName.touched ? 'true' : null"
              />
              @if (profileForm.controls.lastName.invalid && profileForm.controls.lastName.touched) {
                <span class="field__error">Los apellidos son obligatorios (máx. 100).</span>
              }
            </div>
          </div>

          <div class="field">
            <label class="field__label" for="prof-email">Correo electrónico</label>
            <input
              id="prof-email"
              type="email"
              class="input"
              [value]="auth.user()?.email || ''"
              disabled
            />
          </div>

          <div class="form-actions">
            <button
              type="submit"
              class="btn btn--primary"
              [disabled]="savingProfile() || profileForm.pristine"
            >
              @if (savingProfile()) {
                <span class="spinner" aria-hidden="true"></span>
                Guardando...
              } @else {
                Guardar cambios
              }
            </button>
          </div>
        </form>
      </section>

      <!-- Cambiar contraseña -->
      <section class="card" aria-labelledby="profile-pwd-title">
        <h2 id="profile-pwd-title" class="section-title">Cambiar contraseña</h2>

        @if (passwordError()) {
          <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-4)">
            <span>{{ passwordError() }}</span>
          </div>
        }

        <form [formGroup]="passwordForm" (ngSubmit)="savePassword()" class="form-grid" novalidate>
          <div class="field">
            <label class="field__label" for="pwd-current">Contraseña actual</label>
            <input
              id="pwd-current"
              type="password"
              class="input"
              formControlName="currentPassword"
              autocomplete="current-password"
            />
            @if (passwordForm.controls.currentPassword.invalid && passwordSubmitted()) {
              <span class="field__error">Introduce tu contraseña actual.</span>
            }
          </div>

          <div class="form-grid form-grid--2">
            <div class="field">
              <label class="field__label" for="pwd-new">Nueva contraseña</label>
              <input
                id="pwd-new"
                type="password"
                class="input"
                formControlName="newPassword"
                autocomplete="new-password"
              />
              <span class="field__hint">Mín. 8 caracteres, 1 letra y 1 número.</span>
              @if (passwordForm.controls.newPassword.invalid && passwordSubmitted()) {
                <span class="field__error">No cumple los requisitos de seguridad.</span>
              }
            </div>

            <div class="field">
              <label class="field__label" for="pwd-confirm">Confirmar nueva contraseña</label>
              <input
                id="pwd-confirm"
                type="password"
                class="input"
                formControlName="confirmPassword"
                autocomplete="new-password"
              />
              @if (passwordForm.errors?.['passwordMismatch'] && passwordSubmitted()) {
                <span class="field__error">Las contraseñas no coinciden.</span>
              }
            </div>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn--primary" [disabled]="savingPassword()">
              @if (savingPassword()) {
                <span class="spinner" aria-hidden="true"></span>
                Actualizando...
              } @else {
                Actualizar contraseña
              }
            </button>
          </div>
        </form>
      </section>

      <!-- Notificaciones -->
      <section class="card" aria-labelledby="profile-notifications-title">
        <div class="notif-header">
          <h2 id="profile-notifications-title" class="section-title" style="margin-bottom: 0">
            Notificaciones
          </h2>
          @switch (push.status()) {
            @case ('subscribed') {
              <span class="badge badge--success">Activas</span>
            }
            @case ('denied') {
              <span class="badge badge--danger">Bloqueadas</span>
            }
            @case ('unsupported') {
              <span class="badge badge--neutral">No soportadas en este modo</span>
            }
            @default {
              <span class="badge badge--warning">Pendientes de activar</span>
            }
          }
        </div>

        <p class="field__hint notif-desc">
          Recibe avisos en tiempo real y notificaciones push en este dispositivo cuando haya cambios
          en tu hogar.
        </p>

        @if (push.isIosNonStandalone()) {
          <div class="alert alert--info notif-alert" role="note">
            <span>
              En iPhone/iPad, añade esta app a la pantalla de inicio (Compartir → Añadir a pantalla
              de inicio) para activar las notificaciones.
            </span>
          </div>
        }

        @if (push.status() === 'denied') {
          <div class="alert alert--error notif-alert" role="note">
            <span>
              Has bloqueado las notificaciones en este navegador. Para volver a activarlas, abre
              los ajustes del sitio en la barra de direcciones o en la configuración de tu
              dispositivo y permite las notificaciones.
            </span>
          </div>
        }

        @if (push.error()) {
          <div class="alert alert--error notif-alert" role="alert">
            <span>{{ push.error() }}</span>
          </div>
        }

        <div class="notif-actions">
          @if (push.status() === 'subscribed') {
            <button
              type="button"
              class="btn btn--danger-outline"
              [disabled]="push.busy()"
              (click)="togglePushNotifications()"
            >
              @if (push.busy()) {
                <span class="spinner" aria-hidden="true"></span>
              }
              Desactivar notificaciones
            </button>
            <button
              type="button"
              class="btn btn--secondary"
              [disabled]="push.busy()"
              (click)="sendTestNotification()"
            >
              Enviar notificación de prueba
            </button>
          } @else {
            <button
              type="button"
              class="btn btn--primary"
              [disabled]="push.busy() || push.status() === 'unsupported' || push.status() === 'denied'"
              (click)="togglePushNotifications()"
            >
              @if (push.busy()) {
                <span class="spinner" aria-hidden="true"></span>
              }
              Activar notificaciones
            </button>
          }
        </div>
      </section>

      <!-- Módulos activos -->
      <section class="card" aria-labelledby="profile-modules-title">
        <div class="notif-header" style="display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); margin-bottom: var(--space-3)">
          <h2 id="profile-modules-title" class="section-title" style="margin: 0">Módulos activos</h2>
          @if (auth.isSuperAdmin()) {
            <span class="badge badge--primary">SuperAdmin</span>
          }
        </div>
        <p class="field__hint" style="margin-bottom: var(--space-3)">
          Elige qué módulos quieres ver en el menú y en tu panel principal.
          @if (auth.isSuperAdmin()) {
            <span>Como SuperAdmin tienes acceso completo a todos los módulos.</span>
          }
        </p>

        @if (modulesError()) {
          <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-3)">
            <span>{{ modulesError() }}</span>
          </div>
        }

        <div style="display: grid; gap: var(--space-2); margin-bottom: var(--space-4)">
          @for (option of moduleOptions; track option.role) {
            <label
              [attr.for]="'profile-module-' + option.role"
              style="display: flex; align-items: flex-start; gap: var(--space-3); padding: var(--space-3); border: 1px solid var(--color-border); border-radius: var(--radius-md); cursor: pointer"
            >
              <input
                [id]="'profile-module-' + option.role"
                type="checkbox"
                style="margin-top: 3px; width: 18px; height: 18px; accent-color: var(--color-primary)"
                [checked]="isModuleSelected(option.role)"
                [disabled]="savingModules()"
                (change)="toggleModule(option.role)"
              />
              <span style="display: flex; flex-direction: column; gap: 2px">
                <strong style="font-size: var(--text-sm)">{{ option.label }}</strong>
                <span class="field__hint">{{ option.description }}</span>
              </span>
            </label>
          }
        </div>

        <div class="form-actions">
          <button
            type="button"
            class="btn btn--primary"
            [disabled]="savingModules()"
            (click)="saveModules()"
          >
            @if (savingModules()) {
              <span class="spinner" aria-hidden="true"></span>
              Guardando...
            } @else {
              Guardar módulos
            }
          </button>
        </div>
      </section>

      <!-- Sesión -->
      <section class="card logout-card">
        <div>
          <h2 class="section-title" style="margin-bottom: 2px">Sesión</h2>
          <p class="field__hint">Cierra sesión de forma segura en este dispositivo.</p>
        </div>
        <button type="button" class="btn btn--danger-outline" (click)="auth.logout(true)">
          Cerrar sesión
        </button>
      </section>
    </div>
  `,
})
export class ProfilePage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly push = inject(PushNotificationService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  protected readonly selectedFile = signal<File | null>(null);
  protected readonly previewUrl = signal<string | null>(null);
  protected readonly avatarError = signal<string | null>(null);
  protected readonly savingAvatar = signal(false);

  protected readonly savingProfile = signal(false);
  protected readonly profileError = signal<string | null>(null);

  protected readonly savingPassword = signal(false);
  protected readonly passwordSubmitted = signal(false);
  protected readonly passwordError = signal<string | null>(null);

  protected readonly moduleOptions = MODULE_OPTIONS;
  protected readonly selectedModules = signal<Set<ModuleRole>>(new Set());
  protected readonly savingModules = signal(false);
  protected readonly modulesError = signal<string | null>(null);

  protected readonly profileForm = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
  });

  protected readonly passwordForm = this.fb.nonNullable.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.pattern(PASSWORD_RULE)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: [matchNewPassword] },
  );

  ngOnInit(): void {
    const current = this.auth.user();
    if (current) {
      this.profileForm.reset({
        firstName: current.firstName,
        lastName: current.lastName,
      });
      this.syncSelectedModules(current.roles ?? []);
    }
    this.auth.loadMe().subscribe({
      next: (user) => {
        this.profileForm.reset({
          firstName: user.firstName,
          lastName: user.lastName,
        });
        this.syncSelectedModules(user.roles ?? []);
      },
      error: () => {
        // Silencioso si ya hay datos locales
      },
    });
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.avatarError.set(null);
    if (!file) return;

    if (!ALLOWED_MIME.has(file.type)) {
      this.avatarError.set('Formato no permitido. Usa PNG, JPEG o WebP.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      this.avatarError.set('El archivo supera el tamaño máximo de 2 MB.');
      return;
    }

    this.selectedFile.set(file);
    const reader = new FileReader();
    reader.onload = () => this.previewUrl.set(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);
  }

  protected uploadAvatar(): void {
    const file = this.selectedFile();
    if (!file) return;

    this.savingAvatar.set(true);
    this.avatarError.set(null);
    this.auth.uploadAvatar(file).subscribe({
      next: () => {
        this.savingAvatar.set(false);
        this.selectedFile.set(null);
        this.previewUrl.set(null);
        this.toast.success('Foto de perfil actualizada.');
      },
      error: (err: unknown) => {
        this.savingAvatar.set(false);
        this.avatarError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected removeAvatar(): void {
    this.savingAvatar.set(true);
    this.avatarError.set(null);
    this.auth.deleteAvatar().subscribe({
      next: () => {
        this.savingAvatar.set(false);
        this.selectedFile.set(null);
        this.previewUrl.set(null);
        this.toast.success('Foto de perfil eliminada.');
      },
      error: (err: unknown) => {
        this.savingAvatar.set(false);
        this.avatarError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected saveProfile(): void {
    this.profileError.set(null);
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.savingProfile.set(true);
    const { firstName, lastName } = this.profileForm.getRawValue();
    this.auth.updateProfile({ firstName: firstName.trim(), lastName: lastName.trim() }).subscribe({
      next: (user) => {
        this.savingProfile.set(false);
        this.profileForm.reset({ firstName: user.firstName, lastName: user.lastName });
        this.toast.success('Perfil actualizado correctamente.');
      },
      error: (err: unknown) => {
        this.savingProfile.set(false);
        this.profileError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected savePassword(): void {
    this.passwordSubmitted.set(true);
    this.passwordError.set(null);
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.savingPassword.set(true);
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();
    this.auth.changePassword({ currentPassword, newPassword }).subscribe({
      next: () => {
        this.savingPassword.set(false);
        this.passwordSubmitted.set(false);
        this.passwordForm.reset();
        this.toast.success('Contraseña actualizada correctamente.');
      },
      error: (err: unknown) => {
        this.savingPassword.set(false);
        this.passwordError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected togglePushNotifications(): void {
    if (this.push.status() === 'subscribed') {
      void this.push.unsubscribe();
    } else {
      void this.push.subscribe();
    }
  }

  protected sendTestNotification(): void {
    void this.push.sendTestPush(true);
  }

  protected isModuleSelected(role: ModuleRole): boolean {
    return this.selectedModules().has(role);
  }

  protected toggleModule(role: ModuleRole): void {
    this.selectedModules.update((current) => {
      const next = new Set(current);
      if (next.has(role)) next.delete(role);
      else next.add(role);
      return next;
    });
  }

  protected saveModules(): void {
    this.savingModules.set(true);
    this.modulesError.set(null);
    const roles = Array.from(this.selectedModules());
    this.auth.updateRoles(roles).subscribe({
      next: (user) => {
        this.savingModules.set(false);
        this.syncSelectedModules(user.roles ?? []);
        this.toast.success('Módulos actualizados correctamente.');
      },
      error: (err: unknown) => {
        this.savingModules.set(false);
        this.modulesError.set(extractApiErrorMessage(err));
      },
    });
  }

  private syncSelectedModules(roles: readonly string[]): void {
    this.selectedModules.set(
      new Set(
        roles.filter((r): r is ModuleRole => r === 'Home' || r === 'Economy' || r === 'Kitchen'),
      ),
    );
  }
}
