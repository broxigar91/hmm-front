import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ModalDialogComponent } from '../modal-dialog/modal-dialog.component';

@Component({
  selector: 'hmm-confirm-dialog',
  imports: [ModalDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <hmm-modal-dialog [open]="open()" [title]="title()" (closed)="onCancel()">
      <p class="confirm-msg">{{ message() }}</p>
      <div class="form-actions" style="margin-top: var(--space-5)">
        <button
          type="button"
          class="btn btn--secondary"
          [disabled]="busy()"
          (click)="onCancel()"
        >
          {{ cancelLabel() }}
        </button>
        <button
          type="button"
          class="btn"
          [class.btn--danger]="danger()"
          [class.btn--primary]="!danger()"
          [disabled]="busy()"
          [attr.aria-busy]="busy() ? 'true' : null"
          (click)="confirmed.emit()"
        >
          @if (busy()) {
            <span class="spinner" aria-hidden="true"></span>
          }
          {{ confirmLabel() }}
        </button>
      </div>
    </hmm-modal-dialog>
  `,
  styles: `
    .confirm-msg {
      color: var(--color-text-secondary);
      font-size: var(--text-sm);
      line-height: var(--leading-normal);
    }
  `,
})
export class ConfirmDialogComponent {
  readonly open = input<boolean>(false);
  readonly title = input<string>('Confirmar acción');
  readonly message = input<string>('¿Estás seguro de que quieres continuar?');
  readonly confirmLabel = input<string>('Confirmar');
  readonly cancelLabel = input<string>('Cancelar');
  readonly danger = input<boolean>(true);
  readonly busy = input<boolean>(false);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected onCancel(): void {
    if (!this.busy()) {
      this.cancelled.emit();
    }
  }
}
