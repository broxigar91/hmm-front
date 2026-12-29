import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EconomyDonutChartComponent } from './economy-donut-chart.component';

describe('EconomyDonutChartComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EconomyDonutChartComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  function createChart(inputs: {
    title?: string;
    income?: number;
    expense?: number;
    scopeLabel?: string | null;
    loading?: boolean;
  }) {
    const fixture = TestBed.createComponent(EconomyDonutChartComponent);
    fixture.componentRef.setInput('title', inputs.title ?? 'Economía personal');
    fixture.componentRef.setInput('income', inputs.income ?? 0);
    fixture.componentRef.setInput('expense', inputs.expense ?? 0);
    if (inputs.scopeLabel !== undefined) {
      fixture.componentRef.setInput('scopeLabel', inputs.scopeLabel);
    }
    if (inputs.loading !== undefined) {
      fixture.componentRef.setInput('loading', inputs.loading);
    }
    fixture.detectChanges();
    return fixture;
  }

  it('renders empty state when income and expense are 0', () => {
    const fixture = createChart({ income: 0, expense: 0 });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.donut-center__label')?.textContent?.trim()).toBe('Sin datos');
    expect(el.querySelector('.donut-empty-note')?.textContent).toContain(
      'Sin movimientos registrados todavía.',
    );
    expect(el.querySelector('circle[stroke="var(--chart-income)"]')).toBeNull();
    expect(el.querySelector('circle[stroke="var(--chart-expense)"]')).toBeNull();
    expect(el.querySelector('svg desc')?.textContent).toContain('Sin movimientos registrados');
  });

  it('renders income-only state correctly', () => {
    const fixture = createChart({ income: 1200, expense: 0 });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.donut-empty-note')).toBeNull();
    expect(el.querySelector('.donut-center__label')?.textContent?.trim()).toBe('Balance');
    expect(el.querySelector('.donut-center__value')?.textContent?.trim()).toBe('+1,2k €');
    expect(el.querySelector('.donut-center__value')?.classList.contains('text-success')).toBe(true);
    expect(el.querySelector('circle[stroke="var(--chart-income)"]')).not.toBeNull();
    expect(el.querySelector('circle[stroke="var(--chart-expense)"]')).toBeNull();

    const pcts = Array.from(el.querySelectorAll('.donut-legend__pct')).map((n) =>
      n.textContent?.trim(),
    );
    expect(pcts).toEqual(['100%', '0%']);
  });

  it('renders expense-only state correctly', () => {
    const fixture = createChart({ income: 0, expense: 450 });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.donut-empty-note')).toBeNull();
    expect(el.querySelector('.donut-center__label')?.textContent?.trim()).toBe('Balance');
    expect(el.querySelector('.donut-center__value')?.classList.contains('text-danger')).toBe(true);
    expect(el.querySelector('circle[stroke="var(--chart-income)"]')).toBeNull();
    expect(el.querySelector('circle[stroke="var(--chart-expense)"]')).not.toBeNull();

    const pcts = Array.from(el.querySelectorAll('.donut-legend__pct')).map((n) =>
      n.textContent?.trim(),
    );
    expect(pcts).toEqual(['0%', '100%']);
  });

  it('renders mixed income and expense state with both arcs and exact percentages', () => {
    const fixture = createChart({ income: 1500, expense: 500, scopeLabel: 'Personal' });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.donut-empty-note')).toBeNull();
    expect(el.querySelector('.badge')?.textContent?.trim()).toBe('Personal');
    expect(el.querySelector('.donut-center__value')?.textContent?.trim()).toBe('+1,0k €');
    expect(el.querySelector('.donut-center__value')?.classList.contains('text-success')).toBe(true);

    const incomeCircle = el.querySelector('circle[stroke="var(--chart-income)"]');
    const expenseCircle = el.querySelector('circle[stroke="var(--chart-expense)"]');
    expect(incomeCircle).not.toBeNull();
    expect(expenseCircle).not.toBeNull();

    const pcts = Array.from(el.querySelectorAll('.donut-legend__pct')).map((n) =>
      n.textContent?.trim(),
    );
    expect(pcts).toEqual(['75%', '25%']);
    expect(el.querySelector('svg desc')?.textContent).toContain('75%');
    expect(el.querySelector('svg desc')?.textContent).toContain('25%');
  });

  it('renders skeleton placeholders while loading', () => {
    const fixture = createChart({ loading: true, income: 500, expense: 200 });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.skeleton--circle')).not.toBeNull();
    expect(el.querySelector('svg')).toBeNull();
  });
});
