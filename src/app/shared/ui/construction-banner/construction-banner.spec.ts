import { TestBed } from '@angular/core/testing';
import { ConstructionBanner } from './construction-banner';

describe('ConstructionBanner', () => {
  async function render() {
    const fixture = TestBed.createComponent(ConstructionBanner);
    await fixture.whenStable();
    return fixture;
  }

  it('prévient que le site est en construction', async () => {
    const fixture = await render();
    expect(fixture.nativeElement.textContent).toContain('Site en construction');
  });

  it('ne peut pas être fermé', async () => {
    localStorage.setItem('construction-notice-dismissed', '1');
    const fixture = await render();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Site en construction');
  });
});
