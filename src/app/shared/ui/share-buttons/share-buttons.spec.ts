import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ShareButtons } from './share-buttons';

@Component({ template: '' })
class Blank {}

describe('ShareButtons', () => {
  let attached: HTMLElement | undefined;

  const setup = async (path = '/carte') => {
    TestBed.configureTestingModule({
      imports: [ShareButtons],
      providers: [provideRouter([{ path: '**', component: Blank }])],
    });
    await TestBed.inject(Router).navigateByUrl(path);
    const fixture = TestBed.createComponent(ShareButtons);
    fixture.componentRef.setInput('text', 'La carte de Greenadine');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    attached = el;
    const toggle = el.querySelector<HTMLButtonElement>('.share__button')!;
    const openMenu = async () => {
      toggle.click();
      await fixture.whenStable();
    };
    const item = (label: string) =>
      [...el.querySelectorAll<HTMLElement>('.share__item')].find((b) =>
        b.textContent?.includes(label),
      );
    return { fixture, el, toggle, openMenu, item };
  };

  afterEach(() => {
    attached?.remove();
    Reflect.deleteProperty(navigator, 'clipboard');
    Reflect.deleteProperty(navigator, 'share');
  });

  it('montre un seul bouton « Partager », menu fermé', async () => {
    const { el, toggle } = await setup();
    expect(toggle.textContent).toContain('Partager');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('.share__panel')).toBeNull();
  });

  it('partage la page en cours par WhatsApp et Facebook', async () => {
    const { el, toggle, openMenu } = await setup('/commander/produit/p 1');
    await openMenu();

    const url = new URL('/commander/produit/p%201', document.baseURI).href;
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('.share__panel')?.id).toBe(toggle.getAttribute('aria-controls'));
    const [whatsapp, facebook] = [...el.querySelectorAll('a')];
    expect(whatsapp.getAttribute('href')).toBe(
      `https://wa.me/?text=${encodeURIComponent(`La carte de Greenadine ${url}`)}`,
    );
    expect(facebook.getAttribute('href')).toBe(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    );
    expect(whatsapp.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('suit la navigation', async () => {
    const { fixture, el, openMenu } = await setup('/carte');
    await TestBed.inject(Router).navigateByUrl('/a-propos');
    await openMenu();
    await fixture.whenStable();

    const facebook = el.querySelectorAll('a')[1];
    expect(facebook.getAttribute('href')).toContain(
      encodeURIComponent(new URL('/a-propos', document.baseURI).href),
    );
  });

  it('se ferme par Échap et rend le focus au bouton', async () => {
    const { fixture, el, toggle, openMenu } = await setup();
    await openMenu();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();

    expect(el.querySelector('.share__panel')).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it('se ferme au clic en dehors', async () => {
    const { fixture, el, openMenu } = await setup();
    await openMenu();

    document.body.click();
    await fixture.whenStable();

    expect(el.querySelector('.share__panel')).toBeNull();
  });

  it('masque la copie et la feuille de partage quand l’appareil ne les propose pas', async () => {
    const { openMenu, item } = await setup();
    await openMenu();
    expect(item('Copier le lien')).toBeUndefined();
    expect(item('Plus d’options')).toBeUndefined();
  });

  it('copie le lien, referme le menu et le confirme', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { fixture, el, openMenu, item } = await setup();
    await openMenu();

    item('Copier le lien')!.click();
    await fixture.whenStable();

    expect(writeText).toHaveBeenCalledWith(new URL('/carte', document.baseURI).href);
    expect(el.querySelector('.share__panel')).toBeNull();
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Lien copié');
  });

  it('signale une copie refusée', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('refus'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { fixture, el, openMenu, item } = await setup();
    await openMenu();

    item('Copier le lien')!.click();
    await fixture.whenStable();

    expect(el.querySelector('[role="status"]')?.textContent).toContain('Copie impossible');
  });

  it('ouvre la feuille de partage de l’appareil', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('fermée', 'AbortError'));
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    const { fixture, openMenu, item } = await setup();
    await openMenu();

    item('Plus d’options')!.click();
    await fixture.whenStable();

    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({
        text: 'La carte de Greenadine',
        url: new URL('/carte', document.baseURI).href,
      }),
    );
  });
});
