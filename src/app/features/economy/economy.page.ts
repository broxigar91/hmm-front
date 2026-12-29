import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  ECONOMIC_ENTRY_TYPES,
  EXPENSE_ENTRY_TYPES,
  EconomicEntryDto,
  EconomicEntryType,
  EconomySummaryDto,
} from '../../core/models/hmm.models';
import { EconomyService } from '../../core/services/economy.service';
import { ToastService } from '../../core/services/toast.service';
import { extractApiErrorMessage } from '../../core/utils/api-error';
import { ECONOMIC_ENTRY_TYPE_LABELS, isIncomeType } from '../../core/utils/enum-labels';
import { formatCurrency, formatDate, getTodayIso } from '../../core/utils/formatters';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { EconomyDonutChartComponent } from '../../shared/components/economy-donut-chart/economy-donut-chart.component';
import { ModalDialogComponent } from '../../shared/components/modal-dialog/modal-dialog.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

@Component({
  selector: 'hmm-economy-page',
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    EconomyDonutChartComponent,
    ModalDialogComponent,
    ConfirmDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './economy.page.scss',
  template: `
    <hmm-page-header
      title="Economía"
      subtitle="Controla tus ingresos y gastos personales y de cada hogar."
    >
      <div actions>
        <button
          type="button"
          class="btn btn--primary"
          [disabled]="!selectedEconomy()"
          (click)="openCreateModal()"
        >
          + Nuevo movimiento
        </button>
      </div>
    </hmm-page-header>

    @if (errorMessage()) {
      <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-4)">
        <span>{{ errorMessage() }}</span>
        <button type="button" class="btn btn--secondary btn--sm" (click)="loadEconomies()">
          Reintentar
        </button>
      </div>
    }

    <!-- Selector de economía -->
    @if (economies().length > 0) {
      <div class="economy-selector" role="tablist" aria-label="Seleccionar economía">
        @for (eco of economies(); track eco.economyId) {
          <button
            type="button"
            role="tab"
            class="economy-pill"
            [attr.aria-selected]="selectedEconomyId() === eco.economyId"
            (click)="selectEconomy(eco.economyId)"
          >
            {{ eco.label }}
            <span class="badge badge--neutral">{{ eco.scope === 'Personal' ? 'Personal' : 'Hogar' }}</span>
          </button>
        }
      </div>
    }

    <!-- Donut grande -->
    <div style="margin-bottom: var(--space-5)">
      <hmm-economy-donut-chart
        [title]="selectedEconomy()?.label || 'Economía'"
        [scopeLabel]="selectedEconomy() ? (selectedEconomy()!.scope === 'Personal' ? 'Personal' : 'Hogar') : null"
        [income]="filteredIncome()"
        [expense]="filteredExpenses()"
        size="lg"
        [loading]="loadingEconomies() || loadingEntries()"
      />
    </div>

    <!-- Filtros -->
    <section class="card" style="margin-bottom: var(--space-5)" aria-label="Filtros de movimientos">
      <div class="filter-bar">
        <div class="field">
          <label class="field__label" for="eco-filter-type">Tipo</label>
          <select
            id="eco-filter-type"
            class="select"
            [value]="filterType()"
            (change)="onFilterTypeChange($event)"
          >
            <option value="">Todos los tipos</option>
            @for (t of allTypes; track t) {
              <option [value]="t">{{ entryLabels[t] }}</option>
            }
          </select>
        </div>

        <div class="field">
          <label class="field__label" for="eco-filter-from">Desde</label>
          <input
            id="eco-filter-from"
            type="date"
            class="input"
            [value]="filterFrom()"
            (change)="onFilterFromChange($event)"
          />
        </div>

        <div class="field">
          <label class="field__label" for="eco-filter-to">Hasta</label>
          <input
            id="eco-filter-to"
            type="date"
            class="input"
            [value]="filterTo()"
            (change)="onFilterToChange($event)"
          />
        </div>

        @if (hasFilters()) {
          <button type="button" class="btn btn--ghost btn--sm" (click)="clearFilters()">
            Limpiar filtros
          </button>
        }
      </div>
    </section>

    <!-- Listado de movimientos -->
    <section class="card card--flush" aria-label="Movimientos económicos">
      @if (loadingEntries()) {
        <div style="padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-3)">
          <div class="skeleton skeleton--line"></div>
          <div class="skeleton skeleton--line"></div>
          <div class="skeleton skeleton--line"></div>
        </div>
      } @else if (entries().length === 0) {
        <div class="empty-state">
          <p class="empty-state__title">No hay movimientos para mostrar</p>
          <p class="empty-state__desc">
            @if (hasFilters()) {
              Prueba a limpiar los filtros o registra un nuevo movimiento.
            } @else {
              Registra tu primer ingreso o gasto en esta economía.
            }
          </p>
          @if (hasFilters()) {
            <button type="button" class="btn btn--secondary btn--sm" (click)="clearFilters()">
              Limpiar filtros
            </button>
          } @else {
            <button type="button" class="btn btn--primary btn--sm" (click)="openCreateModal()">
              + Nuevo movimiento
            </button>
          }
        </div>
      } @else {
        <!-- Tabla desktop -->
        <div class="desktop-only table-wrap">
          <table class="table">
            <caption class="sr-only">Movimientos económicos</caption>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Categoría</th>
                <th scope="col">Descripción</th>
                <th scope="col" class="table__num">Importe</th>
                <th scope="col" style="text-align: right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (entry of entries(); track entry.id) {
                <tr>
                  <td class="tabular-nums">{{ formatDate(entry.date) }}</td>
                  <td>
                    <span
                      class="badge"
                      [class.badge--success]="isIncome(entry.eeType)"
                      [class.badge--neutral]="!isIncome(entry.eeType)"
                    >
                      {{ entryLabels[entry.eeType] }}
                    </span>
                  </td>
                  <td class="text-secondary">{{ entry.description || '—' }}</td>
                  <td
                    class="table__num tabular-nums"
                    [class.text-success]="isIncome(entry.eeType)"
                    [class.text-danger]="!isIncome(entry.eeType)"
                    style="font-weight: 600"
                  >
                    {{ isIncome(entry.eeType) ? formatCurrency(entry.value, true) : '-' + formatCurrency(entry.value) }}
                  </td>
                  <td>
                    <div class="table__actions">
                      <button type="button" class="btn btn--ghost btn--sm" (click)="openEditModal(entry)">
                        Editar
                      </button>
                      <button
                        type="button"
                        class="btn btn--ghost btn--sm text-danger"
                        (click)="entryToDelete.set(entry)"
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <!-- Tarjetas móvil -->
        <ul class="mobile-only entry-cards">
          @for (entry of entries(); track entry.id) {
            <li class="entry-card">
              <div class="entry-card__top">
                <div>
                  <span
                    class="badge"
                    [class.badge--success]="isIncome(entry.eeType)"
                    [class.badge--neutral]="!isIncome(entry.eeType)"
                  >
                    {{ entryLabels[entry.eeType] }}
                  </span>
                  <span class="entry-card__date tabular-nums">{{ formatDate(entry.date) }}</span>
                </div>
                <strong
                  class="tabular-nums"
                  [class.text-success]="isIncome(entry.eeType)"
                  [class.text-danger]="!isIncome(entry.eeType)"
                >
                  {{ isIncome(entry.eeType) ? formatCurrency(entry.value, true) : '-' + formatCurrency(entry.value) }}
                </strong>
              </div>
              @if (entry.description) {
                <p class="entry-card__desc">{{ entry.description }}</p>
              }
              <div class="entry-card__actions">
                <button type="button" class="btn btn--ghost btn--sm" (click)="openEditModal(entry)">
                  Editar
                </button>
                <button
                  type="button"
                  class="btn btn--ghost btn--sm text-danger"
                  (click)="entryToDelete.set(entry)"
                >
                  Eliminar
                </button>
              </div>
            </li>
          }
        </ul>
      }
    </section>

    <!-- Modal crear/editar movimiento -->
    <hmm-modal-dialog
      [open]="modalOpen()"
      [title]="editingEntry() ? 'Editar movimiento' : 'Nuevo movimiento'"
      (closed)="closeModal()"
    >
      @if (modalError()) {
        <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-4)">
          <span>{{ modalError() }}</span>
        </div>
      }

      <form [formGroup]="entryForm" (ngSubmit)="saveEntry()" class="form-grid" novalidate>
        <div class="form-grid form-grid--2">
          <div class="field">
            <label class="field__label" for="entry-kind">Naturaleza</label>
            <select id="entry-kind" class="select" formControlName="kind" (change)="onKindChange()">
              <option value="Expense">Gasto</option>
              <option value="Income">Ingreso</option>
            </select>
          </div>

          <div class="field">
            <label class="field__label" for="entry-type">Categoría</label>
            <select
              id="entry-type"
              class="select"
              formControlName="eeType"
              [disabled]="entryForm.controls.kind.value === 'Income'"
            >
              @if (entryForm.controls.kind.value === 'Income') {
                <option value="Income">Ingreso</option>
              } @else {
                @for (t of expenseTypes; track t) {
                  <option [value]="t">{{ entryLabels[t] }}</option>
                }
              }
            </select>
          </div>
        </div>

        <div class="form-grid form-grid--2">
          <div class="field">
            <label class="field__label" for="entry-value">Importe (€)</label>
            <input
              id="entry-value"
              type="number"
              step="0.01"
              min="0.01"
              inputmode="decimal"
              class="input tabular-nums"
              formControlName="value"
            />
            @if (entryForm.controls.value.invalid && entryForm.controls.value.touched) {
              <span class="field__error">Introduce un importe mayor que 0.</span>
            }
          </div>

          <div class="field">
            <label class="field__label" for="entry-date">Fecha</label>
            <input id="entry-date" type="date" class="input" formControlName="date" />
          </div>
        </div>

        <div class="field">
          <label class="field__label" for="entry-desc">Descripción (opcional)</label>
          <input
            id="entry-desc"
            type="text"
            class="input"
            formControlName="description"
            maxlength="300"
            placeholder="Ej. Compra semanal supermercado"
          />
        </div>

        <div class="form-actions">
          <button type="button" class="btn btn--secondary" (click)="closeModal()">Cancelar</button>
          <button type="submit" class="btn btn--primary" [disabled]="savingEntry()">
            @if (savingEntry()) {
              <span class="spinner" aria-hidden="true"></span>
            }
            {{ editingEntry() ? 'Guardar cambios' : 'Crear movimiento' }}
          </button>
        </div>
      </form>
    </hmm-modal-dialog>

    <!-- Confirmación de borrado -->
    <hmm-confirm-dialog
      [open]="Boolean(entryToDelete())"
      title="Eliminar movimiento"
      [message]="'¿Seguro que quieres eliminar este movimiento de ' + (entryToDelete() ? formatCurrency(entryToDelete()!.value) : '') + '?'"
      confirmLabel="Eliminar"
      [busy]="deletingEntry()"
      (cancelled)="entryToDelete.set(null)"
      (confirmed)="confirmDelete()"
    />
  `,
})
export class EconomyPage implements OnInit {
  private readonly economyService = inject(EconomyService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  protected readonly Boolean = Boolean;
  protected readonly allTypes = ECONOMIC_ENTRY_TYPES;
  protected readonly expenseTypes = EXPENSE_ENTRY_TYPES;
  protected readonly entryLabels = ECONOMIC_ENTRY_TYPE_LABELS;
  protected readonly isIncome = isIncomeType;
  protected readonly formatCurrency = formatCurrency;
  protected readonly formatDate = formatDate;

  protected readonly loadingEconomies = signal(true);
  protected readonly loadingEntries = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly economies = signal<EconomySummaryDto[]>([]);
  protected readonly selectedEconomyId = signal<number | null>(null);
  protected readonly entries = signal<EconomicEntryDto[]>([]);

  protected readonly filterType = signal<EconomicEntryType | ''>('');
  protected readonly filterFrom = signal('');
  protected readonly filterTo = signal('');

  protected readonly modalOpen = signal(false);
  protected readonly editingEntry = signal<EconomicEntryDto | null>(null);
  protected readonly savingEntry = signal(false);
  protected readonly modalError = signal<string | null>(null);

  protected readonly entryToDelete = signal<EconomicEntryDto | null>(null);
  protected readonly deletingEntry = signal(false);

  protected readonly selectedEconomy = computed(
    () => this.economies().find((e) => e.economyId === this.selectedEconomyId()) ?? null,
  );

  protected readonly hasFilters = computed(() =>
    Boolean(this.filterType() || this.filterFrom() || this.filterTo()),
  );

  protected readonly filteredIncome = computed(() =>
    this.entries()
      .filter((e) => isIncomeType(e.eeType))
      .reduce((acc, e) => acc + e.value, 0),
  );

  protected readonly filteredExpenses = computed(() =>
    this.entries()
      .filter((e) => !isIncomeType(e.eeType))
      .reduce((acc, e) => acc + e.value, 0),
  );

  protected readonly entryForm = this.fb.nonNullable.group({
    kind: ['Expense' as 'Income' | 'Expense'],
    eeType: ['Food' as EconomicEntryType, Validators.required],
    value: [0, [Validators.required, Validators.min(0.01), Validators.max(9999999999.99)]],
    date: [getTodayIso(), Validators.required],
    description: ['', Validators.maxLength(300)],
  });

  ngOnInit(): void {
    this.loadEconomies();
  }

  protected loadEconomies(): void {
    this.loadingEconomies.set(true);
    this.errorMessage.set(null);

    const queryEcoId = Number(this.route.snapshot.queryParamMap.get('economyId') || 0);

    this.economyService.listEconomies().subscribe({
      next: (list) => {
        this.economies.set(list);
        this.loadingEconomies.set(false);
        const preferred =
          list.find((e) => e.economyId === queryEcoId) ??
          list.find((e) => e.economyId === this.selectedEconomyId()) ??
          list[0];
        if (preferred) {
          this.selectEconomy(preferred.economyId);
        }
      },
      error: (err: unknown) => {
        this.loadingEconomies.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected selectEconomy(economyId: number): void {
    this.selectedEconomyId.set(economyId);
    this.loadEntries();
  }

  protected loadEntries(): void {
    const economyId = this.selectedEconomyId();
    if (!economyId) return;

    this.loadingEntries.set(true);
    this.economyService
      .listEntries(economyId, {
        eeType: this.filterType() || undefined,
        from: this.filterFrom() || undefined,
        to: this.filterTo() || undefined,
      })
      .subscribe({
        next: (list) => {
          this.entries.set(list);
          this.loadingEntries.set(false);
        },
        error: (err: unknown) => {
          this.loadingEntries.set(false);
          this.errorMessage.set(extractApiErrorMessage(err));
        },
      });
  }

  protected onFilterTypeChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as EconomicEntryType | '';
    this.filterType.set(val);
    this.loadEntries();
  }

  protected onFilterFromChange(event: Event): void {
    this.filterFrom.set((event.target as HTMLInputElement).value);
    this.loadEntries();
  }

  protected onFilterToChange(event: Event): void {
    this.filterTo.set((event.target as HTMLInputElement).value);
    this.loadEntries();
  }

  protected clearFilters(): void {
    this.filterType.set('');
    this.filterFrom.set('');
    this.filterTo.set('');
    this.loadEntries();
  }

  protected openCreateModal(): void {
    this.editingEntry.set(null);
    this.modalError.set(null);
    this.entryForm.reset({
      kind: 'Expense',
      eeType: 'Food',
      value: 0,
      date: getTodayIso(),
      description: '',
    });
    this.modalOpen.set(true);
  }

  protected openEditModal(entry: EconomicEntryDto): void {
    this.editingEntry.set(entry);
    this.modalError.set(null);
    this.entryForm.reset({
      kind: isIncomeType(entry.eeType) ? 'Income' : 'Expense',
      eeType: entry.eeType,
      value: entry.value,
      date: entry.date,
      description: entry.description ?? '',
    });
    this.modalOpen.set(true);
  }

  protected closeModal(): void {
    this.modalOpen.set(false);
  }

  protected onKindChange(): void {
    if (this.entryForm.controls.kind.value === 'Income') {
      this.entryForm.controls.eeType.setValue('Income');
    } else if (this.entryForm.controls.eeType.value === 'Income') {
      this.entryForm.controls.eeType.setValue('Food');
    }
  }

  protected saveEntry(): void {
    const economyId = this.selectedEconomyId();
    if (!economyId) return;

    this.modalError.set(null);
    if (this.entryForm.invalid) {
      this.entryForm.markAllAsTouched();
      return;
    }

    const raw = this.entryForm.getRawValue();
    const payload = {
      value: Number(raw.value),
      date: raw.date,
      eeType: raw.kind === 'Income' ? ('Income' as EconomicEntryType) : raw.eeType,
      description: raw.description.trim() || null,
    };

    const editing = this.editingEntry();
    this.savingEntry.set(true);

    const req$ = editing
      ? this.economyService.updateEntry(economyId, editing.id, payload)
      : this.economyService.createEntry(economyId, payload);

    req$.subscribe({
      next: () => {
        this.savingEntry.set(false);
        this.modalOpen.set(false);
        this.toast.success(editing ? 'Movimiento actualizado.' : 'Movimiento creado.');
        this.loadEntries();
      },
      error: (err: unknown) => {
        this.savingEntry.set(false);
        this.modalError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected confirmDelete(): void {
    const economyId = this.selectedEconomyId();
    const entry = this.entryToDelete();
    if (!economyId || !entry) return;

    this.deletingEntry.set(true);
    this.economyService.deleteEntry(economyId, entry.id).subscribe({
      next: () => {
        this.deletingEntry.set(false);
        this.entryToDelete.set(null);
        this.toast.success('Movimiento eliminado.');
        this.loadEntries();
      },
      error: (err: unknown) => {
        this.deletingEntry.set(false);
        this.toast.error(extractApiErrorMessage(err));
      },
    });
  }
}
