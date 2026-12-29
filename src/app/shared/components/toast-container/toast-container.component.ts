import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'hmm-toast-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-region" aria-live="polite" aria-atomic="false">
      @for (toast of toastService.items(); track toast.id) {
        <div
          class="toast"
          [class.toast--success]="toast.variant === 'success'"
          [class.toast--error]="toast.variant === 'error'"
          [class.toast--info]="toast.variant === 'info'"
          [attr.role]="toast.variant === 'error' ? 'alert' : 'status'"
        >
          <span class="toast__msg">{{ toast.message }}</span>
          <div class="toast__actions">
            @if (toast.actionLabel) {
              <button
                type="button"
                class="toast__action"
                (click)="toastService.triggerAction(toast)"
              >
                {{ toast.actionLabel }}
              </button>
            }
            <button
              type="button"
              class="toast__close"
              aria-label="Cerrar aviso"
              (click)="toastService.dismiss(toast.id)"
            >
              ×
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-region {
      position: fixed;
      right: var(--space-4);
      bottom: calc(var(--bottom-nav-height) + var(--space-4));
      z-index: var(--z-toast);
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
      width: min(calc(100% - 2rem), 360px);
      pointer-events: none;
    }

    @media (min-width: 1024px) {
      .toast-region {
        bottom: var(--space-5);
        right: var(--space-5);
      }
    }

    .toast {
      pointer-events: auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
      padding: var(--space-3) var(--space-4);
      border-radius: var(--radius-md);
      background: var(--color-text);
      color: var(--color-text-inverse);
      box-shadow: var(--shadow-md);
      font-size: var(--text-sm);
    }

    .toast--success {
      background: var(--color-primary-active);
    }

    .toast--error {
      background: var(--color-danger-hover);
    }

    .toast__actions {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      flex-shrink: 0;
    }

    .toast__action {
      border: 0;
      background: rgba(255, 255, 255, 0.18);
      color: var(--color-text-inverse);
      font-size: var(--text-xs);
      font-weight: var(--weight-semibold);
      padding: 0.25rem 0.5rem;
      border-radius: var(--radius-sm);
      cursor: pointer;
    }

    .toast__close {
      border: 0;
      background: transparent;
      color: var(--color-text-inverse);
      font-size: 1.15rem;
      line-height: 1;
      padding: 0 0.2rem;
      cursor: pointer;
    }
  `,
})
export class ToastContainerComponent {
  protected readonly toastService = inject(ToastService);
}
