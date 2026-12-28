import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  PRODUCT_TYPES,
  ProductDto,
  ProductType,
  RecipeDto,
  RecipeIngredientInput,
} from '../../core/models/hmm.models';
import { KitchenService } from '../../core/services/kitchen.service';
import { ToastService } from '../../core/services/toast.service';
import { extractApiErrorMessage } from '../../core/utils/api-error';
import {
  PRODUCT_TYPE_BADGE_VARIANT,
  PRODUCT_TYPE_LABELS,
} from '../../core/utils/enum-labels';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ModalDialogComponent } from '../../shared/components/modal-dialog/modal-dialog.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

type KitchenTab = 'recipes' | 'products';

@Component({
  selector: 'hmm-kitchen-page',
  imports: [ReactiveFormsModule, PageHeaderComponent, ModalDialogComponent, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './kitchen.page.scss',
  template: `
    <hmm-page-header
      title="Cocina"
      subtitle="Gestiona el catálogo de productos y tus recetas con ingredientes."
    >
      <div actions>
        @if (activeTab() === 'recipes') {
          <button type="button" class="btn btn--primary" (click)="openCreateRecipe()">
            + Nueva receta
          </button>
        } @else {
          <button type="button" class="btn btn--primary" (click)="openCreateProduct()">
            + Nuevo producto
          </button>
        }
      </div>
    </hmm-page-header>

    <div class="tabs" role="tablist" aria-label="Secciones de cocina" style="margin-bottom: var(--space-5)">
      <button
        type="button"
        role="tab"
        class="tabs__btn"
        [attr.aria-selected]="activeTab() === 'recipes'"
        (click)="activeTab.set('recipes')"
      >
        Recetas <span class="badge badge--neutral">{{ recipes().length }}</span>
      </button>
      <button
        type="button"
        role="tab"
        class="tabs__btn"
        [attr.aria-selected]="activeTab() === 'products'"
        (click)="activeTab.set('products')"
      >
        Productos <span class="badge badge--neutral">{{ products().length }}</span>
      </button>
    </div>

    @if (errorMessage()) {
      <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-4)">
        <span>{{ errorMessage() }}</span>
        <button type="button" class="btn btn--secondary btn--sm" (click)="loadAll()">Reintentar</button>
      </div>
    }

    <!-- TAB: RECETAS -->
    @if (activeTab() === 'recipes') {
      <section aria-label="Recetas">
        @if (loadingRecipes()) {
          <div class="recipes-grid">
            <div class="card skeleton" style="height: 140px"></div>
            <div class="card skeleton" style="height: 140px"></div>
          </div>
        } @else if (recipes().length === 0) {
          <div class="card empty-state">
            <p class="empty-state__title">Aún no hay recetas creadas</p>
            <p class="empty-state__desc">Añade tu primera receta con sus ingredientes y elaboración.</p>
            <button type="button" class="btn btn--primary btn--sm" (click)="openCreateRecipe()">
              + Nueva receta
            </button>
          </div>
        } @else {
          <div class="recipes-grid">
            @for (recipe of recipes(); track recipe.id) {
              <article class="card recipe-card">
                <div class="recipe-card__header">
                  <h2 class="recipe-card__title">{{ recipe.name }}</h2>
                  <span class="badge badge--primary tabular-nums">
                    {{ recipe.ingredients.length }} ingr.
                  </span>
                </div>
                @if (recipe.elaboration) {
                  <p class="recipe-card__desc">{{ recipe.elaboration }}</p>
                }
                <ul class="ingr-preview">
                  @for (ing of recipe.ingredients.slice(0, 4); track ing.ingredientId) {
                    <li class="text-secondary">
                      {{ ing.productName }}
                      @if (ing.grams) {
                        <span class="tabular-nums">· {{ ing.grams }} g</span>
                      }
                      @if (ing.units) {
                        <span class="tabular-nums">· {{ ing.units }} ud</span>
                      }
                    </li>
                  }
                </ul>
                <div class="recipe-card__actions">
                  <button type="button" class="btn btn--secondary btn--sm" (click)="openEditRecipe(recipe)">
                    Ver / Editar
                  </button>
                  <button
                    type="button"
                    class="btn btn--ghost btn--sm text-danger"
                    (click)="recipeToDelete.set(recipe)"
                  >
                    Eliminar
                  </button>
                </div>
              </article>
            }
          </div>
        }
      </section>
    }

    <!-- TAB: PRODUCTOS -->
    @if (activeTab() === 'products') {
      <section aria-label="Catálogo de productos">
        <div class="card" style="margin-bottom: var(--space-4)">
          <div class="filter-bar">
            <div class="field field--search">
              <label class="field__label" for="prod-search">Buscar producto</label>
              <input
                id="prod-search"
                type="search"
                class="input"
                placeholder="Ej. Leche, patata..."
                [value]="productSearch()"
                (input)="onProductSearch($event)"
              />
            </div>
            <div class="field">
              <label class="field__label" for="prod-filter-type">Tipo</label>
              <select
                id="prod-filter-type"
                class="select"
                [value]="productFilterType()"
                (change)="onProductTypeFilter($event)"
              >
                <option value="">Todos</option>
                @for (t of productTypes; track t) {
                  <option [value]="t">{{ productTypeLabels[t] }}</option>
                }
              </select>
            </div>
          </div>
        </div>

        <div class="card card--flush">
          @if (loadingProducts()) {
            <div style="padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-3)">
              <div class="skeleton skeleton--line"></div>
              <div class="skeleton skeleton--line"></div>
            </div>
          } @else if (products().length === 0) {
            <div class="empty-state">
              <p class="empty-state__title">No hay productos</p>
              <p class="empty-state__desc">Añade productos para usarlos en recetas y listas de la compra.</p>
              <button type="button" class="btn btn--primary btn--sm" (click)="openCreateProduct()">
                + Nuevo producto
              </button>
            </div>
          } @else {
            <div class="table-wrap">
              <table class="table">
                <caption class="sr-only">Catálogo de productos</caption>
                <thead>
                  <tr>
                    <th scope="col">Nombre</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Descripción</th>
                    <th scope="col" style="text-align: right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  @for (prod of products(); track prod.id) {
                    <tr>
                      <td style="font-weight: 500">{{ prod.name }}</td>
                      <td>
                        <span class="badge" [class]="'badge badge--' + productTypeVariant[prod.type]">
                          {{ productTypeLabels[prod.type] }}
                        </span>
                      </td>
                      <td class="text-secondary">{{ prod.description || '—' }}</td>
                      <td>
                        <div class="table__actions">
                          <button type="button" class="btn btn--ghost btn--sm" (click)="openEditProduct(prod)">
                            Editar
                          </button>
                          <button
                            type="button"
                            class="btn btn--ghost btn--sm text-danger"
                            (click)="productToDelete.set(prod)"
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
          }
        </div>
      </section>
    }

    <!-- Modal Producto -->
    <hmm-modal-dialog
      [open]="productModalOpen()"
      [title]="editingProduct() ? 'Editar producto' : 'Nuevo producto'"
      (closed)="productModalOpen.set(false)"
    >
      @if (productModalError()) {
        <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-4)">
          <span>{{ productModalError() }}</span>
        </div>
      }
      <form [formGroup]="productForm" (ngSubmit)="saveProduct()" class="form-grid" novalidate>
        <div class="field">
          <label class="field__label" for="prod-name">Nombre</label>
          <input id="prod-name" type="text" class="input" formControlName="name" maxlength="150" />
        </div>
        <div class="field">
          <label class="field__label" for="prod-type">Tipo</label>
          <select id="prod-type" class="select" formControlName="type">
            @for (t of productTypes; track t) {
              <option [value]="t">{{ productTypeLabels[t] }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label class="field__label" for="prod-desc">Descripción (opcional)</label>
          <input id="prod-desc" type="text" class="input" formControlName="description" maxlength="500" />
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn--secondary" (click)="productModalOpen.set(false)">
            Cancelar
          </button>
          <button type="submit" class="btn btn--primary" [disabled]="savingProduct()">
            Guardar
          </button>
        </div>
      </form>
    </hmm-modal-dialog>

    <!-- Modal Receta -->
    <hmm-modal-dialog
      [open]="recipeModalOpen()"
      [title]="editingRecipe() ? 'Editar receta' : 'Nueva receta'"
      size="lg"
      (closed)="recipeModalOpen.set(false)"
    >
      @if (recipeModalError()) {
        <div class="alert alert--error" role="alert" style="margin-bottom: var(--space-4)">
          <span>{{ recipeModalError() }}</span>
        </div>
      }
      <form [formGroup]="recipeForm" (ngSubmit)="saveRecipe()" class="form-grid" novalidate>
        <div class="field">
          <label class="field__label" for="rec-name">Nombre de la receta</label>
          <input id="rec-name" type="text" class="input" formControlName="name" maxlength="150" />
        </div>
        <div class="field">
          <label class="field__label" for="rec-elab">Elaboración (opcional)</label>
          <textarea
            id="rec-elab"
            class="textarea"
            formControlName="elaboration"
            maxlength="5000"
            placeholder="Pasos para preparar la receta..."
          ></textarea>
        </div>

        <div class="ingredients-section">
          <div class="ingredients-section__header">
            <h3 class="ingredients-section__title">Ingredientes</h3>
            <button type="button" class="btn btn--secondary btn--sm" (click)="addIngredientRow()">
              + Añadir ingrediente
            </button>
          </div>

          <div formArrayName="ingredients" class="ingredients-list">
            @for (ctrl of ingredientsArray.controls; track $index) {
              <div [formGroupName]="$index" class="ingredient-row">
                <div class="field ingredient-row__prod">
                  <label class="field__label sr-only">Producto</label>
                  <select class="select" formControlName="ingredientId">
                    <option value="">Producto...</option>
                    @for (p of allProducts(); track p.id) {
                      <option [value]="p.id">{{ p.name }}</option>
                    }
                  </select>
                </div>
                <div class="field ingredient-row__num">
                  <label class="field__label sr-only">Gramos</label>
                  <input
                    type="number"
                    min="1"
                    class="input tabular-nums"
                    placeholder="Gramos"
                    formControlName="grams"
                  />
                </div>
                <div class="field ingredient-row__num">
                  <label class="field__label sr-only">Unidades</label>
                  <input
                    type="number"
                    min="1"
                    class="input tabular-nums"
                    placeholder="Unid."
                    formControlName="units"
                  />
                </div>
                <button
                  type="button"
                  class="btn btn--ghost btn--icon text-danger"
                  aria-label="Quitar ingrediente"
                  (click)="removeIngredientRow($index)"
                >
                  ×
                </button>
              </div>
            }
          </div>
          <p class="field__hint">Indica gramos o unidades (mayor que 0) para cada ingrediente.</p>
        </div>

        <div class="form-actions">
          <button type="button" class="btn btn--secondary" (click)="recipeModalOpen.set(false)">
            Cancelar
          </button>
          <button type="submit" class="btn btn--primary" [disabled]="savingRecipe()">
            Guardar receta
          </button>
        </div>
      </form>
    </hmm-modal-dialog>

    <!-- Confirmaciones -->
    <hmm-confirm-dialog
      [open]="Boolean(productToDelete())"
      title="Eliminar producto"
      [message]="'¿Eliminar el producto «' + (productToDelete()?.name || '') + '»?'"
      confirmLabel="Eliminar"
      [busy]="deleting()"
      (cancelled)="productToDelete.set(null)"
      (confirmed)="confirmDeleteProduct()"
    />

    <hmm-confirm-dialog
      [open]="Boolean(recipeToDelete())"
      title="Eliminar receta"
      [message]="'¿Eliminar la receta «' + (recipeToDelete()?.name || '') + '»?'"
      confirmLabel="Eliminar"
      [busy]="deleting()"
      (cancelled)="recipeToDelete.set(null)"
      (confirmed)="confirmDeleteRecipe()"
    />
  `,
})
export class KitchenPage implements OnInit {
  private readonly kitchenService = inject(KitchenService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  protected readonly Boolean = Boolean;
  protected readonly productTypes = PRODUCT_TYPES;
  protected readonly productTypeLabels = PRODUCT_TYPE_LABELS;
  protected readonly productTypeVariant = PRODUCT_TYPE_BADGE_VARIANT;

  protected readonly activeTab = signal<KitchenTab>('recipes');
  protected readonly loadingRecipes = signal(true);
  protected readonly loadingProducts = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly recipes = signal<RecipeDto[]>([]);
  protected readonly products = signal<ProductDto[]>([]);
  protected readonly allProducts = signal<ProductDto[]>([]);

  protected readonly productSearch = signal('');
  protected readonly productFilterType = signal<ProductType | ''>('');

  protected readonly productModalOpen = signal(false);
  protected readonly editingProduct = signal<ProductDto | null>(null);
  protected readonly savingProduct = signal(false);
  protected readonly productModalError = signal<string | null>(null);
  protected readonly productToDelete = signal<ProductDto | null>(null);

  protected readonly recipeModalOpen = signal(false);
  protected readonly editingRecipe = signal<RecipeDto | null>(null);
  protected readonly savingRecipe = signal(false);
  protected readonly recipeModalError = signal<string | null>(null);
  protected readonly recipeToDelete = signal<RecipeDto | null>(null);

  protected readonly deleting = signal(false);

  protected readonly productForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    type: ['Food' as ProductType, Validators.required],
    description: ['', Validators.maxLength(500)],
  });

  protected readonly recipeForm = this.fb.group({
    name: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(150)]),
    elaboration: this.fb.nonNullable.control('', Validators.maxLength(5000)),
    ingredients: this.fb.array([] as ReturnType<KitchenPage['createIngredientGroup']>[]),
  });

  protected get ingredientsArray(): FormArray {
    return this.recipeForm.controls.ingredients;
  }

  ngOnInit(): void {
    this.loadAll();
  }

  protected loadAll(): void {
    this.errorMessage.set(null);
    this.loadRecipes();
    this.loadProducts();
  }

  private loadRecipes(): void {
    this.loadingRecipes.set(true);
    this.kitchenService.listRecipes().subscribe({
      next: (list) => {
        this.recipes.set(list);
        this.loadingRecipes.set(false);
      },
      error: (err: unknown) => {
        this.loadingRecipes.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  private loadProducts(): void {
    this.loadingProducts.set(true);
    const hasFilter = Boolean(this.productSearch().trim() || this.productFilterType());
    this.kitchenService
      .listProducts(this.productSearch(), this.productFilterType() || undefined)
      .subscribe({
        next: (list) => {
          this.products.set(list);
          if (!hasFilter) this.allProducts.set(list);
          this.loadingProducts.set(false);
        },
        error: (err: unknown) => {
          this.loadingProducts.set(false);
          this.errorMessage.set(extractApiErrorMessage(err));
        },
      });
  }

  protected onProductSearch(event: Event): void {
    this.productSearch.set((event.target as HTMLInputElement).value);
    this.loadProducts();
  }

  protected onProductTypeFilter(event: Event): void {
    this.productFilterType.set((event.target as HTMLSelectElement).value as ProductType | '');
    this.loadProducts();
  }

  // Products CRUD
  protected openCreateProduct(): void {
    this.editingProduct.set(null);
    this.productModalError.set(null);
    this.productForm.reset({ name: '', type: 'Food', description: '' });
    this.productModalOpen.set(true);
  }

  protected openEditProduct(prod: ProductDto): void {
    this.editingProduct.set(prod);
    this.productModalError.set(null);
    this.productForm.reset({
      name: prod.name,
      type: prod.type,
      description: prod.description ?? '',
    });
    this.productModalOpen.set(true);
  }

  protected saveProduct(): void {
    if (this.productForm.invalid) return;
    const raw = this.productForm.getRawValue();
    const payload = {
      name: raw.name.trim(),
      type: raw.type,
      description: raw.description.trim() || null,
    };

    const editing = this.editingProduct();
    this.savingProduct.set(true);
    this.productModalError.set(null);
    const req$ = editing
      ? this.kitchenService.updateProduct(editing.id, payload)
      : this.kitchenService.createProduct(payload);

    req$.subscribe({
      next: () => {
        this.savingProduct.set(false);
        this.productModalOpen.set(false);
        this.toast.success(editing ? 'Producto actualizado.' : 'Producto creado.');
        this.loadProducts();
      },
      error: (err: unknown) => {
        this.savingProduct.set(false);
        this.productModalError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected confirmDeleteProduct(): void {
    const prod = this.productToDelete();
    if (!prod) return;
    this.deleting.set(true);
    this.kitchenService.deleteProduct(prod.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.productToDelete.set(null);
        this.toast.success('Producto eliminado.');
        this.loadProducts();
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.productToDelete.set(null);
        this.toast.error(extractApiErrorMessage(err));
      },
    });
  }

  // Recipes CRUD
  private createIngredientGroup(ing?: { ingredientId: number; grams: number | null; units: number | null }) {
    return this.fb.group({
      ingredientId: [ing?.ingredientId ? String(ing.ingredientId) : '', Validators.required],
      grams: [ing?.grams ?? null],
      units: [ing?.units ?? null],
    });
  }

  protected addIngredientRow(): void {
    this.ingredientsArray.push(this.createIngredientGroup());
  }

  protected removeIngredientRow(index: number): void {
    this.ingredientsArray.removeAt(index);
  }

  protected openCreateRecipe(): void {
    this.editingRecipe.set(null);
    this.recipeModalError.set(null);
    this.recipeForm.controls.name.setValue('');
    this.recipeForm.controls.elaboration.setValue('');
    this.ingredientsArray.clear();
    this.addIngredientRow();
    this.recipeModalOpen.set(true);
  }

  protected openEditRecipe(recipe: RecipeDto): void {
    this.editingRecipe.set(recipe);
    this.recipeModalError.set(null);
    this.recipeForm.controls.name.setValue(recipe.name);
    this.recipeForm.controls.elaboration.setValue(recipe.elaboration ?? '');
    this.ingredientsArray.clear();
    for (const ing of recipe.ingredients) {
      this.ingredientsArray.push(this.createIngredientGroup(ing));
    }
    if (recipe.ingredients.length === 0) {
      this.addIngredientRow();
    }
    this.recipeModalOpen.set(true);
  }

  protected saveRecipe(): void {
    this.recipeModalError.set(null);
    if (this.recipeForm.invalid) {
      this.recipeModalError.set('Completa el nombre y selecciona los productos de cada fila.');
      return;
    }

    const ingredients: RecipeIngredientInput[] = [];
    const seen = new Set<number>();

    for (const ctrl of this.ingredientsArray.controls) {
      const val = ctrl.value as { ingredientId: string; grams: number | null; units: number | null };
      const ingredientId = Number(val.ingredientId);
      const grams = val.grams ? Number(val.grams) : null;
      const units = val.units ? Number(val.units) : null;

      if (!ingredientId) continue;
      if (seen.has(ingredientId)) {
        this.recipeModalError.set('No puedes repetir el mismo ingrediente en la receta.');
        return;
      }
      if ((!grams || grams <= 0) && (!units || units <= 0)) {
        this.recipeModalError.set('Cada ingrediente debe tener gramos o unidades mayores que 0.');
        return;
      }
      seen.add(ingredientId);
      ingredients.push({ ingredientId, grams, units });
    }

    const payload = {
      name: this.recipeForm.controls.name.value.trim(),
      elaboration: this.recipeForm.controls.elaboration.value.trim() || null,
      ingredients,
    };

    const editing = this.editingRecipe();
    this.savingRecipe.set(true);
    const req$ = editing
      ? this.kitchenService.updateRecipe(editing.id, payload)
      : this.kitchenService.createRecipe(payload);

    req$.subscribe({
      next: () => {
        this.savingRecipe.set(false);
        this.recipeModalOpen.set(false);
        this.toast.success(editing ? 'Receta actualizada.' : 'Receta creada.');
        this.loadRecipes();
      },
      error: (err: unknown) => {
        this.savingRecipe.set(false);
        this.recipeModalError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected confirmDeleteRecipe(): void {
    const recipe = this.recipeToDelete();
    if (!recipe) return;
    this.deleting.set(true);
    this.kitchenService.deleteRecipe(recipe.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.recipeToDelete.set(null);
        this.recipes.update((list) => list.filter((r) => r.id !== recipe.id));
        this.toast.success('Receta eliminada.');
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.toast.error(extractApiErrorMessage(err));
      },
    });
  }
}
