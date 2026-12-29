import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  HomeDto,
  HomeMemberDto,
  HomeTaskDto,
  PRIORITY_LEVELS,
  PriorityLevel,
  ProductDto,
  ShopListItemDto,
  TASK_TYPES,
  TaskType,
} from '../../core/models/hmm.models';
import { AuthService } from '../../core/services/auth.service';
import { HomeService } from '../../core/services/home.service';
import { KitchenService } from '../../core/services/kitchen.service';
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
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ModalDialogComponent } from '../../shared/components/modal-dialog/modal-dialog.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

type HomeTab = 'tasks' | 'shop' | 'members';

@Component({
  selector: 'hmm-home-page',
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    AvatarComponent,
    ModalDialogComponent,
    ConfirmDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './home.page.scss',
  template: `
    <hmm-page-header
      title="Hogar"
      subtitle="Gestiona tus hogares, sus miembros, las tareas y la lista de la compra."
    >
      <div actions>
        <button type="button" class="btn btn--primary" (click)="openCreateHome()">
          + Nuevo hogar
        </button>
      </div>
    </hmm-page-header>

    @if (errorMessage()) {
      <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-4)">
        <span>{{ errorMessage() }}</span>
        <button type="button" class="btn btn--secondary btn--sm" (click)="loadHomes()">
          Reintentar
        </button>
      </div>
    }

    @if (loadingHomes()) {
      <div class="card" style="display: flex; flex-direction: column; gap: var(--space-3)">
        <div class="skeleton skeleton--title"></div>
        <div class="skeleton skeleton--line"></div>
      </div>
    } @else if (homes().length === 0) {
      <div class="card empty-state">
        <p class="empty-state__title">Aún no perteneces a ningún hogar</p>
        <p class="empty-state__desc">
          Crea tu primer hogar para compartir tareas, lista de la compra y economía.
        </p>
        <button type="button" class="btn btn--primary" (click)="openCreateHome()">
          Crear primer hogar
        </button>
      </div>
    } @else {
      <!-- Selector de hogar activo -->
      <div class="home-bar">
        <div class="field home-bar__select">
          <label class="field__label sr-only" for="active-home">Hogar seleccionado</label>
          <select
            id="active-home"
            class="select"
            [value]="selectedHomeId()"
            (change)="onSelectHome($event)"
          >
            @for (home of homes(); track home.id) {
              <option [value]="home.id">
                {{ home.name }} ({{ home.memberCount }} miembros)
              </option>
            }
          </select>
        </div>

        <div class="home-bar__actions">
          <button type="button" class="btn btn--secondary btn--sm" (click)="openRenameHome()">
            Renombrar
          </button>
          <button
            type="button"
            class="btn btn--danger-outline btn--sm"
            (click)="confirmDeleteHome.set(true)"
          >
            Eliminar
          </button>
        </div>
      </div>

      <!-- Pestañas internas -->
      <div class="tabs" role="tablist" aria-label="Secciones del hogar" style="margin-bottom: var(--space-5)">
        <button
          type="button"
          role="tab"
          class="tabs__btn"
          [attr.aria-selected]="activeTab() === 'tasks'"
          (click)="activeTab.set('tasks')"
        >
          Tareas <span class="badge badge--neutral">{{ tasks().length }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="tabs__btn"
          [attr.aria-selected]="activeTab() === 'shop'"
          (click)="activeTab.set('shop')"
        >
          Lista de la compra <span class="badge badge--neutral">{{ shopItems().length }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="tabs__btn"
          [attr.aria-selected]="activeTab() === 'members'"
          (click)="activeTab.set('members')"
        >
          Miembros <span class="badge badge--neutral">{{ members().length }}</span>
        </button>
      </div>

      <!-- TAB: TAREAS -->
      @if (activeTab() === 'tasks') {
        <section aria-label="Tareas del hogar">
          <div class="card" style="margin-bottom: var(--space-4)">
            <div class="filter-bar">
              <div class="field">
                <label class="field__label" for="task-filter-status">Estado</label>
                <select
                  id="task-filter-status"
                  class="select"
                  [value]="taskFilterStatus()"
                  (change)="onTaskStatusChange($event)"
                >
                  <option value="all">Todas</option>
                  <option value="pending">Pendientes</option>
                  <option value="completed">Completadas</option>
                </select>
              </div>
              <div class="field">
                <label class="field__label" for="task-filter-priority">Prioridad</label>
                <select
                  id="task-filter-priority"
                  class="select"
                  [value]="taskFilterPriority()"
                  (change)="onTaskPriorityChange($event)"
                >
                  <option value="">Todas</option>
                  @for (p of priorityLevels; track p) {
                    <option [value]="p">{{ priorityLabels[p] }}</option>
                  }
                </select>
              </div>
              <button type="button" class="btn btn--primary" (click)="openCreateTask()">
                + Nueva tarea
              </button>
            </div>
          </div>

          <div class="card card--flush">
            @if (loadingTab()) {
              <div class="panel-pad">
                <div class="skeleton skeleton--line"></div>
                <div class="skeleton skeleton--line"></div>
              </div>
            } @else if (tasks().length === 0) {
              <div class="empty-state">
                <p class="empty-state__title">No hay tareas</p>
                <p class="empty-state__desc">Crea una tarea para repartir el trabajo del hogar.</p>
                <button type="button" class="btn btn--primary btn--sm" (click)="openCreateTask()">
                  + Nueva tarea
                </button>
              </div>
            } @else {
              <ul class="list-rows">
                @for (task of tasks(); track task.id) {
                  <li class="list-row" [class.is-done]="task.isCompleted">
                    <button
                      type="button"
                      class="check-circle"
                      [class.is-checked]="task.isCompleted"
                      [attr.aria-label]="(task.isCompleted ? 'Reabrir: ' : 'Completar: ') + task.description"
                      (click)="toggleTask(task)"
                    >
                      @if (task.isCompleted) { ✓ }
                    </button>
                    <div class="list-row__main">
                      <p class="list-row__title">{{ task.description }}</p>
                      <div class="list-row__meta">
                        <span class="text-muted">{{ task.assignedUserName }}</span>
                        <span class="badge" [class]="'badge badge--' + priorityVariant[task.priorityLevel]">
                          {{ priorityLabels[task.priorityLevel] }}
                        </span>
                        <span class="badge" [class]="'badge badge--' + taskTypeVariant[task.type]">
                          {{ taskTypeLabels[task.type] }}
                        </span>
                      </div>
                    </div>
                    <div class="list-row__actions">
                      <button type="button" class="btn btn--ghost btn--sm" (click)="openEditTask(task)">
                        Editar
                      </button>
                      <button
                        type="button"
                        class="btn btn--ghost btn--sm text-danger"
                        (click)="taskToDelete.set(task)"
                      >
                        Eliminar
                      </button>
                    </div>
                  </li>
                }
              </ul>
            }
          </div>
        </section>
      }

      <!-- TAB: LISTA DE LA COMPRA -->
      @if (activeTab() === 'shop') {
        <section aria-label="Lista de la compra del hogar">
          <form
            class="card add-shop-form"
            [formGroup]="shopForm"
            (ngSubmit)="addShopItem()"
            style="margin-bottom: var(--space-4)"
          >
            <div class="field add-shop-form__product">
              <label class="field__label" for="shop-product">Producto</label>
              <select id="shop-product" class="select" formControlName="productId">
                <option value="">Selecciona un producto...</option>
                @for (p of products(); track p.id) {
                  <option [value]="p.id">{{ p.name }} ({{ productTypeLabels[p.type] }})</option>
                }
              </select>
            </div>
            <div class="field add-shop-form__qty">
              <label class="field__label" for="shop-qty">Cantidad</label>
              <input id="shop-qty" type="number" min="1" max="999" class="input tabular-nums" formControlName="quantity" />
            </div>
            <button type="submit" class="btn btn--primary" [disabled]="addingShop()">
              + Añadir
            </button>
          </form>

          <div class="card card--flush">
            @if (shopItems().length === 0) {
              <div class="empty-state">
                <p class="empty-state__title">La lista de la compra está vacía</p>
                <p class="empty-state__desc">Añade productos del catálogo de Cocina.</p>
              </div>
            } @else {
              <ul class="list-rows">
                @for (item of shopItems(); track item.id) {
                  <li class="list-row" [class.is-done]="item.isPurchased">
                    <button
                      type="button"
                      class="check-circle check-circle--square"
                      [class.is-checked]="item.isPurchased"
                      [attr.aria-label]="(item.isPurchased ? 'Desmarcar: ' : 'Marcar comprado: ') + item.productName"
                      (click)="toggleShopItem(item)"
                    >
                      @if (item.isPurchased) { ✓ }
                    </button>
                    <div class="list-row__main">
                      <p class="list-row__title">
                        {{ item.productName }}
                        <span class="badge badge--neutral tabular-nums">×{{ item.quantity }}</span>
                      </p>
                      <div class="list-row__meta">
                        <span class="badge" [class]="'badge badge--' + productTypeVariant[item.productType]">
                          {{ productTypeLabels[item.productType] }}
                        </span>
                      </div>
                    </div>
                    <div class="list-row__actions">
                      <button
                        type="button"
                        class="btn btn--ghost btn--sm text-danger"
                        (click)="deleteShopItem(item)"
                      >
                        Quitar
                      </button>
                    </div>
                  </li>
                }
              </ul>
            }
          </div>
        </section>
      }

      <!-- TAB: MIEMBROS -->
      @if (activeTab() === 'members') {
        <section aria-label="Miembros del hogar">
          <div class="card" style="margin-bottom: var(--space-4)">
            <form
              class="filter-bar"
              [formGroup]="memberForm"
              (ngSubmit)="addMember()"
              novalidate
            >
              <div class="field field--search">
                <label class="field__label" for="member-email">Añadir miembro por correo</label>
                <input
                  id="member-email"
                  type="email"
                  class="input"
                  formControlName="email"
                  placeholder="usuario@correo.com"
                />
              </div>
              <button type="submit" class="btn btn--primary" [disabled]="addingMember()">
                + Añadir miembro
              </button>
            </form>
            @if (memberError()) {
              <p class="field__error" role="alert" style="margin-top: var(--space-2)">
                {{ memberError() }}
              </p>
            }
          </div>

          <div class="card card--flush">
            <ul class="list-rows">
              @for (m of members(); track m.userId) {
                <li class="list-row">
                  <hmm-avatar
                    [src]="m.avatarUrl"
                    [name]="m.firstName + ' ' + m.lastName"
                    [size]="40"
                  />
                  <div class="list-row__main">
                    <p class="list-row__title">
                      {{ m.firstName }} {{ m.lastName }}
                      @if (m.userId === auth.user()?.id) {
                        <span class="badge badge--primary">Tú</span>
                      }
                    </p>
                    <p class="list-row__meta text-muted">{{ m.email }}</p>
                  </div>
                  <div class="list-row__actions">
                    <button
                      type="button"
                      class="btn btn--ghost btn--sm text-danger"
                      [disabled]="members().length <= 1"
                      (click)="memberToRemove.set(m)"
                    >
                      Quitar
                    </button>
                  </div>
                </li>
              }
            </ul>
          </div>
        </section>
      }
    }

    <!-- Modal crear/renombrar hogar -->
    <hmm-modal-dialog
      [open]="homeModalOpen()"
      [title]="homeModalMode() === 'create' ? 'Nuevo hogar' : 'Renombrar hogar'"
      (closed)="homeModalOpen.set(false)"
    >
      <form [formGroup]="homeForm" (ngSubmit)="saveHome()" class="form-grid" novalidate>
        <div class="field">
          <label class="field__label" for="home-name">Nombre del hogar</label>
          <input
            id="home-name"
            type="text"
            class="input"
            formControlName="name"
            maxlength="100"
            placeholder="Ej. Piso Centro"
          />
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn--secondary" (click)="homeModalOpen.set(false)">
            Cancelar
          </button>
          <button type="submit" class="btn btn--primary" [disabled]="savingHome()">
            Guardar
          </button>
        </div>
      </form>
    </hmm-modal-dialog>

    <!-- Modal crear/editar tarea -->
    <hmm-modal-dialog
      [open]="taskModalOpen()"
      [title]="editingTask() ? 'Editar tarea' : 'Nueva tarea'"
      (closed)="taskModalOpen.set(false)"
    >
      @if (taskModalError()) {
        <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-4)">
          <span>{{ taskModalError() }}</span>
        </div>
      }
      <form [formGroup]="taskForm" (ngSubmit)="saveTask()" class="form-grid" novalidate>
        <div class="field">
          <label class="field__label" for="task-desc">Descripción</label>
          <textarea
            id="task-desc"
            class="textarea"
            formControlName="description"
            maxlength="500"
            placeholder="Describe la tarea..."
          ></textarea>
        </div>

        <div class="form-grid form-grid--2">
          <div class="field">
            <label class="field__label" for="task-type">Tipo</label>
            <select id="task-type" class="select" formControlName="type">
              @for (t of taskTypes; track t) {
                <option [value]="t">{{ taskTypeLabels[t] }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label class="field__label" for="task-prio">Prioridad</label>
            <select id="task-prio" class="select" formControlName="priorityLevel">
              @for (p of priorityLevels; track p) {
                <option [value]="p">{{ priorityLabels[p] }}</option>
              }
            </select>
          </div>
        </div>

        <div class="field">
          <label class="field__label" for="task-assignee">Asignada a</label>
          <select id="task-assignee" class="select" formControlName="assignedUserId">
            @for (m of members(); track m.userId) {
              <option [value]="m.userId">{{ m.firstName }} {{ m.lastName }}</option>
            }
          </select>
        </div>

        <div class="form-actions">
          <button type="button" class="btn btn--secondary" (click)="taskModalOpen.set(false)">
            Cancelar
          </button>
          <button type="submit" class="btn btn--primary" [disabled]="savingTask()">
            {{ editingTask() ? 'Guardar cambios' : 'Crear tarea' }}
          </button>
        </div>
      </form>
    </hmm-modal-dialog>

    <!-- Confirmaciones -->
    <hmm-confirm-dialog
      [open]="confirmDeleteHome()"
      title="Eliminar hogar"
      [message]="'Se eliminarán el hogar «' + (selectedHome()?.name || '') + '», sus tareas, lista de la compra y economía asociada.'"
      confirmLabel="Eliminar hogar"
      [busy]="deleting()"
      (cancelled)="confirmDeleteHome.set(false)"
      (confirmed)="deleteHome()"
    />

    <hmm-confirm-dialog
      [open]="Boolean(taskToDelete())"
      title="Eliminar tarea"
      [message]="'¿Eliminar la tarea «' + (taskToDelete()?.description || '') + '»?'"
      confirmLabel="Eliminar"
      [busy]="deleting()"
      (cancelled)="taskToDelete.set(null)"
      (confirmed)="deleteTask()"
    />

    <hmm-confirm-dialog
      [open]="Boolean(memberToRemove())"
      title="Quitar miembro"
      [message]="'¿Quitar a ' + (memberToRemove()?.firstName || '') + ' de este hogar?'"
      confirmLabel="Quitar"
      [busy]="deleting()"
      (cancelled)="memberToRemove.set(null)"
      (confirmed)="removeMember()"
    />
  `,
})
export class HomePage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly homeService = inject(HomeService);
  private readonly kitchenService = inject(KitchenService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  protected readonly Boolean = Boolean;
  protected readonly priorityLevels = PRIORITY_LEVELS;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly priorityVariant = PRIORITY_BADGE_VARIANT;
  protected readonly taskTypes = TASK_TYPES;
  protected readonly taskTypeLabels = TASK_TYPE_LABELS;
  protected readonly taskTypeVariant = TASK_TYPE_BADGE_VARIANT;
  protected readonly productTypeLabels = PRODUCT_TYPE_LABELS;
  protected readonly productTypeVariant = PRODUCT_TYPE_BADGE_VARIANT;

  protected readonly loadingHomes = signal(true);
  protected readonly loadingTab = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly homes = signal<HomeDto[]>([]);
  protected readonly selectedHomeId = signal<number | null>(null);
  protected readonly activeTab = signal<HomeTab>('tasks');

  protected readonly tasks = signal<HomeTaskDto[]>([]);
  protected readonly shopItems = signal<ShopListItemDto[]>([]);
  protected readonly members = signal<HomeMemberDto[]>([]);
  protected readonly products = signal<ProductDto[]>([]);

  protected readonly taskFilterStatus = signal<'all' | 'pending' | 'completed'>('all');
  protected readonly taskFilterPriority = signal<PriorityLevel | ''>('');

  protected readonly selectedHome = computed(
    () => this.homes().find((h) => h.id === this.selectedHomeId()) ?? null,
  );

  // Modals & forms
  protected readonly homeModalOpen = signal(false);
  protected readonly homeModalMode = signal<'create' | 'rename'>('create');
  protected readonly savingHome = signal(false);
  protected readonly confirmDeleteHome = signal(false);

  protected readonly taskModalOpen = signal(false);
  protected readonly editingTask = signal<HomeTaskDto | null>(null);
  protected readonly savingTask = signal(false);
  protected readonly taskModalError = signal<string | null>(null);
  protected readonly taskToDelete = signal<HomeTaskDto | null>(null);

  protected readonly addingShop = signal(false);
  protected readonly addingMember = signal(false);
  protected readonly memberError = signal<string | null>(null);
  protected readonly memberToRemove = signal<HomeMemberDto | null>(null);
  protected readonly deleting = signal(false);

  protected readonly homeForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
  });

  protected readonly taskForm = this.fb.nonNullable.group({
    description: ['', [Validators.required, Validators.maxLength(500)]],
    type: ['Cleaning' as TaskType, Validators.required],
    priorityLevel: ['Medium' as PriorityLevel, Validators.required],
    assignedUserId: [0, [Validators.required, Validators.min(1)]],
  });

  protected readonly shopForm = this.fb.nonNullable.group({
    productId: ['', Validators.required],
    quantity: [1, [Validators.required, Validators.min(1), Validators.max(999)]],
  });

  protected readonly memberForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  ngOnInit(): void {
    const tabParam = this.route.snapshot.queryParamMap.get('tab');
    if (tabParam === 'shop' || tabParam === 'members' || tabParam === 'tasks') {
      this.activeTab.set(tabParam);
    }
    this.loadHomes();
    this.kitchenService.listProducts().subscribe({
      next: (list) => this.products.set(list),
      error: () => {
        // Silencioso; se puede reintentar desde cocina
      },
    });
  }

  protected loadHomes(): void {
    this.loadingHomes.set(true);
    this.errorMessage.set(null);
    this.homeService.listHomes().subscribe({
      next: (list) => {
        this.homes.set(list);
        this.loadingHomes.set(false);
        const current = list.find((h) => h.id === this.selectedHomeId()) ?? list[0];
        if (current) {
          this.selectedHomeId.set(current.id);
          this.loadHomeData(current.id);
        } else {
          this.selectedHomeId.set(null);
        }
      },
      error: (err: unknown) => {
        this.loadingHomes.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onSelectHome(event: Event): void {
    const homeId = Number((event.target as HTMLSelectElement).value);
    this.selectedHomeId.set(homeId);
    this.loadHomeData(homeId);
  }

  private loadHomeData(homeId: number): void {
    this.loadingTab.set(true);
    this.loadTasks(homeId);
    this.homeService.listShopItems(homeId).subscribe({
      next: (list) => this.shopItems.set(list),
      error: (err: unknown) => this.toast.error(extractApiErrorMessage(err)),
    });
    this.homeService.listMembers(homeId).subscribe({
      next: (list) => this.members.set(list),
      error: (err: unknown) => this.toast.error(extractApiErrorMessage(err)),
    });
  }

  private loadTasks(homeId: number): void {
    const status = this.taskFilterStatus();
    this.homeService
      .listTasks(homeId, {
        isCompleted: status === 'all' ? undefined : status === 'completed',
        priorityLevel: this.taskFilterPriority() || undefined,
      })
      .subscribe({
        next: (list) => {
          this.tasks.set(list);
          this.loadingTab.set(false);
        },
        error: (err: unknown) => {
          this.loadingTab.set(false);
          this.toast.error(extractApiErrorMessage(err));
        },
      });
  }

  protected onTaskStatusChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as 'all' | 'pending' | 'completed';
    this.taskFilterStatus.set(val);
    const homeId = this.selectedHomeId();
    if (homeId) this.loadTasks(homeId);
  }

  protected onTaskPriorityChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as PriorityLevel | '';
    this.taskFilterPriority.set(val);
    const homeId = this.selectedHomeId();
    if (homeId) this.loadTasks(homeId);
  }

  // Homes CRUD
  protected openCreateHome(): void {
    this.homeModalMode.set('create');
    this.homeForm.reset({ name: '' });
    this.homeModalOpen.set(true);
  }

  protected openRenameHome(): void {
    const home = this.selectedHome();
    if (!home) return;
    this.homeModalMode.set('rename');
    this.homeForm.reset({ name: home.name });
    this.homeModalOpen.set(true);
  }

  protected saveHome(): void {
    if (this.homeForm.invalid) return;
    const name = this.homeForm.getRawValue().name.trim();
    if (!name) return;

    this.savingHome.set(true);
    const isCreate = this.homeModalMode() === 'create';
    const homeId = this.selectedHomeId();
    const req$ = isCreate
      ? this.homeService.createHome({ name })
      : this.homeService.updateHome(homeId!, { name });

    req$.subscribe({
      next: (saved) => {
        this.savingHome.set(false);
        this.homeModalOpen.set(false);
        this.selectedHomeId.set(saved.id);
        this.toast.success(isCreate ? 'Hogar creado.' : 'Hogar actualizado.');
        this.loadHomes();
      },
      error: (err: unknown) => {
        this.savingHome.set(false);
        this.toast.error(extractApiErrorMessage(err));
      },
    });
  }

  protected deleteHome(): void {
    const homeId = this.selectedHomeId();
    if (!homeId) return;
    this.deleting.set(true);
    this.homeService.deleteHome(homeId).subscribe({
      next: () => {
        this.deleting.set(false);
        this.confirmDeleteHome.set(false);
        this.toast.success('Hogar eliminado.');
        this.loadHomes();
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.toast.error(extractApiErrorMessage(err));
      },
    });
  }

  // Tasks CRUD
  protected openCreateTask(): void {
    this.editingTask.set(null);
    this.taskModalError.set(null);
    const defaultUser = this.auth.user()?.id ?? this.members()[0]?.userId ?? 0;
    this.taskForm.reset({
      description: '',
      type: 'Cleaning',
      priorityLevel: 'Medium',
      assignedUserId: defaultUser,
    });
    this.taskModalOpen.set(true);
  }

  protected openEditTask(task: HomeTaskDto): void {
    this.editingTask.set(task);
    this.taskModalError.set(null);
    this.taskForm.reset({
      description: task.description,
      type: task.type,
      priorityLevel: task.priorityLevel,
      assignedUserId: task.assignedUserId,
    });
    this.taskModalOpen.set(true);
  }

  protected saveTask(): void {
    const homeId = this.selectedHomeId();
    if (!homeId || this.taskForm.invalid) return;
    const raw = this.taskForm.getRawValue();
    const payload = {
      description: raw.description.trim(),
      type: raw.type,
      priorityLevel: raw.priorityLevel,
      assignedUserId: Number(raw.assignedUserId),
    };

    const editing = this.editingTask();
    this.savingTask.set(true);
    this.taskModalError.set(null);

    const req$ = editing
      ? this.homeService.updateTask(homeId, editing.id, payload)
      : this.homeService.createTask(homeId, payload);

    req$.subscribe({
      next: () => {
        this.savingTask.set(false);
        this.taskModalOpen.set(false);
        this.toast.success(editing ? 'Tarea actualizada.' : 'Tarea creada.');
        this.loadTasks(homeId);
      },
      error: (err: unknown) => {
        this.savingTask.set(false);
        this.taskModalError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected toggleTask(task: HomeTaskDto): void {
    const homeId = this.selectedHomeId();
    if (!homeId) return;
    this.homeService.setTaskCompletion(homeId, task.id, !task.isCompleted).subscribe({
      next: (updated) => {
        this.tasks.update((list) => list.map((t) => (t.id === updated.id ? updated : t)));
        this.toast.success(updated.isCompleted ? 'Tarea completada.' : 'Tarea reabierta.');
      },
      error: (err: unknown) => this.toast.error(extractApiErrorMessage(err)),
    });
  }

  protected deleteTask(): void {
    const homeId = this.selectedHomeId();
    const task = this.taskToDelete();
    if (!homeId || !task) return;
    this.deleting.set(true);
    this.homeService.deleteTask(homeId, task.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.taskToDelete.set(null);
        this.tasks.update((list) => list.filter((t) => t.id !== task.id));
        this.toast.success('Tarea eliminada.');
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.toast.error(extractApiErrorMessage(err));
      },
    });
  }

  // Shop List
  protected addShopItem(): void {
    const homeId = this.selectedHomeId();
    if (!homeId || this.shopForm.invalid) return;
    const raw = this.shopForm.getRawValue();
    this.addingShop.set(true);
    this.homeService
      .addShopItem(homeId, {
        productId: Number(raw.productId),
        quantity: Number(raw.quantity) || 1,
      })
      .subscribe({
        next: (created) => {
          this.addingShop.set(false);
          this.shopItems.update((list) => [created, ...list]);
          this.shopForm.reset({ productId: '', quantity: 1 });
          this.toast.success('Producto añadido a la lista.');
        },
        error: (err: unknown) => {
          this.addingShop.set(false);
          this.toast.error(extractApiErrorMessage(err));
        },
      });
  }

  protected toggleShopItem(item: ShopListItemDto): void {
    const homeId = this.selectedHomeId();
    if (!homeId) return;
    this.homeService.setShopItemPurchased(homeId, item.id, !item.isPurchased).subscribe({
      next: (updated) => {
        this.shopItems.update((list) => list.map((i) => (i.id === updated.id ? updated : i)));
      },
      error: (err: unknown) => this.toast.error(extractApiErrorMessage(err)),
    });
  }

  protected deleteShopItem(item: ShopListItemDto): void {
    const homeId = this.selectedHomeId();
    if (!homeId) return;
    this.homeService.deleteShopItem(homeId, item.id).subscribe({
      next: () => {
        this.shopItems.update((list) => list.filter((i) => i.id !== item.id));
        this.toast.success('Producto quitado de la lista.');
      },
      error: (err: unknown) => this.toast.error(extractApiErrorMessage(err)),
    });
  }

  // Members
  protected addMember(): void {
    const homeId = this.selectedHomeId();
    if (!homeId || this.memberForm.invalid) return;
    this.addingMember.set(true);
    this.memberError.set(null);
    this.homeService
      .addMember(homeId, { email: this.memberForm.getRawValue().email.trim() })
      .subscribe({
        next: (member) => {
          this.addingMember.set(false);
          this.members.update((list) => [...list, member]);
          this.memberForm.reset({ email: '' });
          this.toast.success(`${member.firstName} añadido/a al hogar.`);
        },
        error: (err: unknown) => {
          this.addingMember.set(false);
          this.memberError.set(extractApiErrorMessage(err));
        },
      });
  }

  protected removeMember(): void {
    const homeId = this.selectedHomeId();
    const member = this.memberToRemove();
    if (!homeId || !member) return;
    this.deleting.set(true);
    this.homeService.removeMember(homeId, member.userId).subscribe({
      next: () => {
        this.deleting.set(false);
        this.memberToRemove.set(null);
        this.members.update((list) => list.filter((m) => m.userId !== member.userId));
        this.toast.success('Miembro eliminado del hogar.');
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.memberToRemove.set(null);
        this.toast.error(extractApiErrorMessage(err));
      },
    });
  }
}
