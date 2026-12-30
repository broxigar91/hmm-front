import { DestroyRef, Injectable, Injector, effect, inject, signal } from '@angular/core';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';

export interface RealtimeDataChange {
  scope: string;
  homeId?: number;
  at: number;
}

interface RealtimeNotificationPayload {
  title?: string;
  message?: string;
  body?: string;
}

interface RealtimeDataChangePayload {
  scope?: string;
  homeId?: number;
}

@Injectable({ providedIn: 'root' })
export class RealtimeNotificationService {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);

  private hubConnection: HubConnection | null = null;
  private activeToken: string | null = null;
  private initialized = false;

  readonly connected = signal(false);
  readonly lastDataChange = signal<RealtimeDataChange | null>(null);

  private readonly visibilityHandler = () => {
    void this.sendVisibility();
  };

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (typeof globalThis.document !== 'undefined') {
        globalThis.document.removeEventListener('visibilitychange', this.visibilityHandler);
      }
      void this.disconnect();
    });
  }

  initialize(): void {
    if (this.initialized) return;
    this.initialized = true;

    if (typeof globalThis.document !== 'undefined') {
      globalThis.document.addEventListener('visibilitychange', this.visibilityHandler);
    }

    effect(
      () => {
        const token = this.auth.token();
        if (token) {
          if (token !== this.activeToken || !this.hubConnection) {
            void this.connect(token);
          }
        } else {
          void this.disconnect();
        }
      },
      { injector: this.injector },
    );
  }

  private async connect(token: string): Promise<void> {
    if (typeof globalThis.window === 'undefined') return;

    await this.disconnect();
    this.activeToken = token;

    const connection = new HubConnectionBuilder()
      .withUrl('/hubs/notifications', {
        accessTokenFactory: () => this.auth.token() ?? '',
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on('notificationReceived', (payload: RealtimeNotificationPayload | string) => {
      if (typeof payload === 'string') {
        if (payload) this.toast.show(payload, 'info');
        return;
      }
      const title = payload?.title;
      const body = payload?.message ?? payload?.body;
      const text = [title, body].filter(Boolean).join(': ');
      if (text) {
        this.toast.show(text, 'info');
      }
    });

    connection.on('dataChanged', (payload: RealtimeDataChangePayload) => {
      if (!payload?.scope) return;
      this.lastDataChange.set({
        scope: payload.scope,
        homeId: payload.homeId,
        at: Date.now(),
      });
    });

    connection.onreconnected(() => {
      this.connected.set(true);
      void this.sendVisibility();
    });

    connection.onreconnecting(() => {
      this.connected.set(false);
    });

    connection.onclose(() => {
      this.connected.set(false);
    });

    this.hubConnection = connection;

    try {
      await connection.start();
      if (this.hubConnection === connection) {
        this.connected.set(true);
        await this.sendVisibility();
      }
    } catch {
      if (this.hubConnection === connection) {
        this.connected.set(false);
      }
    }
  }

  private async disconnect(): Promise<void> {
    const connection = this.hubConnection;
    this.hubConnection = null;
    this.activeToken = null;
    this.connected.set(false);

    if (connection) {
      try {
        await connection.stop();
      } catch {
        // Ignorar errores al cerrar la conexión
      }
    }
  }

  private async sendVisibility(): Promise<void> {
    if (
      typeof globalThis.document === 'undefined' ||
      !this.hubConnection ||
      this.hubConnection.state !== HubConnectionState.Connected
    ) {
      return;
    }

    try {
      await this.hubConnection.invoke(
        'SetVisibility',
        globalThis.document.visibilityState === 'visible',
      );
    } catch {
      // Ignorar si el hub se desconectó justo antes de invocar
    }
  }
}
