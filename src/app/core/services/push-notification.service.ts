import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom, take } from 'rxjs';
import { environment } from '../../../environments/environment';
import { extractApiErrorMessage } from '../utils/api-error';
import { ToastService } from './toast.service';

export type PushStatus = 'unsupported' | 'prompt' | 'granted' | 'denied' | 'subscribed';

interface PushPublicKeyResponse {
  publicKey: string;
}

interface PushSubscribeRequest {
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceLabel: string;
}

interface PushMessagePayload {
  title?: string;
  body?: string;
  message?: string;
  notification?: {
    title?: string;
    body?: string;
    data?: {
      route?: string;
    };
  };
  data?: {
    route?: string;
  };
}

@Injectable({ providedIn: 'root' })
export class PushNotificationService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly swPush = inject(SwPush, { optional: true });
  private readonly baseUrl = environment.apiUrl;

  private readonly hasActiveSubscription = signal(false);
  private readonly permissionState = signal<NotificationPermission | 'unsupported'>(
    this.readBrowserPermission(),
  );

  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly isIosNonStandalone = signal(this.detectIosNonStandalone());

  readonly isSupported = computed(
    () => Boolean(this.swPush?.isEnabled) && this.hasBrowserPushApis(),
  );

  readonly status = computed<PushStatus>(() => {
    if (!this.isSupported()) {
      return 'unsupported';
    }
    if (this.hasActiveSubscription()) {
      return 'subscribed';
    }
    const perm = this.permissionState();
    if (perm === 'denied') return 'denied';
    if (perm === 'granted') return 'granted';
    return 'prompt';
  });

  constructor() {
    this.bindSwPushStreams();
  }

  async subscribe(): Promise<boolean> {
    if (!this.isSupported() || !this.swPush) {
      this.error.set(
        'Las notificaciones push no están disponibles en este navegador o modo de ejecución.',
      );
      return false;
    }

    this.busy.set(true);
    this.error.set(null);

    try {
      const { publicKey } = await firstValueFrom(
        this.http.get<PushPublicKeyResponse>(`${this.baseUrl}/push/public-key`),
      );

      if (!publicKey) {
        throw new Error('No se recibió una clave pública válida del servidor.');
      }

      const subscription = await this.swPush.requestSubscription({
        serverPublicKey: publicKey,
      });

      const json = subscription.toJSON();
      const endpoint = json.endpoint ?? subscription.endpoint;
      const p256dh = json.keys?.['p256dh'] ?? '';
      const auth = json.keys?.['auth'] ?? '';

      if (!endpoint || !p256dh || !auth) {
        throw new Error('La suscripción del navegador está incompleta.');
      }

      const payload: PushSubscribeRequest = {
        endpoint,
        p256dh,
        auth,
        deviceLabel: this.buildDeviceLabel(),
      };

      await firstValueFrom(this.http.post(`${this.baseUrl}/push/subscribe`, payload));

      this.hasActiveSubscription.set(true);
      this.permissionState.set(this.readBrowserPermission());
      this.toast.success('Notificaciones activadas en este dispositivo.');
      return true;
    } catch (err: unknown) {
      const perm = this.readBrowserPermission();
      this.permissionState.set(perm);

      if (perm === 'denied') {
        this.error.set(
          'Has bloqueado las notificaciones. Puedes volver a permitirlas desde los ajustes del navegador.',
        );
      } else {
        this.error.set(
          extractApiErrorMessage(err, 'No se pudieron activar las notificaciones.'),
        );
      }
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  async unsubscribe(): Promise<boolean> {
    if (!this.swPush) {
      return false;
    }

    this.busy.set(true);
    this.error.set(null);

    try {
      let endpoint: string | undefined;
      try {
        const currentSub = await firstValueFrom(this.swPush.subscription.pipe(take(1)));
        endpoint = currentSub?.endpoint;
      } catch {
        endpoint = undefined;
      }

      if (endpoint) {
        await firstValueFrom(
          this.http.delete(`${this.baseUrl}/push/unsubscribe`, {
            params: { endpoint },
            body: { endpoint },
          }),
        );
      }

      await this.swPush.unsubscribe();
      this.hasActiveSubscription.set(false);
      this.permissionState.set(this.readBrowserPermission());
      this.toast.success('Notificaciones desactivadas en este dispositivo.');
      return true;
    } catch (err: unknown) {
      this.error.set(
        extractApiErrorMessage(err, 'No se pudieron desactivar las notificaciones.'),
      );
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  async sendTestPush(forcePush = true): Promise<boolean> {
    this.busy.set(true);
    this.error.set(null);

    try {
      await firstValueFrom(
        this.http.post(`${this.baseUrl}/push/test`, {}, { params: { forcePush: String(forcePush) } }),
      );
      this.toast.success('Notificación de prueba enviada.');
      return true;
    } catch (err: unknown) {
      this.error.set(
        extractApiErrorMessage(err, 'No se pudo enviar la notificación de prueba.'),
      );
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  private bindSwPushStreams(): void {
    if (!this.swPush?.isEnabled) {
      return;
    }

    this.swPush.subscription.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (sub) => {
        this.hasActiveSubscription.set(Boolean(sub));
        this.permissionState.set(this.readBrowserPermission());
      },
      error: () => {
        this.hasActiveSubscription.set(false);
      },
    });

    this.swPush.notificationClicks.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (event) => {
        const data = event.notification?.data as { route?: unknown } | undefined;
        if (typeof data?.route === 'string' && data.route.length > 0) {
          void this.router.navigateByUrl(data.route);
        }
      },
    });

    this.swPush.messages.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (rawMessage) => {
        const msg = rawMessage as PushMessagePayload | null | undefined;
        const title = msg?.notification?.title ?? msg?.title;
        const body = msg?.notification?.body ?? msg?.body ?? msg?.message;
        const text = [title, body].filter(Boolean).join(': ');
        if (text) {
          this.toast.show(text, 'info');
        }
      },
    });
  }

  private hasBrowserPushApis(): boolean {
    return (
      typeof globalThis.window !== 'undefined' &&
      'Notification' in globalThis.window &&
      typeof globalThis.navigator !== 'undefined' &&
      'serviceWorker' in globalThis.navigator
    );
  }

  private readBrowserPermission(): NotificationPermission | 'unsupported' {
    if (typeof globalThis.window === 'undefined' || !('Notification' in globalThis.window)) {
      return 'unsupported';
    }
    return globalThis.Notification.permission;
  }

  private detectIosNonStandalone(): boolean {
    if (typeof globalThis.navigator === 'undefined' || typeof globalThis.window === 'undefined') {
      return false;
    }

    const ua = globalThis.navigator.userAgent ?? '';
    const isIosDevice =
      /iPad|iPhone|iPod/i.test(ua) ||
      (globalThis.navigator.platform === 'MacIntel' && globalThis.navigator.maxTouchPoints > 1);

    if (!isIosDevice) {
      return false;
    }

    const isStandaloneMedia =
      typeof globalThis.window.matchMedia === 'function' &&
      globalThis.window.matchMedia('(display-mode: standalone)').matches;
    const isStandaloneNav = Boolean(
      (globalThis.navigator as Navigator & { standalone?: boolean }).standalone,
    );

    return !(isStandaloneMedia || isStandaloneNav);
  }

  private buildDeviceLabel(): string {
    if (typeof globalThis.navigator === 'undefined' || !globalThis.navigator.userAgent) {
      return 'Navegador web';
    }
    return globalThis.navigator.userAgent.slice(0, 120);
  }
}
