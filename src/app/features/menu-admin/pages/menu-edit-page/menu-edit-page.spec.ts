import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  CategoryDetails,
  MenuDetails,
  OptionGroupDetails,
  ProductDetails,
} from '../../../../core/api/generated';
import {
  clickButton,
  control,
  envelope,
  fill,
  polyfillDialog,
  submitForm,
  text,
} from '../../../../shared/testing';
import { MenuEditPage } from './menu-edit-page';

const category: CategoryDetails = {
  id: 'cat1',
  name: 'Plats',
  position: 0,
  isActive: true,
  isArchived: false,
  activeProductCount: 2,
};

const product = (id: string, name: string, isActive = true): ProductDetails => ({
  id,
  categoryId: 'cat1',
  name,
  kind: 'Dish',
  priceCents: 900,
  vatRate: 10,
  position: 0,
  isActive,
  isArchived: false,
  isAvailable: true,
  allergens: [],
  composition: { ingredients: [] },
  optionGroups: [],
});

const products = [product('p1', 'Burger'), product('p2', 'Salade'), product('p3', 'Ancien', false)];

const formula: MenuDetails = {
  id: 'm1',
  name: 'Formule midi',
  priceCents: 1350,
  vatRate: 10,
  position: 0,
  isActive: true,
  isArchived: false,
  optionGroups: [],
  slots: [
    {
      id: 's1',
      label: 'Plat',
      position: 0,
      minChoices: 1,
      maxChoices: 1,
      options: [{ productId: 'p1', productName: 'Burger', extraPriceCents: 0 }],
    },
  ],
};

const supplements: OptionGroupDetails = {
  id: 'g9',
  label: 'Suppléments',
  position: 0,
  minChoices: 0,
  maxChoices: 2,
  maxPerChoice: 1,
  isArchived: false,
  productCount: 0,
  menuCount: 1,
  choices: [
    { id: 'c1', name: 'Frites', extraPriceCents: 150, position: 0, isAvailable: true },
    { id: 'c2', name: 'Cookie', extraPriceCents: 200, position: 1, isAvailable: true },
  ],
};

function setup(id?: string) {
  polyfillDialog();
  TestBed.configureTestingModule({
    imports: [MenuEditPage],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(MenuEditPage);
  const http = TestBed.inject(HttpTestingController);
  if (id) {
    fixture.componentRef.setInput('id', id);
  }
  fixture.detectChanges();
  http.expectOne('/manage/products').flush(envelope(products));
  http.expectOne('/manage/categories').flush(envelope([category]));
  return { fixture, http };
}

describe('MenuEditPage — création', () => {
  let fixture: ComponentFixture<MenuEditPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    ({ fixture, http } = setup());
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('envoie le prix en centimes et le taux de TVA choisi', async () => {
    fill(fixture, 'Nom', ' Formule midi ');
    fill(fixture, 'Prix TTC du menu (€)', '13,50');
    fill(fixture, 'Taux de TVA', '20');
    submitForm(fixture);
    await Promise.resolve();

    const request = http.expectOne('/manage/menus');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Formule midi',
      description: null,
      priceCents: 1350,
      vatRate: 20,
      isActive: true,
    });
    request.flush(envelope(formula));
    await Promise.resolve();
    TestBed.tick();
    http.match('/manage/menus').forEach((reload) => reload.flush(envelope([formula])));
    await fixture.whenStable();
  });

  it('propose les emplacements seulement après la création', () => {
    expect(text(fixture)).toContain('Les emplacements se composent une fois le menu créé.');
  });
});

describe('MenuEditPage — emplacements', () => {
  let fixture: ComponentFixture<MenuEditPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    ({ fixture, http } = setup('m1'));
    http.expectOne('/manage/menus/m1').flush(envelope(formula));
    await Promise.resolve();
    TestBed.tick();
    http.expectOne('/manage/option-groups').flush(envelope([supplements]));
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  /** Laisse l'action partir, puis répond au rechargement du cache des menus. */
  async function respond(url: string, menu: MenuDetails) {
    await Promise.resolve();
    const request = http.expectOne(url);
    request.flush(envelope(menu));
    await Promise.resolve();
    TestBed.tick();
    http.match('/manage/menus').forEach((reload) => reload.flush(envelope([menu])));
    await fixture.whenStable();
    return request;
  }

  it('ajoute un emplacement par le dialogue, avec ses bornes', async () => {
    clickButton(fixture, 'Ajouter un emplacement');
    fill(fixture, 'Libellé', 'Boisson', 1);
    fill(fixture, 'Minimum de choix', '0', 1);
    clickButton(fixture, "Ajouter l'emplacement");
    const added: MenuDetails = {
      ...formula,
      slots: [
        ...formula.slots,
        { id: 's2', label: 'Boisson', position: 1, minChoices: 0, maxChoices: 1, options: [] },
      ],
    };
    const request = await respond('/manage/menus/m1/slots', added);

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ label: 'Boisson', minChoices: 0, maxChoices: 1 });
    expect(text(fixture)).toContain('Emplacement « Boisson » ajouté.');
    expect(text(fixture)).toContain('Aucun produit dans cet emplacement.');
  });

  it('refuse un maximum inférieur au minimum sans rien envoyer', async () => {
    fill(fixture, 'Minimum de choix', '3');
    fill(fixture, 'Maximum de choix', '2');
    clickButton(fixture, 'Enregistrer');
    await fixture.whenStable();

    http.expectNone('/manage/menus/m1');
    http.expectNone('/manage/menus/m1/slots/s1');
    expect(text(fixture)).toContain('Le maximum doit être au moins égal au minimum.');
  });

  it('enregistre avec la fiche les produits ajoutés et leur surcoût en centimes', async () => {
    clickButton(fixture, 'Ajouter un produit');
    fill(fixture, 'Produit', 'p2');
    fill(fixture, 'Surcoût (€)', '1,50', 1);
    await fixture.whenStable();
    clickButton(fixture, 'Ajouter');
    await fixture.whenStable();
    expect(text(fixture)).toContain('Salade');

    clickButton(fixture, 'Enregistrer');
    await fixture.whenStable();
    await respond('/manage/menus/m1', formula);
    const request = await respond('/manage/menus/m1/slots/s1/options', formula);

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      options: [
        { productId: 'p1', extraPriceCents: 0 },
        { productId: 'p2', extraPriceCents: 150 },
      ],
    });
    http.expectNone('/manage/menus/m1/slots/s1');
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    expect(text(fixture)).toContain('Modifications enregistrées.');
  });

  it('place « Enregistrer » dans l’en-tête, à côté d’« Archiver »', () => {
    const toolbar = fixture.nativeElement.querySelector('.page-head .toolbar') as HTMLElement;
    const labels = [
      ...toolbar.querySelectorAll(':scope > button, :scope > app-archive-button > button'),
    ].map((button) => button.textContent?.trim());
    expect(labels).toEqual(['Archiver', 'Enregistrer']);
  });

  it('ne propose que les produits actifs absents de l’emplacement', () => {
    const offered = [...fixture.nativeElement.querySelectorAll('optgroup option')].map(
      (option: Element) => option.getAttribute('value'),
    );
    expect(offered).toEqual(['p2']);
  });
});

describe('MenuEditPage — suppléments', () => {
  let fixture: ComponentFixture<MenuEditPage>;
  let http: HttpTestingController;
  const linked: MenuDetails = { ...formula, optionGroups: [supplements] };

  beforeEach(async () => {
    ({ fixture, http } = setup('m1'));
    http.expectOne('/manage/menus/m1').flush(envelope(linked));
    await Promise.resolve();
    TestBed.tick();
    http.expectOne('/manage/option-groups').flush(envelope([supplements]));
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  /** Répond à l'action, puis aux rechargements des caches (lectures GET). */
  async function respond(url: string, menu: MenuDetails) {
    await Promise.resolve();
    const request = http.expectOne(url);
    request.flush(envelope(menu));
    await Promise.resolve();
    TestBed.tick();
    http.match('/manage/menus').forEach((reload) => reload.flush(envelope([menu])));
    http.match('/manage/option-groups').forEach((reload) => reload.flush(envelope([supplements])));
    await fixture.whenStable();
    return request;
  }

  it('affiche les groupes du menu entier', () => {
    expect(text(fixture)).toContain('Suppléments et options');
    expect(text(fixture)).toContain('Groupe : 0 à 2 choix · 2 proposés');
  });

  it('enregistre avec la fiche les nombres propres au menu', async () => {
    control(fixture, 'Nombre de choix propre à ce menu').click();
    await fixture.whenStable();
    fill(fixture, 'Maximum de choix', '1', 2);
    clickButton(fixture, 'Enregistrer');
    await fixture.whenStable();
    await respond('/manage/menus/m1', linked);
    const request = await respond('/manage/menus/m1/option-groups', {
      ...linked,
      optionGroups: [{ ...supplements, productRules: { minChoices: 0, maxChoices: 1 } }],
    });

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      optionGroups: [{ optionGroupId: 'g9', rules: { minChoices: 0, maxChoices: 1 } }],
    });
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    expect(text(fixture)).toContain('Modifications enregistrées.');
  });

  it('retire un groupe et n’envoie rien tant que la liste n’a pas changé', async () => {
    clickButton(fixture, 'Enregistrer');
    await fixture.whenStable();
    await respond('/manage/menus/m1', linked);
    http.expectNone('/manage/menus/m1/option-groups');

    clickButton(fixture, 'Retirer « Suppléments »');
    await fixture.whenStable();
    expect(text(fixture)).toContain("Aucun groupe d'options sur ce menu.");
    clickButton(fixture, 'Enregistrer');
    await fixture.whenStable();
    await respond('/manage/menus/m1', linked);
    const request = await respond('/manage/menus/m1/option-groups', formula);
    expect(request.request.body).toEqual({ optionGroups: [] });
  });
});
