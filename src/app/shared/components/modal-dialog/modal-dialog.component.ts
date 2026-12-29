import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';

let nextDialogId = 1;

@Component({
  selector: 'hmm-modal-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialogEl
      class="hmm-dialog"
      [class.hmm-dialog--lg]="size() === 'lg'"
      [attr.aria-labelledby]="titleId"
      (cancel)="onCancel($event)"
      (click)="onBackdropClick($event)"
    >
      <div class="dialog__header">
        <h2 class="dialog__title" [id]="titleId">{{ title() }}</h2>
        <button
          type="button"
          class="btn btn--ghost btn--icon"
          aria-label="Cerrar ventana"
          (click)="closed.emit()"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div class="dialog__body">
        <ng-content />
      </div>
    </dialog>
  `,
})
export class ModalDialogComponent {
  readonly open = input<boolean>(false);
  readonly title = input.required<string>();
  readonly size = input<'md' | 'lg'>('md');
  readonly closed = output<void>();

  protected readonly titleId = `hmm-dialog-title-${nextDialogId++}`;
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');

  constructor() {
    effect(() => {
      const el = this.dialogRef()?.nativeElement;
      if (!el) return;
      if (this.open()) {
        if (!el.open) {
          el.showModal?.();
        }
      } else if (el.open) {
        el.close?.();
      }
    });
  }

  protected onCancel(event: Event): void {
    event.preventDefault();
    this.closed.emit();
  }

  protected onBackdropClick(event: MouseEvent): void {
    const el = this.dialogRef()?.nativeElement;
    if (el && event.target === el) {
      this.closed.emit();
    }
  }
}
