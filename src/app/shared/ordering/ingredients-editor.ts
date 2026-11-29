import { Component, computed, input, linkedSignal, model, output } from '@angular/core';
import { EurosPipe } from '../utils/money';
import { CustomizationState, isRemoved, setSwap } from './customization';
import {
  CustomizableProduct,
  ProductIngredient,
  ReplacementOption,
  swapCandidates,
  swapSurcharge,
} from './model';

/**
 * Échange d'ingrédients (R4, ADR-0015), dans un dialogue ouvert depuis la fiche : à gauche la
 * composition, cochée (décocher retire), à droite les ingrédients à ajouter, décochés (un
 * remplaçant proposé, ou un ingrédient de base pour le doubler). Le choix se fait sur un brouillon,
 * écrit dans `state` seulement à la validation. Le supplément affiché est indicatif : le devis du
 * serveur fait foi.
 */
@Component({
  selector: 'app-ingredients-editor',
  imports: [EurosPipe],
  template: `
    <section class="wizard" aria-labelledby="ingredients-title">
      <p class="wizard__progress">{{ product().name }}</p>
      <h2 id="ingredients-title" class="wizard__title display-title display-title--md">
        Modifier les ingrédients
      </h2>
      <div class="wizard__body swap">
        <fieldset class="swap__column">
          <legend class="swap__legend">Dans votre {{ product().name }}</legend>
          <ul class="swap__list">
            @for (ingredient of product().ingredients; track ingredient.id) {
              <li>
                <label class="swap__item">
                  <input
                    type="checkbox"
                    class="swap__check"
                    [checked]="!removed(ingredient)"
                    [disabled]="!ingredient.isRemovable || !ingredient.isAvailable"
                    (change)="toggleRemoved(ingredient.id)"
                  />
                  <span class="swap__name">{{ ingredient.name }}</span>
                  @if (!ingredient.isAvailable) {
                    <span class="badge badge--danger">Rupture</span>
                  } @else if (!ingredient.isRemovable) {
                    <span class="swap__meta">fixe</span>
                  }
                </label>
              </li>
            }
          </ul>
        </fieldset>
        <fieldset class="swap__column">
          <legend class="swap__legend">Ajouter</legend>
          @if (candidates().length > 0) {
            <ul class="swap__list">
              @for (candidate of candidates(); track candidate.id) {
                <li>
                  <label class="swap__item">
                    <input
                      type="checkbox"
                      class="swap__check"
                      [checked]="isAdded(candidate.id)"
                      (change)="toggleAdded(candidate.id)"
                    />
                    <span class="swap__name">
                      {{ candidate.name }}
                      @if (candidate.isBase) {
                        <span class="swap__meta">en plus</span>
                      }
                    </span>
                    @if (candidate.priceCents) {
                      <span class="swap__meta">+ {{ candidate.priceCents | euros }}</span>
                    }
                  </label>
                </li>
              }
            </ul>
          } @else {
            <p class="swap__meta">Aucun ingrédient à ajouter.</p>
          }
        </fieldset>
      </div>
      <p class="swap__total" aria-live="polite">
        @if (surcharge(); as surcharge) {
          Supplément estimé : + {{ surcharge | euros }}
        } @else if (surcharge() === 0) {
          Sans supplément
        }
      </p>
      <div class="wizard__actions">
        <button type="button" class="btn-brand" (click)="back.emit()">Annuler</button>
        <button type="button" class="btn-brand btn-brand--solid" (click)="apply()">Valider</button>
      </div>
    </section>
  `,
})
export class IngredientsEditor {
  readonly product = input.required<CustomizableProduct>();
  readonly replacements = input<readonly ReplacementOption[]>([]);
  readonly state = model.required<CustomizationState>();
  readonly submit = output<void>();
  /** Annuler : rien n'est changé. */
  readonly back = output<void>();

  private readonly draft = linkedSignal(() => this.state());
  protected readonly candidates = computed(() =>
    swapCandidates(this.product(), this.replacements()),
  );
  protected readonly surcharge = computed(() => {
    const draft = this.draft();
    const removed = this.product().ingredients.filter((i) => isRemoved(i, draft));
    const added = this.candidates().filter((c) => draft.added.includes(c.id));
    return swapSurcharge(removed, added);
  });

  protected removed(ingredient: ProductIngredient): boolean {
    return isRemoved(ingredient, this.draft());
  }

  protected isAdded(id: string): boolean {
    return this.draft().added.includes(id);
  }

  protected toggleRemoved(id: string): void {
    this.draft.update((draft) => setSwap(draft, toggle(draft.removed, id), draft.added));
  }

  protected toggleAdded(id: string): void {
    this.draft.update((draft) => setSwap(draft, draft.removed, toggle(draft.added, id)));
  }

  /** Les choix d'options faits entre-temps sont repris de `state`, seul l'échange vient du brouillon. */
  protected apply(): void {
    const { removed, added } = this.draft();
    this.state.update((state) => setSwap(state, removed, added));
    this.submit.emit();
  }
}

function toggle(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];
}
