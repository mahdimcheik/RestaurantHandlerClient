import { DOCUMENT } from '@angular/common';
import { Component, computed, ElementRef, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { Icon } from '../icon/icon';

type CopyState = 'idle' | 'copied' | 'failed';

const COPY_MESSAGE_MS = 3000;

/**
 * Bouton « Partager » du pied de page : il ouvre un petit menu pour partager la page en cours
 * (WhatsApp et Facebook par simples liens, aucun script tiers ; copie du lien et, si l'appareil
 * le propose, sa feuille de partage). L'aperçu affiché par les réseaux vient des balises
 * Open Graph statiques de `index.html`, le même pour toutes les pages.
 */
@Component({
  selector: 'app-share-buttons',
  imports: [Icon],
  host: {
    class: 'share',
    '(document:keydown.escape)': 'closeAndFocus()',
    '(document:click)': 'closeIfOutside($event)',
  },
  template: `
    <button
      type="button"
      class="btn-brand share__button"
      [attr.aria-controls]="panelId"
      [attr.aria-expanded]="open()"
      (click)="open.set(!open())"
    >
      <app-icon name="share" />
      <span>Partager</span>
    </button>
    @if (open()) {
      <ul [id]="panelId" class="share__panel">
        <li>
          <a
            class="share__item"
            [href]="whatsappHref()"
            target="_blank"
            rel="noopener noreferrer"
            (click)="close()"
          >
            <app-icon name="chat" />
            <span>WhatsApp</span>
            <span class="visually-hidden">(nouvel onglet)</span>
          </a>
        </li>
        <li>
          <a
            class="share__item"
            [href]="facebookHref()"
            target="_blank"
            rel="noopener noreferrer"
            (click)="close()"
          >
            <app-icon name="users" />
            <span>Facebook</span>
            <span class="visually-hidden">(nouvel onglet)</span>
          </a>
        </li>
        @if (canCopy) {
          <li>
            <button type="button" class="share__item" (click)="copy()">
              <app-icon name="link" />
              <span>Copier le lien</span>
            </button>
          </li>
        }
        @if (canShare) {
          <li>
            <button type="button" class="share__item" (click)="shareNatively()">
              <app-icon name="share" />
              <span>Plus d’options</span>
            </button>
          </li>
        }
      </ul>
    }
    <p class="share__status" role="status">
      @switch (copyState()) {
        @case ('copied') {
          Lien copié
        }
        @case ('failed') {
          Copie impossible, copiez l’adresse depuis le navigateur
        }
      }
    </p>
  `,
})
export class ShareButtons {
  private static nextId = 0;

  /** Message accompagnant le lien. */
  readonly text = input.required<string>();

  protected readonly panelId = `share-panel-${ShareButtons.nextId++}`;
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly navigator = this.document.defaultView?.navigator;
  protected readonly canCopy = !!this.navigator?.clipboard;
  protected readonly canShare = typeof this.navigator?.share === 'function';
  protected readonly open = signal(false);
  protected readonly copyState = signal<CopyState>('idle');
  private resetTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly path = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  /** Adresse absolue de la page en cours. */
  readonly url = computed(() => new URL(this.path(), this.document.baseURI).href);
  protected readonly whatsappHref = computed(
    () => `https://wa.me/?text=${encodeURIComponent(`${this.text()} ${this.url()}`)}`,
  );
  protected readonly facebookHref = computed(
    () => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(this.url())}`,
  );

  protected close(): void {
    this.open.set(false);
  }

  protected closeAndFocus(): void {
    if (this.open()) {
      this.open.set(false);
      this.host.nativeElement.querySelector<HTMLElement>('.share__button')?.focus();
    }
  }

  protected closeIfOutside(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  protected async copy(): Promise<void> {
    this.close();
    try {
      await this.navigator!.clipboard.writeText(this.url());
      this.showCopyState('copied');
    } catch {
      this.showCopyState('failed');
    }
  }

  protected async shareNatively(): Promise<void> {
    this.close();
    try {
      await this.navigator!.share({
        title: this.document.title,
        text: this.text(),
        url: this.url(),
      });
    } catch {
      // Feuille de partage refermée ou refusée : rien à signaler.
    }
  }

  private showCopyState(state: CopyState): void {
    this.copyState.set(state);
    clearTimeout(this.resetTimer);
    this.resetTimer = setTimeout(() => this.copyState.set('idle'), COPY_MESSAGE_MS);
  }
}
