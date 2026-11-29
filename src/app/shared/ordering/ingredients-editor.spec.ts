import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { clickButton } from '../testing';
import { CustomizationState, EMPTY_STATE } from './customization';
import { IngredientsEditor } from './ingredients-editor';
import { CustomizableProduct, ReplacementOption } from './model';

const REINE: CustomizableProduct = {
  id: 'reine',
  name: 'Reine',
  priceCents: 1000,
  isAvailable: true,
  ingredients: [
    { id: 'pate', name: 'Pâte', isRemovable: false, isAvailable: true, priceCents: 100 },
    { id: 'jambon', name: 'Jambon', isRemovable: true, isAvailable: true, priceCents: 300 },
    { id: 'oignon', name: 'Oignon', isRemovable: true, isAvailable: true, priceCents: 50 },
    { id: 'olives', name: 'Olives', isRemovable: true, isAvailable: false, priceCents: 80 },
  ],
  groups: [],
};

const REPLACEMENTS: ReplacementOption[] = [
  { id: 'chevre', name: 'Chèvre', priceCents: 200 },
  { id: 'poivron', name: 'Poivron', priceCents: 100 },
];

@Component({
  imports: [IngredientsEditor],
  template: `
    <app-ingredients-editor
      [product]="product"
      [replacements]="replacements"
      [(state)]="state"
      (submit)="submitted = submitted + 1"
      (back)="backs = backs + 1"
    />
  `,
})
class Host {
  readonly product = REINE;
  readonly replacements = REPLACEMENTS;
  readonly state = signal<CustomizationState>({ ...EMPTY_STATE, choices: { taille: 1 } });
  submitted = 0;
  backs = 0;
}

describe('IngredientsEditor', () => {
  let fixture: ComponentFixture<Host>;
  const root = () => fixture.nativeElement as HTMLElement;
  const columns = () => [...root().querySelectorAll('fieldset')];
  const box = (column: number, name: string) =>
    [...columns()[column].querySelectorAll('label')]
      .find((label) => label.textContent?.includes(name))!
      .querySelector('input')!;
  const toggle = async (column: number, name: string) => {
    box(column, name).click();
    await fixture.whenStable();
  };
  const total = () =>
    root().querySelector('.swap__total')?.textContent?.replace(/\s+/g, ' ').trim();

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('coche la composition, désactive les ingrédients fixes ou en rupture', () => {
    expect(box(0, 'Jambon').checked).toBe(true);
    expect(box(0, 'Pâte').disabled).toBe(true);
    expect(box(0, 'Pâte').checked).toBe(true);
    expect(box(0, 'Olives').disabled).toBe(true);
    expect(box(0, 'Olives').checked).toBe(false);
  });

  it('propose les ingrédients de base disponibles et les remplaçants, décochés', () => {
    const rows = [...columns()[1].querySelectorAll('.swap__item')].map((item) =>
      [...item.querySelectorAll('.swap__name, .swap__meta')].map((part) =>
        part.textContent?.replace(/\s+/g, ' ').trim(),
      ),
    );
    expect(rows).toEqual([
      ['Pâte en plus', 'en plus', '+ 1,00 €'],
      ['Jambon en plus', 'en plus', '+ 3,00 €'],
      ['Oignon en plus', 'en plus', '+ 0,50 €'],
      ['Chèvre', '+ 2,00 €'],
      ['Poivron', '+ 1,00 €'],
    ]);
    expect(box(1, 'Chèvre').checked).toBe(false);
  });

  it('estime le surcoût global, jamais négatif', async () => {
    // La rupture des olives (0,80 €) compte déjà comme retrait.
    expect(total()).toBe('Sans supplément');
    await toggle(1, 'Chèvre');
    expect(total()).toBe('Supplément estimé : + 1,20 €');
    await toggle(0, 'Jambon');
    await toggle(1, 'Poivron');
    expect(total()).toBe('Sans supplément');
  });

  it('écrit l’échange à la validation et garde les options', async () => {
    await toggle(0, 'Oignon');
    await toggle(1, 'Jambon');
    expect(fixture.componentInstance.state().removed).toEqual([]);

    clickButton(fixture, 'Valider');
    await fixture.whenStable();

    expect(fixture.componentInstance.state()).toEqual({
      removed: ['oignon'],
      added: ['jambon'],
      choices: { taille: 1 },
    });
    expect(fixture.componentInstance.submitted).toBe(1);
  });

  it('ne change rien à l’annulation', async () => {
    await toggle(1, 'Chèvre');
    clickButton(fixture, 'Annuler');
    await fixture.whenStable();

    expect(fixture.componentInstance.state().added).toEqual([]);
    expect(fixture.componentInstance.backs).toBe(1);
  });
});
