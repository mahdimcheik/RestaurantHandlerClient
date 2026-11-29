import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PublicCard, PublicProduct } from '../../../../core/api/generated';
import { fakeRealtime } from '../../../../core/realtime/testing';
import { envelope, text } from '../../../../shared/testing';
import { AllergenPage } from './allergen-page';

const product = (id: string, name: string, extra: Partial<PublicProduct> = {}): PublicProduct => ({
  id,
  name,
  kind: 'Dish',
  priceCents: 900,
  isAvailable: true,
  allergens: [],
  allergensKnown: false,
  ingredients: [],
  optionGroups: [],
  ...extra,
});

const card: PublicCard = {
  categories: [
    {
      id: 'pizzas',
      name: 'Pizzas',
      products: [
        product('margherita', 'Margherita', {
          allergens: ['Gluten', 'Milk'],
          allergensKnown: true,
        }),
        product('reine', 'Reine'),
      ],
    },
  ],
  menus: [
    {
      id: 'midi',
      name: 'Menu midi',
      priceCents: 1200,
      isAvailable: true,
      optionGroups: [],
      slots: [
        {
          id: 'plat',
          label: 'Plat',
          minChoices: 1,
          maxChoices: 1,
          options: [
            { productId: 'margherita', name: 'Margherita', extraPriceCents: 0, isAvailable: true },
          ],
        },
      ],
    },
  ],
  replacements: [],
  opening: { status: 'Open', asapDelayMinutes: 15 },
};

describe('AllergenPage', () => {
  it('tableau par rubrique, produits non renseignés signalés, menus par choix', async () => {
    TestBed.configureTestingModule({
      imports: [AllergenPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        fakeRealtime().provider,
      ],
    });
    const fixture = TestBed.createComponent(AllergenPage);
    TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    http.match('/menu').forEach((request) => request.flush(envelope(card)));
    http.match('/restaurant/info').forEach((request) => request.flush(envelope(null)));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const rows = [...el.querySelectorAll('#rubrique-pizzas tbody tr')];
    expect(rows.length).toBe(2);
    const cells = [...rows[0].querySelectorAll('td')].map((cell) => cell.textContent?.trim());
    expect(cells.length).toBe(14);
    expect(cells[0]).toContain('Contient');
    expect(cells[6]).toContain('Contient');
    expect(cells[2]).toBe('Non');
    expect(rows[1].textContent).toContain('À demander au restaurant');
    expect(el.querySelector('#menus')?.textContent?.replace(/\s+/g, ' ')).toContain(
      'Margherita : Céréales contenant du gluten, Lait',
    );
    expect([...el.querySelectorAll('.legal__toc a')].map((a) => a.textContent?.trim())).toEqual([
      'Pizzas',
      'Menus',
    ]);
    expect(text(fixture)).not.toContain('comptoir');
  });
});
