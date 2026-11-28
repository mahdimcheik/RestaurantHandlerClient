import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Allergen, ProductDetails } from '../../../../core/api/generated';
import { apiErrorMessage } from '../../../../core/http/api-error';
import { ALLERGENS } from '../../../../shared/allergens';
import { ProductsService } from '../../../../shared/services/products.service';
import { StoreService } from '../../../../shared/services/store.service';

/** Ligne du guide : un produit et ses allergènes tels qu'affichés (brouillon compris). */
interface GuideRow {
  id: string;
  name: string;
  allergens: ReadonlySet<Allergen>;
  /** Déjà enregistré au moins une fois (une liste vide veut alors dire « aucun »). */
  known: boolean;
  changed: boolean;
}

interface GuideGroup {
  id: string;
  name: string;
  rows: GuideRow[];
}

/**
 * Guide allergènes (US-E02-8) : une grille produits × 14 allergènes réglementaires, groupée par
 * catégorie, où le Manager coche ce que contient chaque produit, options proposées comprises.
 * Les cases cochées restent en brouillon jusqu'à « Enregistrer », qui envoie les lignes modifiées
 * en un appel. Un produit jamais enregistré est « Non renseigné » : le client lit alors « à
 * demander au restaurant », pas « aucun allergène ».
 */
@Component({
  selector: 'app-allergen-guide-page',
  templateUrl: './allergen-guide-page.html',
})
export class AllergenGuidePage {
  private readonly store = inject(StoreService);
  private readonly products = inject(ProductsService);

  protected readonly allergens = ALLERGENS;

  /** Lignes modifiées et pas encore enregistrées, par produit. */
  private readonly draft = signal<ReadonlyMap<string, ReadonlySet<Allergen>>>(new Map());

  protected readonly groups = computed<GuideGroup[]>(() => {
    const draft = this.draft();
    const products = this.store.products.value().filter((product) => !product.isArchived);
    return [...this.store.categories.value()]
      .filter((category) => !category.isArchived)
      .sort((a, b) => a.position - b.position)
      .map((category) => ({
        id: category.id,
        name: category.name,
        rows: products
          .filter((product) => product.categoryId === category.id)
          .sort((a, b) => a.position - b.position)
          .map((product) => rowOf(product, draft.get(product.id))),
      }))
      .filter((group) => group.rows.length > 0);
  });

  protected readonly changedCount = computed(() => this.draft().size);
  protected readonly unknownCount = computed(
    () =>
      this.groups()
        .flatMap((group) => group.rows)
        .filter((row) => !row.known && !row.changed).length,
  );

  protected readonly loading = computed(
    () => this.store.products.isLoading() || this.store.categories.isLoading(),
  );
  protected readonly loadError = computed(() => {
    const error = this.store.products.error() ?? this.store.categories.error();
    return error ? apiErrorMessage(error) : '';
  });

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  constructor() {
    this.store.categories.load();
    this.store.products.load();
  }

  protected toggle(row: GuideRow, allergen: Allergen): void {
    const next = new Set(row.allergens);
    if (next.has(allergen)) {
      next.delete(allergen);
    } else {
      next.add(allergen);
    }
    this.edit(row.id, next);
  }

  /** Renseigne une ligne sans allergène : décoche tout et la marque à enregistrer. */
  protected clear(row: GuideRow): void {
    this.draft.update((draft) => new Map(draft).set(row.id, new Set()));
    this.notice.set('');
  }

  protected cancel(): void {
    this.draft.set(new Map());
    this.error.set('');
  }

  protected async save(): Promise<void> {
    const rows = [...this.draft()].map(([productId, allergens]) => ({
      productId,
      allergens: ALLERGENS.map((a) => a.id).filter((id) => allergens.has(id)),
    }));
    if (rows.length === 0) {
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await firstValueFrom(this.products.setAllergens(rows));
      this.draft.set(new Map());
      this.notice.set(
        rows.length === 1
          ? 'Guide allergènes enregistré pour 1 produit.'
          : `Guide allergènes enregistré pour ${rows.length} produits.`,
      );
    } catch (error) {
      this.error.set(apiErrorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  /** Une ligne revenue à son état enregistré sort du brouillon. */
  private edit(productId: string, allergens: ReadonlySet<Allergen>): void {
    const saved = this.store.products.value().find((product) => product.id === productId);
    const unchanged =
      !!saved?.allergensUpdatedAt &&
      saved.allergens.length === allergens.size &&
      saved.allergens.every((allergen) => allergens.has(allergen));
    this.draft.update((draft) => {
      const next = new Map(draft);
      if (unchanged) {
        next.delete(productId);
      } else {
        next.set(productId, allergens);
      }
      return next;
    });
    this.notice.set('');
  }
}

function rowOf(product: ProductDetails, draft: ReadonlySet<Allergen> | undefined): GuideRow {
  return {
    id: product.id,
    name: product.name,
    allergens: draft ?? new Set(product.allergens),
    known: !!product.allergensUpdatedAt,
    changed: !!draft,
  };
}
