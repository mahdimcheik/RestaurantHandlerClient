import { TestBed } from '@angular/core/testing';
import { ProductAllergens } from '../../allergens';
import { AllergenList } from './allergen-list';

describe('AllergenList', () => {
  function render(info: ProductAllergens | undefined): string {
    const fixture = TestBed.createComponent(AllergenList);
    fixture.componentRef.setInput('info', info);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  it('liste les allergènes dans l’ordre réglementaire', () => {
    expect(render({ allergens: ['Milk', 'Gluten'], known: true })).toBe(
      'Allergènes : Céréales contenant du gluten, Lait',
    );
  });

  it('distingue « aucun allergène » d’un guide non renseigné', () => {
    expect(render({ allergens: [], known: true })).toBe(
      'Allergènes : Aucun allergène réglementaire',
    );
    expect(render({ allergens: [], known: false })).toBe('Allergènes : À demander au restaurant');
    expect(render(undefined)).toBe('Allergènes : À demander au restaurant');
  });
});
