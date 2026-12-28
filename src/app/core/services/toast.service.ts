import { Injectable, signal } from '@angular/core';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly itemsSignal = signal<ToastItem[]>([]);
  readonly items = this.itemsSignal.asReadonly();

  show(
    message: string,
    variant: ToastVariant = 'info',
    options?: { durationMs?: number; actionLabel?: string; onAction?: () => void },
  ): number {
    const id = this.nextId++;
    const item: ToastItem = {
      id,
      message,
      variant,
      actionLabel: options?.actionLabel,
      onAction: options?.onAction,
    };

    this.itemsSignal.update((list) => [...list, item]);

    const duration =
      options?.durationMs ?? (variant === 'error' ? 7000 : options?.actionLabel ? 6000 : 4000);
    if (duration > 0) {
      globalThis.setTimeout(() => this.dismiss(id), duration);
    }

    return id;
  }

  success(
    message: string,
    options?: { durationMs?: number; actionLabel?: string; onAction?: () => void },
  ): number {
    return this.show(message, 'success', options);
  }

  error(message: string, durationMs = 7000): number {
    return this.show(message, 'error', { durationMs });
  }

  dismiss(id: number): void {
    this.itemsSignal.update((list) => list.filter((t) => t.id !== id));
  }

  triggerAction(item: ToastItem): void {
    this.dismiss(item.id);
    item.onAction?.();
  }
}
