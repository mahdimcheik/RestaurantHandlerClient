import { Component, computed, input, model, output } from '@angular/core';
import { CustomizationState, missingGroups, ruleText, swapSummary } from './customization';
import { ChoiceGroup, CustomizableProduct, ingredientNamer, ReplacementOption } from './model';
import { OptionGroup } from './option-group';

/**
 * Réglages d'un produit sur sa fiche : résumé de l'échange d'ingrédients et bouton qui ouvre son
 * dialogue (`editIngredients`, l'hôte pose `app-ingredients-editor`), choix d'options dans leurs
 * bornes. L'état vit chez le parent (`[(state)]`).
 */
@Component({
  selector: 'app-product-options',
  imports: [OptionGroup],
  template: `
    @if (product().ingredients.length > 0) {
      <fieldset class="picker">
        <legend class="picker__legend">Composition</legend>
        <p class="picker__summary">
          @if (summary().length > 0) {
            {{ summary().join(', ') }}
          } @else {
            Composition d'origine
          }
        </p>
        <button
          type="button"
          class="btn btn--outline"
          aria-haspopup="dialog"
          (click)="editIngredients.emit()"
        >
          Modifier les ingrédients
        </button>
      </fieldset>
    }

    @if (groups()) {
      @for (group of product().groups; track group.id) {
        <fieldset class="picker" [class.picker--missing]="isMissing(group)">
          <legend class="picker__legend">
            {{ group.label }}
            <span class="picker__rule">{{ rule(group) }}</span>
          </legend>
          <app-option-group [group]="group" [(state)]="state" (picked)="picked.emit()" />
        </fieldset>
      }
    }
  `,
})
export class ProductOptions {
  readonly product = input.required<CustomizableProduct>();
  readonly replacements = input<readonly ReplacementOption[]>([]);
  readonly state = model.required<CustomizationState>();
  /** `false` : la composition seule, les groupes étant choisis ailleurs (assistant pas à pas). */
  readonly groups = input(true);
  /** Un choix unique vient d'être fait. */
  readonly picked = output<void>();
  /** Le client veut échanger des ingrédients : l'hôte ouvre le dialogue. */
  readonly editIngredients = output<void>();

  protected readonly summary = computed(() =>
    swapSummary(this.product(), this.state(), ingredientNamer(this.product(), this.replacements())),
  );
  private readonly missing = computed(() => missingGroups(this.product(), this.state()));

  protected isMissing(group: ChoiceGroup): boolean {
    return this.missing().includes(group);
  }

  protected rule(group: ChoiceGroup): string {
    return ruleText(group.min, group.max);
  }
}
