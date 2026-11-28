import { Allergen, PublicCard } from '../core/api/generated';

/** Allergène réglementaire et ses libellés : complet pour les listes, court pour les en-têtes. */
export interface AllergenInfo {
  id: Allergen;
  label: string;
  short: string;
}

/** Les 14 allergènes à déclarer (règlement UE 1169/2011, annexe II), dans l'ordre de l'annexe. */
export const ALLERGENS: readonly AllergenInfo[] = [
  { id: 'Gluten', label: 'Céréales contenant du gluten', short: 'Gluten' },
  { id: 'Crustaceans', label: 'Crustacés', short: 'Crustacés' },
  { id: 'Eggs', label: 'Œufs', short: 'Œufs' },
  { id: 'Fish', label: 'Poissons', short: 'Poissons' },
  { id: 'Peanuts', label: 'Arachides', short: 'Arachides' },
  { id: 'Soy', label: 'Soja', short: 'Soja' },
  { id: 'Milk', label: 'Lait', short: 'Lait' },
  { id: 'Nuts', label: 'Fruits à coque', short: 'Fruits à coque' },
  { id: 'Celery', label: 'Céleri', short: 'Céleri' },
  { id: 'Mustard', label: 'Moutarde', short: 'Moutarde' },
  { id: 'Sesame', label: 'Graines de sésame', short: 'Sésame' },
  { id: 'Sulphites', label: 'Anhydride sulfureux et sulfites', short: 'Sulfites' },
  { id: 'Lupin', label: 'Lupin', short: 'Lupin' },
  { id: 'Molluscs', label: 'Mollusques', short: 'Mollusques' },
];

const ORDER = new Map(ALLERGENS.map((allergen, index) => [allergen.id, index]));
const LABELS = new Map(ALLERGENS.map((allergen) => [allergen.id, allergen.label]));

/** Allergènes d'un produit ; `known` faux = guide pas encore renseigné pour ce produit. */
export interface ProductAllergens {
  allergens: readonly Allergen[];
  known: boolean;
}

/** Libellés complets, dans l'ordre de l'annexe II. */
export function allergenLabels(allergens: readonly Allergen[]): string[] {
  return [...new Set(allergens)]
    .sort((a, b) => (ORDER.get(a) ?? 0) - (ORDER.get(b) ?? 0))
    .map((allergen) => LABELS.get(allergen) ?? allergen);
}

/** Phrase lisible : « Lait, Œufs », « Aucun allergène réglementaire » ou « À demander au restaurant ». */
export function allergenText(info: ProductAllergens | undefined): string {
  if (!info?.known) {
    return 'À demander au restaurant';
  }
  return info.allergens.length === 0
    ? 'Aucun allergène réglementaire'
    : allergenLabels(info.allergens).join(', ');
}

/** Allergènes de chaque produit de la carte publique, par identifiant (menus : par leurs produits). */
export function allergenIndex(card: PublicCard | null | undefined): Map<string, ProductAllergens> {
  return new Map(
    (card?.categories ?? []).flatMap((category) =>
      category.products.map(
        (product) =>
          [product.id, { allergens: product.allergens, known: product.allergensKnown }] as const,
      ),
    ),
  );
}
