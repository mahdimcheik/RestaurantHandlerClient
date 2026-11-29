import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CompositionDetails, IngredientDetails } from '../../../../core/api/generated';
import {
  clickButton,
  control,
  envelope,
  fill,
  polyfillDialog,
  submitForm,
  text,
} from '../../../../shared/testing';
import { ProductComposition } from './product-composition';

const ingredient = (id: string, name: string, priceCents = 0): IngredientDetails => ({
  id,
  name,
  priceCents,
  isOfferedAsReplacement: true,
  isAvailable: true,
  isArchived: false,
});

const ingredients = [
  ingredient('i-pate', 'Pâte'),
  ingredient('i-tomate', 'Tomate', 30),
  ingredient('i-mozza', 'Mozzarella', 150),
  { ...ingredient('i-anchois', 'Anchois'), isArchived: true },
];

const margherita: CompositionDetails = {
  ingredients: [
    { ingredientId: 'i-pate', name: 'Pâte', isRemovable: false, isAvailable: true },
    { ingredientId: 'i-tomate', name: 'Tomate', isRemovable: true, isAvailable: true },
  ],
};

describe('ProductComposition', () => {
  let fixture: ComponentFixture<ProductComposition>;
  let http: HttpTestingController;

  beforeEach(async () => {
    polyfillDialog();
    TestBed.configureTestingModule({
      imports: [ProductComposition],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(ProductComposition);
    http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('productId', 'p1');
    fixture.componentRef.setInput('composition', margherita);
    fixture.detectChanges();
    http.expectOne('/manage/ingredients').flush(envelope(ingredients));
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  /** Laisse l'action démarrer, puis répond aux rechargements de cache qui suivent. */
  async function settle(extra: IngredientDetails[] = []): Promise<void> {
    await Promise.resolve();
    TestBed.tick();
    http
      .match('/manage/ingredients')
      .forEach((request) => request.flush(envelope([...ingredients, ...extra])));
    await fixture.whenStable();
  }

  const names = () =>
    [...fixture.nativeElement.querySelectorAll('.stack-list__title')].map((element: Element) =>
      element.textContent?.trim(),
    );

  const choices = () =>
    [...fixture.nativeElement.querySelectorAll('.pick-list input')].map((box: HTMLInputElement) => [
      box.labels?.[0]?.textContent?.replace(/\s+/g, ' ').trim(),
      box.checked,
    ]);

  function check(name: string, checked: boolean): void {
    const box = control(fixture, name);
    box.checked = checked;
    box.dispatchEvent(new Event('change'));
  }

  it('coche les ingrédients de la composition, hors archivés', () => {
    expect(choices()).toEqual([
      ['Mozzarella', false],
      ['Pâte', true],
      ['Tomate', true],
    ]);
    expect(text(fixture)).toContain('2 ingrédients sélectionnés');
  });

  it('montre un ingrédient archivé déjà dans la composition, pour le décocher', async () => {
    fixture.componentRef.setInput('composition', {
      ingredients: [
        { ingredientId: 'i-anchois', name: 'Anchois', isRemovable: true, isAvailable: true },
      ],
    });
    await fixture.whenStable();
    expect(choices()).toContainEqual(['Anchois Archivé', true]);
  });

  it('filtre la liste par nom, sans tenir compte des accents', async () => {
    fill(fixture, 'Rechercher', 'pate');
    await fixture.whenStable();
    expect(choices()).toEqual([['Pâte', true]]);

    fill(fixture, 'Rechercher', 'zzz');
    await fixture.whenStable();
    expect(text(fixture)).toContain('Aucun ingrédient ne correspond.');
  });

  it('décocher retire l’ingrédient de la composition', async () => {
    check('Tomate', false);
    await fixture.whenStable();
    expect(names()).toEqual(['Pâte']);
    expect(text(fixture)).toContain('1 ingrédient sélectionné');
  });

  it('cocher ajoute un ingrédient, retirable par défaut, puis l’envoie', async () => {
    clickButton(fixture, 'Choisir les ingrédients');
    check('Mozzarella', true);
    await fixture.whenStable();
    expect(names()).toEqual(['Pâte', 'Tomate', 'Mozzarella']);
    clickButton(fixture, 'Terminé');
    expect(fixture.nativeElement.querySelector('dialog').open).toBe(false);

    const saved = fixture.componentInstance.save();
    await Promise.resolve();

    const request = http.expectOne('/manage/products/p1/composition');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      ingredients: [
        { ingredientId: 'i-pate', isRemovable: false },
        { ingredientId: 'i-tomate', isRemovable: true },
        { ingredientId: 'i-mozza', isRemovable: true },
      ],
    });
    request.flush(envelope({ id: 'p1', composition: margherita }));
    await settle();

    expect(await saved).toBe(true);
  });

  it('n’envoie rien quand la composition n’a pas changé', async () => {
    expect(await fixture.componentInstance.save()).toBe(true);
    http.expectNone('/manage/products/p1/composition');
  });

  it('retire un ingrédient de la composition', async () => {
    clickButton(fixture, 'Retirer « Tomate » de la composition');
    await fixture.whenStable();

    expect(names()).toEqual(['Pâte']);
  });

  it('crée un ingrédient, le coche et laisse le dialogue ouvert', async () => {
    clickButton(fixture, 'Choisir les ingrédients');
    fill(fixture, 'Ingrédient absent de la liste ? Créez-le', 'Saumon');
    fill(fixture, 'Prix de référence (€)', '3,30');
    submitForm(fixture);
    await Promise.resolve();

    const request = http.expectOne('/manage/ingredients');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Saumon', priceCents: 330 });
    const saumon = ingredient('i-saumon', 'Saumon', 330);
    request.flush(envelope(saumon));
    await settle([saumon]);

    expect(text(fixture)).toContain('« Saumon » créé et ajouté à la composition.');
    expect(names()).toEqual(['Pâte', 'Tomate', 'Saumon']);
    expect(choices()).toContainEqual(['Saumon', true]);
    expect(fixture.nativeElement.querySelector('dialog').open).toBe(true);
  });
});
