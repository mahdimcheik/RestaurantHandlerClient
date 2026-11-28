import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ALLERGENS, allergenText } from '../../../../shared/allergens';
import { PublicStore } from '../../../../shared/services/public-store.service';
import { LegalDocument, LegalSection } from '../../components/legal-document';

/**
 * Guide allergènes public (US-E02-8, règlement INCO) : pour chaque rubrique de la carte, un tableau
 * produits × 14 allergènes réglementaires rempli au back-office, puis les menus et les allergènes de
 * chacun de leurs choix. Un produit pas encore renseigné l'indique en toutes lettres.
 */
@Component({
  selector: 'app-allergen-page',
  imports: [RouterLink, LegalDocument],
  templateUrl: './allergen-page.html',
})
export class AllergenPage {
  private readonly store = inject(PublicStore);

  protected readonly allergens = ALLERGENS;
  protected readonly info = this.store.info.value;
  protected readonly loading = computed(() => !this.store.card.value() && !this.store.card.error());
  protected readonly failed = computed(() => !!this.store.card.error());

  protected readonly categories = computed(() =>
    (this.store.card.value()?.categories ?? []).filter((category) => category.products.length > 0),
  );
  protected readonly menus = computed(() => this.store.card.value()?.menus ?? []);

  protected readonly sections = computed<LegalSection[]>(() => [
    ...this.categories().map((category) => ({ id: anchor(category.id), label: category.name })),
    ...(this.menus().length > 0 ? [{ id: 'menus', label: 'Menus' }] : []),
  ]);

  protected readonly anchor = anchor;

  protected optionAllergens(productId: string): string {
    return allergenText(this.store.allergens().get(productId));
  }

  constructor() {
    this.store.card.load();
    this.store.info.load();
  }
}

function anchor(id: string): string {
  return `rubrique-${id}`;
}
