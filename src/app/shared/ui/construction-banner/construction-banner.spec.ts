import { TestBed } from '@angular/core/testing';
import { CONSTRUCTION_NOTICE_KEY, ConstructionBanner } from './construction-banner';

describe('ConstructionBanner', () => {
  beforeEach(() => localStorage.clear());

  async function render() {
    const fixture = TestBed.createComponent(ConstructionBanner);
    await fixture.whenStable();
    return fixture;
  }

  it('prévient que le site est en construction', async () => {
    const fixture = await render();
    expect(fixture.nativeElement.textContent).toContain('Site en construction');
  });

  it('se ferme et retient ce choix sur l’appareil', async () => {
    const fixture = await render();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).not.toContain('Site en construction');
    expect(localStorage.getItem(CONSTRUCTION_NOTICE_KEY)).toBe('1');
  });

  it('ne réapparaît pas une fois fermé', async () => {
    localStorage.setItem(CONSTRUCTION_NOTICE_KEY, '1');
    const fixture = await render();
    expect(fixture.nativeElement.textContent).not.toContain('Site en construction');
  });
});
