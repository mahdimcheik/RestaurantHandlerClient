import { Component, computed, DOCUMENT, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';

export const CONSTRUCTION_NOTICE_KEY = 'construction-notice-dismissed';

/**
 * Avis provisoire tant que le site est en construction (`CONSTRUCTION_NOTICE`). Fermé, il ne
 * revient plus sur cet appareil ; stockage indisponible : fermé pour la visite seulement.
 */
@Component({
  selector: 'app-construction-banner',
  template: `
    @if (visible()) {
      <section class="banner gutter" aria-label="Site en construction">
        <p class="banner__text">
          <strong>Site en construction :</strong> les commandes passées ici ne sont pas encore
          préparées ni livrées. Pour commander, appelez le restaurant ou venez sur place.
        </p>
        <button
          type="button"
          class="btn-brand"
          aria-label="Fermer l'avis de site en construction"
          (click)="dismiss()"
        >
          Fermer
        </button>
      </section>
    }
  `,
})
export class ConstructionBanner {
  private readonly storage = inject(DOCUMENT).defaultView?.localStorage;
  private readonly dismissed = signal(this.read());
  protected readonly visible = computed(() => environment.CONSTRUCTION_NOTICE && !this.dismissed());

  protected dismiss(): void {
    this.dismissed.set(true);
    try {
      this.storage?.setItem(CONSTRUCTION_NOTICE_KEY, '1');
    } catch {
      // Stockage bloqué : l'avis reste fermé jusqu'au rechargement.
    }
  }

  private read(): boolean {
    try {
      return this.storage?.getItem(CONSTRUCTION_NOTICE_KEY) === '1';
    } catch {
      return false;
    }
  }
}
