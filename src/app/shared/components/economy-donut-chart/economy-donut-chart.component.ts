import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatCurrency } from '../../../core/utils/formatters';

const RADIUS = 46;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
let nextChartUid = 1;

@Component({
  selector: 'hmm-economy-donut-chart',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './economy-donut-chart.component.scss',
  template: `
    <article class="donut-card" [class.donut-card--lg]="size() === 'lg'">
      @if (loading()) {
        <div class="donut-card__header">
          <div class="skeleton skeleton--title"></div>
        </div>
        <div class="donut-layout">
          <div class="skeleton skeleton--circle" [style.width.px]="ringPx()" [style.height.px]="ringPx()"></div>
          <div class="donut-skeleton-lines">
            <div class="skeleton skeleton--line"></div>
            <div class="skeleton skeleton--line"></div>
            <div class="skeleton skeleton--line"></div>
          </div>
        </div>
      } @else {
        <div class="donut-card__header">
          <div class="donut-card__title-group">
            <h3 class="donut-card__title">{{ title() }}</h3>
            @if (scopeLabel()) {
              <span class="badge badge--primary">{{ scopeLabel() }}</span>
            }
          </div>
          @if (detailsLink()) {
            <a class="donut-card__link" [routerLink]="detailsLink()" [queryParams]="detailsQueryParams()">
              Ver →
            </a>
          }
        </div>

        <div class="donut-layout">
          <div class="donut-ring" [style.width.px]="ringPx()" [style.height.px]="ringPx()">
            <svg
              class="donut-svg"
              viewBox="0 0 120 120"
              role="img"
              [attr.aria-labelledby]="titleId + ' ' + descId"
            >
              <title [id]="titleId">Resumen económico de {{ title() }}</title>
              <desc [id]="descId">{{ accessibleDescription() }}</desc>

              <circle
                cx="60"
                cy="60"
                [attr.r]="radius"
                fill="none"
                stroke="var(--chart-empty)"
                stroke-width="16"
              />

              @if (hasMovements()) {
                @if (incomeArc() > 0) {
                  <circle
                    cx="60"
                    cy="60"
                    [attr.r]="radius"
                    fill="none"
                    stroke="var(--chart-income)"
                    stroke-width="16"
                    [attr.stroke-dasharray]="incomeArc() + ' ' + circumference"
                    stroke-dashoffset="0"
                    transform="rotate(-90 60 60)"
                  />
                }
                @if (expenseArc() > 0) {
                  <circle
                    cx="60"
                    cy="60"
                    [attr.r]="radius"
                    fill="none"
                    stroke="var(--chart-expense)"
                    stroke-width="16"
                    [attr.stroke-dasharray]="expenseArc() + ' ' + circumference"
                    [attr.stroke-dashoffset]="expenseOffset()"
                    transform="rotate(-90 60 60)"
                  />
                }
              }
            </svg>

            <div class="donut-center" aria-hidden="true">
              <span class="donut-center__label">{{ hasMovements() ? 'Balance' : 'Sin datos' }}</span>
              <span
                class="donut-center__value tabular-nums"
                [class.text-success]="hasMovements() && balance() >= 0"
                [class.text-danger]="hasMovements() && balance() < 0"
              >
                {{ balanceCompact() }}
              </span>
            </div>
          </div>

          <dl class="donut-legend">
            <div class="donut-legend__row">
              <dt class="donut-legend__term">
                <span class="donut-dot donut-dot--income" aria-hidden="true"></span>
                Ingresos
              </dt>
              <dd class="donut-legend__val tabular-nums">
                <span class="text-success">{{ incomeFormatted() }}</span>
                <span class="donut-legend__pct">{{ incomePct() }}%</span>
              </dd>
            </div>
            <div class="donut-legend__row">
              <dt class="donut-legend__term">
                <span class="donut-dot donut-dot--expense" aria-hidden="true"></span>
                Gastos
              </dt>
              <dd class="donut-legend__val tabular-nums">
                <span class="text-danger">{{ expenseFormatted() }}</span>
                <span class="donut-legend__pct">{{ expensePct() }}%</span>
              </dd>
            </div>
            <div class="donut-legend__row donut-legend__row--balance">
              <dt class="donut-legend__term">Balance</dt>
              <dd
                class="donut-legend__val donut-legend__val--bold tabular-nums"
                [class.text-success]="balance() >= 0"
                [class.text-danger]="balance() < 0"
              >
                {{ balanceFormatted() }}
              </dd>
            </div>
          </dl>
        </div>

        @if (!hasMovements()) {
          <p class="donut-empty-note">Sin movimientos registrados todavía.</p>
        }
      }
    </article>
  `,
})
export class EconomyDonutChartComponent {
  readonly title = input.required<string>();
  readonly scopeLabel = input<string | null>(null);
  readonly income = input<number>(0);
  readonly expense = input<number>(0);
  readonly size = input<'sm' | 'lg'>('sm');
  readonly loading = input<boolean>(false);
  readonly detailsLink = input<string | null>(null);
  readonly detailsQueryParams = input<Record<string, string | number> | null>(null);

  protected readonly radius = RADIUS;
  protected readonly circumference = CIRCUMFERENCE;
  private readonly uid = nextChartUid++;
  protected readonly titleId = `hmm-donut-title-${this.uid}`;
  protected readonly descId = `hmm-donut-desc-${this.uid}`;

  protected readonly ringPx = computed(() => (this.size() === 'lg' ? 148 : 116));

  protected readonly safeIncome = computed(() => Math.max(0, Number(this.income()) || 0));
  protected readonly safeExpense = computed(() => Math.max(0, Number(this.expense()) || 0));
  protected readonly total = computed(() => this.safeIncome() + this.safeExpense());
  protected readonly balance = computed(() => this.safeIncome() - this.safeExpense());
  protected readonly hasMovements = computed(() => this.total() > 0);

  protected readonly incomeRatio = computed(() =>
    this.hasMovements() ? this.safeIncome() / this.total() : 0,
  );
  protected readonly expenseRatio = computed(() =>
    this.hasMovements() ? this.safeExpense() / this.total() : 0,
  );

  private readonly gap = computed(() =>
    this.safeIncome() > 0 && this.safeExpense() > 0 ? 3 : 0,
  );

  protected readonly incomeArc = computed(() =>
    this.hasMovements() ? Math.max(0, this.incomeRatio() * CIRCUMFERENCE - this.gap()) : 0,
  );
  protected readonly expenseArc = computed(() =>
    this.hasMovements() ? Math.max(0, this.expenseRatio() * CIRCUMFERENCE - this.gap()) : 0,
  );
  protected readonly expenseOffset = computed(() => -(this.incomeRatio() * CIRCUMFERENCE));

  protected readonly incomePct = computed(() => Math.round(this.incomeRatio() * 100));
  protected readonly expensePct = computed(() => Math.round(this.expenseRatio() * 100));

  protected readonly incomeFormatted = computed(() => formatCurrency(this.safeIncome(), true));
  protected readonly expenseFormatted = computed(() =>
    this.safeExpense() > 0 ? `-${formatCurrency(this.safeExpense())}` : formatCurrency(0),
  );
  protected readonly balanceFormatted = computed(() => formatCurrency(this.balance(), true));
  protected readonly balanceCompact = computed(() => {
    const val = this.balance();
    const abs = Math.abs(val);
    if (abs >= 1000) {
      const sign = val > 0 ? '+' : val < 0 ? '-' : '';
      return `${sign}${(abs / 1000).toFixed(1).replace('.', ',')}k €`;
    }
    return formatCurrency(val, true).replace(',00', '');
  });

  protected readonly accessibleDescription = computed(() => {
    if (!this.hasMovements()) {
      return 'Sin movimientos registrados. Ingresos: 0,00 €. Gastos: 0,00 €. Balance: 0,00 €.';
    }
    return `Ingresos: ${this.incomeFormatted()} (${this.incomePct()}%). Gastos: ${this.expenseFormatted()} (${this.expensePct()}%). Balance: ${this.balanceFormatted()}.`;
  });
}
