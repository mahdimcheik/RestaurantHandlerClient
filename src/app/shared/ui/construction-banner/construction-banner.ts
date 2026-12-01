import { Component } from '@angular/core';
import { environment } from '../../../../environments/environment';

/** Avis provisoire, impossible à fermer, tant que le site est en construction (`CONSTRUCTION_NOTICE`). */
@Component({
  selector: 'app-construction-banner',
  template: `
    @if (visible) {
      <section class="banner gutter" aria-label="Site en construction">
        <p class="banner__text">
          <strong>Site en construction :</strong> les commandes passées ici ne sont pas encore
          préparées ni livrées. Pour commander, appelez le restaurant ou venez sur place.
        </p>
      </section>
    }
  `,
})
export class ConstructionBanner {
  protected readonly visible = environment.CONSTRUCTION_NOTICE;
}
