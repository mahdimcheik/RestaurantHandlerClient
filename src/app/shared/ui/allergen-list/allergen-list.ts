import { Component, computed, input } from '@angular/core';
import { allergenText, ProductAllergens } from '../../allergens';

/**
 * Allergènes d'un produit, écrits en toutes lettres (US-E02-8) : la liste, « Aucun allergène
 * réglementaire », ou « À demander au restaurant » tant que le guide n'est pas renseigné.
 */
@Component({
  selector: 'app-allergen-list',
  host: { class: 'allergens', '[class.allergens--unknown]': '!info()?.known' },
  template: `<span class="allergens__label">Allergènes :</span> {{ text() }}`,
})
export class AllergenList {
  readonly info = input<ProductAllergens>();

  protected readonly text = computed(() => allergenText(this.info()));
}
