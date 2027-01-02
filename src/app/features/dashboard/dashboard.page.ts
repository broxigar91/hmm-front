import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HomeTaskDto, ShopListItemDto, EconomySummaryDto } from '../../core/models/hmm.models';
import { AuthService } from '../../core/services/auth.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { HomeService } from '../../core/services/home.service';
import { ToastService } from '../../core/services/toast.service';
import { extractApiErrorMessage } from '../../core/utils/api-error';
import {
  PRIORITY_BADGE_VARIANT,
  PRIORITY_LABELS,
  PRODUCT_TYPE_BADGE_VARIANT,
  PRODUCT_TYPE_LABELS,
  TASK_TYPE_BADGE_VARIANT,
  TASK_TYPE_LABELS,
} from '../../core/utils/enum-labels';
import { EconomyDonutChartComponent } from '../../shared/components/economy-donut-chart/economy-donut-chart.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

@Component({
  selector: 'hmm-dashboard-page',
  imports: [RouterLink, PageHeaderComponent, EconomyDonutChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './dashboard.page.scss',
  template: `
    <hmm-page-header
      [title]="'Hola, ' + (auth.user()?.firstName || 'de nuevo')"
      subtitle="Resumen de tus economías, tus tareas pendientes y la lista de la compra."
    >
      <div actions class="dash-header-actions">
        @if (hasHome()) {
          <a routerLink="/home" class="btn btn--secondary btn--sm">Ir a Hogar</a>
        }
        @if (hasEconomy()) {
          <a routerLink="/economy" class="btn btn--primary btn--sm">+ Movimiento</a>
        }
      </div>
    </hmm-page-header>

    @if (!hasHome() && !hasEconomy()) {
      <div class="card empty-state">
        <p class="empty-state__title">No tienes módulos de inicio activos</p>
        <p class="empty-state__desc">
          Activa Hogar o Economía en tu perfil para ver tus tareas, lista de la compra y resumen
          financiero aquí.
        </p>
        <a routerLink="/profile" class="btn btn--primary btn--sm">Configurar módulos</a>
      </div>
    } @else {
      @if (errorMessage()) {
        <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-5)">
          <span>{{ errorMessage() }}</span>
          <button type="button" class="btn btn--secondary btn--sm" (click)="load()">Reintentar</button>
        </div>
      }

      @if (hasEconomy()) {
        <!-- Sección 1: Mis economías (un EconomyDonutChart por cada economía del usuario) -->
        <section class="dash-section" aria-labelledby="dash-economies-title">
          <div class="dash-section__header">
            <h2 id="dash-economies-title" class="dash-section__title">Mis economías</h2>
            <a routerLink="/economy" class="dash-section__link">Gestionar economía →</a>
          </div>

          @if (loading()) {
            <div class="donuts-grid">
              <hmm-economy-donut-chart title="" [loading]="true" />
              <hmm-economy-donut-chart title="" [loading]="true" />
            </div>
          } @else if (economies().length === 0) {
            <div class="card empty-state">
              <p class="empty-state__title">Aún no tienes economías configuradas</p>
              <p class="empty-state__desc">Accede al módulo de economía para empezar a registrar movimientos.</p>
              <a routerLink="/economy" class="btn btn--primary btn--sm">Ir a Economía</a>
            </div>
          } @else {
            <div class="donuts-grid">
              @for (eco of economies(); track eco.economyId) {
                <hmm-economy-donut-chart
                  [title]="eco.label"
                  [scopeLabel]="eco.scope === 'Personal' ? 'Personal' : 'Hogar'"
                  [income]="eco.totalIncome"
                  [expense]="eco.totalExpenses"
                  detailsLink="/economy"
                  [detailsQueryParams]="{ economyId: eco.economyId }"
                />
              }
            </div>
          }
        </section>
      }

      @if (hasHome()) {
        <!-- Secciones 2 y 3: Tareas pendientes y Lista de la compra -->
        <div class="dash-columns">
          <!-- Mis tareas pendientes -->
          <section class="card card--flush" aria-labelledby="dash-tasks-title">
            <div class="panel-header">
              <h2 id="dash-tasks-title" class="dash-section__title">
                Mis tareas pendientes
                @if (!loading()) {
                  <span class="badge badge--neutral">{{ pendingTasks().length }}</span>
                }
              </h2>
              <a routerLink="/home" class="dash-section__link">Ver todas</a>
            </div>

            @if (loading()) {
              <div class="panel-skeletons">
                <div class="skeleton skeleton--line"></div>
                <div class="skeleton skeleton--line"></div>
                <div class="skeleton skeleton--line"></div>
              </div>
            } @else if (pendingTasks().length === 0) {
              <div class="empty-state">
                <p class="empty-state__title">¡Todo al día!</p>
                <p class="empty-state__desc">No tienes tareas pendientes asignadas.</p>
                <a routerLink="/home" class="btn btn--secondary btn--sm">Ir a Hogar</a>
              </div>
            } @else {
              <ul class="item-list">
                @for (task of pendingTasks(); track task.id) {
                  <li class="item-row">
                    <button
                      type="button"
                      class="check-btn"
                      [disabled]="busyTaskIds().has(task.id)"
                      [attr.aria-label]="'Marcar como completada: ' + task.description"
                      (click)="completeTask(task)"
                    >
                      @if (busyTaskIds().has(task.id)) {
                        <span class="spinner" aria-hidden="true"></span>
                      }
                    </button>
                    <div class="item-row__body">
                      <p class="item-row__title" [title]="task.description">{{ task.description }}</p>
                      <div class="item-row__meta">
                        <span class="text-muted">{{ task.homeName }}</span>
                        <span class="badge" [class]="'badge badge--' + priorityVariant[task.priorityLevel]">
                          {{ priorityLabels[task.priorityLevel] }}
                        </span>
                        <span class="badge" [class]="'badge badge--' + taskTypeVariant[task.type]">
                          {{ taskTypeLabels[task.type] }}
                        </span>
                      </div>
                    </div>
                  </li>
                }
              </ul>
            }
          </section>

          <!-- Lista de la compra en curso -->
          <section class="card card--flush" aria-labelledby="dash-shop-title">
            <div class="panel-header">
              <h2 id="dash-shop-title" class="dash-section__title">
                Lista de la compra
                @if (!loading()) {
                  <span class="badge badge--neutral">{{ pendingShopList().length }}</span>
                }
              </h2>
              <a routerLink="/home" [queryParams]="{ tab: 'shop' }" class="dash-section__link">
                Ver lista
              </a>
            </div>

            @if (loading()) {
              <div class="panel-skeletons">
                <div class="skeleton skeleton--line"></div>
                <div class="skeleton skeleton--line"></div>
                <div class="skeleton skeleton--line"></div>
              </div>
            } @else if (pendingShopList().length === 0) {
              <div class="empty-state">
                <p class="empty-state__title">Lista vacía</p>
                <p class="empty-state__desc">No hay productos pendientes de comprar en tus hogares.</p>
                <a routerLink="/home" [queryParams]="{ tab: 'shop' }" class="btn btn--secondary btn--sm">
                  Añadir producto
                </a>
              </div>
            } @else {
              <ul class="item-list">
                @for (item of pendingShopList(); track item.id) {
                  <li class="item-row">
                    <button
                      type="button"
                      class="check-btn check-btn--square"
                      [disabled]="busyShopIds().has(item.id)"
                      [attr.aria-label]="'Marcar como comprado: ' + item.productName"
                      (click)="markPurchased(item)"
                    >
                      @if (busyShopIds().has(item.id)) {
                        <span class="spinner" aria-hidden="true"></span>
                      }
                    </button>
                    <div class="item-row__body">
                      <p class="item-row__title">
                        {{ item.productName }}
                        @if (item.quantity > 1) {
                          <span class="qty tabular-nums">×{{ item.quantity }}</span>
                        }
                      </p>
                      <div class="item-row__meta">
                        <span class="text-muted">{{ item.homeName }}</span>
                        <span
                          class="badge"
                          [class]="'badge badge--' + productTypeVariant[item.productType]"
                        >
                          {{ productTypeLabels[item.productType] }}
                        </span>
                      </div>
                    </div>
                  </li>
                }
              </ul>
            }
          </section>
        </div>
      }
    }
  `,
})
export class DashboardPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);
  private readonly homeService = inject(HomeService);
  private readonly toast = inject(ToastService);

  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly priorityVariant = PRIORITY_BADGE_VARIANT;
  protected readonly taskTypeLabels = TASK_TYPE_LABELS;
  protected readonly taskTypeVariant = TASK_TYPE_BADGE_VARIANT;
  protected readonly productTypeLabels = PRODUCT_TYPE_LABELS;
  protected readonly productTypeVariant = PRODUCT_TYPE_BADGE_VARIANT;

  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly economies = signal<EconomySummaryDto[]>([]);
  protected readonly pendingTasks = signal<HomeTaskDto[]>([]);
  protected readonly pendingShopList = signal<ShopListItemDto[]>([]);
  protected readonly busyTaskIds = signal<Set<number>>(new Set());
  protected readonly busyShopIds = signal<Set<number>>(new Set());

  protected readonly hasHome = computed(() => this.auth.hasModule('Home'));
  protected readonly hasEconomy = computed(() => this.auth.hasModule('Economy'));

  ngOnInit(): void {
    if (this.hasHome() || this.hasEconomy()) {
      this.load();
    } else {
      this.loading.set(false);
    }
  }

  protected load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.dashboardService.getDashboard().subscribe({
      next: (data) => {
        this.economies.set(data.economySummaries ?? []);
        this.pendingTasks.set(data.pendingTasks ?? []);
        this.pendingShopList.set(data.pendingShopList ?? []);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected completeTask(task: HomeTaskDto): void {
    this.setBusy(this.busyTaskIds, task.id, true);
    this.homeService.setTaskCompletion(task.homeId, task.id, true).subscribe({
      next: () => {
        this.setBusy(this.busyTaskIds, task.id, false);
        this.pendingTasks.update((list) => list.filter((t) => t.id !== task.id));
        this.toast.success('Tarea completada', {
          actionLabel: 'Deshacer',
          onAction: () => {
            this.homeService.setTaskCompletion(task.homeId, task.id, false).subscribe({
              next: (reopened) => this.pendingTasks.update((list) => [reopened, ...list]),
              error: (err: unknown) => this.toast.error(extractApiErrorMessage(err)),
            });
          },
        });
      },
      error: (err: unknown) => {
        this.setBusy(this.busyTaskIds, task.id, false);
        this.toast.error(extractApiErrorMessage(err));
      },
    });
  }

  protected markPurchased(item: ShopListItemDto): void {
    this.setBusy(this.busyShopIds, item.id, true);
    this.homeService.setShopItemPurchased(item.homeId, item.id, true).subscribe({
      next: () => {
        this.setBusy(this.busyShopIds, item.id, false);
        this.pendingShopList.update((list) => list.filter((i) => i.id !== item.id));
        this.toast.success(`${item.productName} marcado como comprado`, {
          actionLabel: 'Deshacer',
          onAction: () => {
            this.homeService.setShopItemPurchased(item.homeId, item.id, false).subscribe({
              next: (reverted) => this.pendingShopList.update((list) => [reverted, ...list]),
              error: (err: unknown) => this.toast.error(extractApiErrorMessage(err)),
            });
          },
        });
      },
      error: (err: unknown) => {
        this.setBusy(this.busyShopIds, item.id, false);
        this.toast.error(extractApiErrorMessage(err));
      },
    });
  }

  private setBusy(target: ReturnType<typeof signal<Set<number>>>, id: number, busy: boolean): void {
    target.update((set) => {
      const next = new Set(set);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}
