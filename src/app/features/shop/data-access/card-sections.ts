import {
  PublicCard,
  PublicIngredient,
  PublicMenuSlot,
  PublicOptionGroup,
} from '../../../core/api/generated';
import { allergenIndex, ProductAllergens } from '../../../shared/allergens';

/** Article de la carte (produit ou menu) tel qu'affiché dans une rubrique. */
export interface Dish {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  priceCents: number;
  isAvailable: boolean;
  isMenu: boolean;
  /** Des choix à faire avant l'ajout (groupes d'options, ou composition d'un menu). */
  hasOptions: boolean;
  /** Ingrédients d'un produit (vide pour un menu). */
  ingredients: PublicIngredient[];
  /** Rubriques d'un menu et leurs produits au choix (absent pour un produit). */
  slots?: PublicMenuSlot[];
  /** Groupes d'options d'un produit, ou suppléments du menu entier. */
  optionGroups?: PublicOptionGroup[];
  /** Guide allergènes d'un produit (absent pour un menu). */
  allergens?: ProductAllergens;
  /** Allergènes des produits au choix d'un menu, par identifiant de produit (absent pour un produit). */
  optionAllergens?: ReadonlyMap<string, ProductAllergens>;
  link: string[];
}

/** Rubrique de la carte : les menus, puis chaque catégorie. */
export interface CardSection {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  isMenus: boolean;
  dishes: Dish[];
}

/** Rubriques de la carte publique : les menus d'abord (s'il y en a), puis les catégories. */
export function cardSections(card: PublicCard | null | undefined): CardSection[] {
  if (!card) {
    return [];
  }
  const menus: CardSection[] =
    card.menus.length > 0
      ? [
          {
            id: 'menus',
            name: 'Menus',
            imageUrl: card.menus.find((menu) => menu.imageUrl)?.imageUrl,
            isMenus: true,
            dishes: card.menus.map((menu) => ({
              id: menu.id,
              name: menu.name,
              description: menu.description,
              imageUrl: menu.imageUrl,
              priceCents: menu.priceCents,
              isAvailable: menu.isAvailable,
              isMenu: true,
              hasOptions: true,
              ingredients: [],
              slots: menu.slots,
              optionGroups: menu.optionGroups,
              link: ['/commander/menu', menu.id],
            })),
          },
        ]
      : [];
  const allergens = allergenIndex(card);
  for (const dish of menus[0]?.dishes ?? []) {
    dish.optionAllergens = allergens;
  }
  return [
    ...menus,
    ...card.categories.map((category) => ({
      id: category.id,
      name: category.name,
      description: category.description,
      imageUrl: category.imageUrl,
      isMenus: false,
      dishes: category.products.map((product) => ({
        id: product.id,
        name: product.name,
        description: product.description,
        imageUrl: product.imageUrl,
        priceCents: product.priceCents,
        isAvailable: product.isAvailable,
        isMenu: false,
        hasOptions: product.optionGroups.length > 0,
        ingredients: product.ingredients,
        optionGroups: product.optionGroups,
        allergens: allergens.get(product.id),
        link: ['/commander/produit', product.id],
      })),
    })),
  ];
}
