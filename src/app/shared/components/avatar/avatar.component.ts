import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { getInitials } from '../../../core/utils/formatters';

@Component({
  selector: 'hmm-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="avatar"
      [style.width.px]="size()"
      [style.height.px]="size()"
      [style.font-size.px]="fontSize()"
    >
      @if (src() && !imageFailed()) {
        <img
          [src]="src()!"
          [alt]="'Foto de perfil de ' + name()"
          class="avatar__img"
          (error)="imageFailed.set(true)"
        />
      } @else {
        <span [attr.aria-label]="name()" role="img">{{ initials() }}</span>
      }
    </span>
  `,
  styles: `
    .avatar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      border-radius: var(--radius-full);
      background: var(--color-primary-soft);
      color: var(--color-primary-text);
      font-weight: var(--weight-bold);
      overflow: hidden;
      border: 1px solid var(--color-border);
      user-select: none;
    }

    .avatar__img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  `,
})
export class AvatarComponent {
  readonly src = input<string | null | undefined>(null);
  readonly name = input<string>('');
  readonly size = input<number>(36);

  protected readonly imageFailed = signal(false);
  protected readonly initials = computed(() => getInitials(this.name()));
  protected readonly fontSize = computed(() => Math.max(11, Math.round(this.size() * 0.36)));
}
