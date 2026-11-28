import { Component, inject, input } from '@angular/core';
import { PublicStore } from '../../shared/services/public-store.service';
import { SITE_DETAILS } from '../../shared/site-details';
import { LegalDocument } from './components/legal-document';
import { LegalIdentity } from './components/legal-identity';

export type LegalPageKind = 'terms';

/**
 * CGV. Le texte reste à rédiger hors du code et à faire valider
 * (conformité, question ouverte 6) : chaque rubrique encore vide est signalée comme telle.
 */
@Component({
  selector: 'app-legal-page',
  imports: [LegalDocument, LegalIdentity],
  templateUrl: './legal-page.html',
})
export class LegalPage {
  private readonly store = inject(PublicStore);

  /** Donnée de route `page`. */
  readonly page = input.required<LegalPageKind>();

  protected readonly updatedOn = SITE_DETAILS.legalUpdatedOn;

  constructor() {
    this.store.info.load();
  }
}
