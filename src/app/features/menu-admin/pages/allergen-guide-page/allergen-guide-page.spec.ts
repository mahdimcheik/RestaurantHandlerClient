import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CategoryDetails, ProductDetails } from '../../../../core/api/generated';
import { clickButton, envelope, text } from '../../../../shared/testing';
import { AllergenGuidePage } from './allergen-guide-page';

const category: CategoryDetails = {
  id: 'pizzas',
  name: 'Pizzas',
  position: 0,
  isActive: true,
  isArchived: false,
  activeProductCount: 2,
};

const product = (
  id: string,
  name: string,
  extra: Partial<ProductDetails> = {},
): ProductDetails => ({
  id,
  categoryId: 'pizzas',
  name,
  kind: 'Dish',
  priceCents: 900,
  vatRate: 10,
  position: 0,
  isActive: true,
  isArchived: false,
  isAvailable: true,
  allergens: [],
  allergensUpdatedAt: null,
  composition: { ingredients: [] },
  optionGroups: [],
  ...extra,
});

describe('AllergenGuidePage', () => {
  let fixture: ComponentFixture<AllergenGuidePage>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const box = (label: string) =>
    el().querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [AllergenGuidePage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(AllergenGuidePage);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/manage/categories').flush(envelope([category]));
    http.expectOne('/manage/products').flush(
      envelope([
        product('margherita', 'Margherita', {
          allergens: ['Gluten', 'Milk'],
          allergensUpdatedAt: '2026-11-28T10:00:00Z',
        }),
        product('reine', 'Reine', { position: 1 }),
        product('ancienne', 'Ancienne', { isArchived: true }),
      ]),
    );
    await fixture.whenStable();
  });

  it('affiche la grille par catégorie, cases cochées et produits non renseignés', () => {
    expect(el().querySelector('h2')?.textContent).toContain('Pizzas');
    expect(box('Margherita : Céréales contenant du gluten').checked).toBe(true);
    expect(box('Margherita : Lait').checked).toBe(true);
    expect(box('Margherita : Œufs').checked).toBe(false);
    expect(text(fixture)).toContain('Non renseigné');
    expect(text(fixture)).not.toContain('Ancienne');
  });

  it('enregistre seulement les lignes modifiées, dans l’ordre réglementaire', async () => {
    box('Reine : Lait').click();
    fixture.detectChanges();
    box('Reine : Céréales contenant du gluten').click();
    fixture.detectChanges();
    clickButton(fixture, 'Enregistrer 1 produit');

    const request = http.expectOne('/manage/products/allergens');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      products: [{ productId: 'reine', allergens: ['Gluten', 'Milk'] }],
    });
    request.flush(envelope([]));
    TestBed.tick();
    http.match('/manage/products').forEach((reload) => reload.flush(envelope([])));
    await fixture.whenStable();
    expect(text(fixture)).toContain('Guide allergènes enregistré pour 1 produit.');
  });

  it('« Aucun » renseigne un produit sans allergène', () => {
    el().querySelector<HTMLButtonElement>('button[aria-label="Reine : aucun allergène"]')!.click();
    fixture.detectChanges();
    clickButton(fixture, 'Enregistrer 1 produit');
    expect(http.expectOne('/manage/products/allergens').request.body).toEqual({
      products: [{ productId: 'reine', allergens: [] }],
    });
  });

  it('une ligne revenue à son état enregistré sort du brouillon', () => {
    box('Margherita : Œufs').click();
    fixture.detectChanges();
    expect(text(fixture)).toContain('Enregistrer 1 produit');
    box('Margherita : Œufs').click();
    fixture.detectChanges();
    const save = [...el().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Enregistrer',
    );
    expect(save?.disabled).toBe(true);
  });
});
