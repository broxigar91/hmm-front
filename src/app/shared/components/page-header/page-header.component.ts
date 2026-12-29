import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'hmm-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div class="page-header__text">
        <h1 class="page-header__title">{{ title() }}</h1>
        @if (subtitle()) {
          <p class="page-header__subtitle">{{ subtitle() }}</p>
        }
      </div>
      <div class="page-header__actions">
        <ng-content select="[actions]" />
      </div>
    </header>
  `,
  styles: `
    .page-header {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: var(--space-4);
      margin-bottom: var(--space-6);
    }

    .page-header__title {
      font-size: clamp(1.375rem, 2.5vw, var(--text-2xl));
      font-weight: var(--weight-bold);
      line-height: var(--leading-tight);
      letter-spacing: -0.02em;
    }

    .page-header__subtitle {
      margin-top: var(--space-1);
      color: var(--color-text-secondary);
      font-size: var(--text-sm);
    }

    .page-header__actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    .page-header__actions:empty {
      display: none;
    }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
}
