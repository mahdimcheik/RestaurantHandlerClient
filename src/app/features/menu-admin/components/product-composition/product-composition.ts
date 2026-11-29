import { Component, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { form } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { CompositionDetails, IngredientDetails } from '../../../../core/api/generated';
import { apiErrorMessage } from '../../../../core/http/api-error';
import { ProductsService } from '../../../../shared/services/products.service';
import { StoreService } from '../../../../shared/services/store.service';
import { CheckboxField } from '../../../../shared/ui/checkbox-field/checkbox-field';
import { Icon } from '../../../../shared/ui/icon/icon';
import { ModalDialog } from '../../../../shared/ui/modal-dialog/modal-dialog';
import { IngredientQuickAdd } from '../ingredient-quick-add';

interface CompositionModel {
  ingredients: { ingredientId: string; isRemovable: boolean }[];
}

const toModel = (composition: CompositionDetails | undefined): CompositionModel => ({
  ingredients:
    composition?.ingredients.map((ingredient) => ({
      ingredientId: ingredient.ingredientId,
      isRemovable: ingredient.isRemovable,
    })) ?? [],
});

/** Nom comparable sans casse ni accents. */
const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('fr');

/**
 * Ingrédients d'un produit, choisis dans la liste des ingrédients. Un ingrédient retirable se
 * retire ou se remplace par tout ingrédient « proposé en remplacement », au surcoût calculé par
 * le serveur d'après les prix de référence. Les suppléments passent par un groupe d'options.
 * Le choix se fait dans un dialogue à cases à cocher ; l'enregistrement est déclenché par la fiche (`save`).
 */
@Component({
  selector: 'app-product-composition',
  imports: [CheckboxField, Icon, IngredientQuickAdd, ModalDialog],
  templateUrl: './product-composition.html',
})
export class ProductComposition {
  readonly productId = input.required<string>();
  readonly composition = input<CompositionDetails>();

  private readonly products = inject(ProductsService);
  private readonly store = inject(StoreService);

  protected readonly model = linkedSignal(() => toModel(this.composition()));
  protected readonly form = form(this.model);

  private readonly byId = computed(
    () => new Map(this.store.ingredients.value().map((ingredient) => [ingredient.id, ingredient])),
  );
  /** Identifiants des ingrédients de la composition. */
  protected readonly selected = computed(
    () => new Set(this.model().ingredients.map((ingredient) => ingredient.ingredientId)),
  );
  protected readonly search = signal('');
  /**
   * Ingrédients proposés dans le dialogue, par ordre alphabétique : les archivés n'y figurent que
   * s'ils sont déjà dans la composition, pour pouvoir les décocher.
   */
  protected readonly choices = computed(() => {
    const selected = this.selected();
    const query = normalize(this.search().trim());
    return this.store.ingredients
      .value()
      .filter((ingredient) => !ingredient.isArchived || selected.has(ingredient.id))
      .filter((ingredient) => normalize(ingredient.name).includes(query))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  });

  /** Vrai quand la liste diffère de la composition enregistrée. */
  readonly dirty = computed(() => JSON.stringify(this.model()) !== JSON.stringify(this.saved()));
  private readonly saved = linkedSignal(() => toModel(this.composition()));

  private readonly picker = viewChild.required(ModalDialog);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  constructor() {
    this.store.ingredients.load();
  }

  protected ingredientOf(id: string): IngredientDetails | undefined {
    return this.byId().get(id);
  }

  protected openPicker(): void {
    this.search.set('');
    this.picker().open();
  }

  protected closePicker(): void {
    this.picker().close();
  }

  /** Coché : ajouté en fin de composition, retirable ; décoché : retiré. */
  protected toggle(ingredientId: string, checked: boolean): void {
    if (checked === this.selected().has(ingredientId)) {
      return;
    }
    this.model.update((model) => ({
      ingredients: checked
        ? [...model.ingredients, { ingredientId, isRemovable: true }]
        : model.ingredients.filter((ingredient) => ingredient.ingredientId !== ingredientId),
    }));
    this.notice.set('');
  }

  protected remove(index: number): void {
    this.model.update((model) => ({
      ingredients: model.ingredients.filter((_, i) => i !== index),
    }));
    this.notice.set('');
  }

  /** Un ingrédient créé depuis la fiche s'ajoute directement à la composition. */
  protected created(ingredient: IngredientDetails): void {
    this.toggle(ingredient.id, true);
    this.notice.set(`« ${ingredient.name} » créé et ajouté à la composition.`);
  }

  /** Enregistre la composition si elle a changé ; faux en cas d'échec (message affiché). */
  async save(): Promise<boolean> {
    this.error.set('');
    this.notice.set('');
    if (!this.dirty()) {
      return true;
    }
    try {
      const updated = await firstValueFrom(
        this.products.setComposition(this.productId(), {
          ingredients: this.model().ingredients.map(({ ingredientId, isRemovable }) => ({
            ingredientId,
            isRemovable,
          })),
        }),
      );
      this.saved.set(toModel(updated.composition));
      this.model.set(toModel(updated.composition));
      return true;
    } catch (error) {
      this.error.set(apiErrorMessage(error));
      return false;
    }
  }
}
