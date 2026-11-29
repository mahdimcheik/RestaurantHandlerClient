import {
  IngredientDetails,
  MenuDetails,
  OptionGroupDetails,
  ProductDetails,
  PublicMenu,
  PublicOptionGroup,
  PublicProduct,
  PublicReplacement,
} from '../../core/api/generated';

/**
 * Modèle neutre d'un produit à personnaliser et d'un menu à composer, construit depuis la carte
 * publique (commande en ligne) ou la carte de gestion. Les bornes sont déjà résolues
 * (règles propres au produit), les éléments archivés écartés et les listes triées.
 */

export interface ChoiceOption {
  id: string;
  name: string;
  extraPriceCents: number;
  isAvailable: boolean;
  imageUrl?: string | null;
}

export interface ChoiceGroup {
  id: string;
  label: string;
  min: number;
  max: number;
  maxPerChoice: number;
  choices: ChoiceOption[];
}

export interface ProductIngredient {
  id: string;
  name: string;
  isRemovable: boolean;
  /** Faux : en rupture (retiré d'office s'il est retirable). */
  isAvailable: boolean;
  /** Prix de référence, connu seulement sur la carte publique (surcoût d'un remplacement). */
  priceCents: number | null;
}

/** Ingrédient proposé en remplacement (ADR-0012). */
export interface ReplacementOption {
  id: string;
  name: string;
  priceCents: number | null;
}

export interface CustomizableProduct {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  priceCents: number;
  isAvailable: boolean;
  ingredients: ProductIngredient[];
  groups: ChoiceGroup[];
}

export interface MenuOption {
  productId: string;
  name: string;
  extraPriceCents: number;
  isAvailable: boolean;
  imageUrl?: string | null;
}

export interface MenuSlot {
  id: string;
  label: string;
  min: number;
  max: number;
  options: MenuOption[];
}

export interface ComposableMenu {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  priceCents: number;
  isAvailable: boolean;
  slots: MenuSlot[];
  /** Suppléments et options du menu entier, choisis après les emplacements. */
  groups: ChoiceGroup[];
}

function manageGroup(group: OptionGroupDetails): ChoiceGroup {
  const rules = group.productRules ?? {
    minChoices: group.minChoices,
    maxChoices: group.maxChoices,
  };
  return {
    id: group.id,
    label: group.label,
    min: rules.minChoices,
    max: rules.maxChoices,
    maxPerChoice: Math.max(1, group.maxPerChoice),
    choices: [...group.choices]
      .sort((a, b) => a.position - b.position)
      .map(({ id, name, extraPriceCents, isAvailable, imageUrl }) => ({
        id,
        name,
        extraPriceCents,
        isAvailable,
        imageUrl,
      })),
  };
}

/** Groupes de la carte de gestion : archivés écartés, ordre d'affichage. */
function manageGroups(groups: readonly OptionGroupDetails[]): ChoiceGroup[] {
  return groups
    .filter((group) => !group.isArchived)
    .sort((a, b) => a.position - b.position)
    .map(manageGroup);
}

/** Groupe de la carte publique : bornes déjà résolues par le serveur. */
function publicGroup(group: PublicOptionGroup): ChoiceGroup {
  return {
    id: group.id,
    label: group.label,
    min: group.minChoices,
    max: group.maxChoices,
    maxPerChoice: Math.max(1, group.maxPerChoice),
    choices: group.choices.map(({ id, name, extraPriceCents, isAvailable, imageUrl }) => ({
      id,
      name,
      extraPriceCents,
      isAvailable,
      imageUrl,
    })),
  };
}

/** Produit de la carte de gestion : règles propres au produit, groupes archivés écartés. */
export function fromManageProduct(product: ProductDetails): CustomizableProduct {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    imageUrl: product.imageUrl,
    priceCents: product.priceCents,
    isAvailable: product.isActive && product.isAvailable,
    ingredients: product.composition.ingredients.map((ingredient) => ({
      id: ingredient.ingredientId,
      name: ingredient.name,
      isRemovable: ingredient.isRemovable,
      isAvailable: ingredient.isAvailable,
      priceCents: null,
    })),
    groups: manageGroups([...product.optionGroups]),
  };
}

/** Remplaçants proposés : ingrédients actifs, disponibles et « proposés en remplacement ». */
export function manageReplacements(ingredients: readonly IngredientDetails[]): ReplacementOption[] {
  return ingredients
    .filter((i) => i.isOfferedAsReplacement && i.isAvailable && !i.isArchived)
    .map((i) => ({ id: i.id, name: i.name, priceCents: null }));
}

/** Menu de la carte de gestion ; une option est commandable si son produit l'est. */
export function fromManageMenu(
  menu: MenuDetails,
  products: ReadonlyMap<string, ProductDetails>,
): ComposableMenu {
  return {
    id: menu.id,
    name: menu.name,
    description: menu.description,
    imageUrl: menu.imageUrl,
    priceCents: menu.priceCents,
    isAvailable: menu.isActive && !menu.isArchived,
    slots: [...menu.slots]
      .sort((a, b) => a.position - b.position)
      .map((slot) => ({
        id: slot.id,
        label: slot.label,
        min: slot.minChoices,
        max: slot.maxChoices,
        options: slot.options.map((option) => {
          const product = products.get(option.productId);
          return {
            productId: option.productId,
            name: option.productName,
            extraPriceCents: option.extraPriceCents,
            isAvailable: !!product && product.isActive && product.isAvailable,
            imageUrl: product?.imageUrl,
          };
        }),
      })),
    groups: manageGroups([...(menu.optionGroups ?? [])]),
  };
}

/** Produit de la carte publique : bornes déjà résolues par le serveur, ordre de la carte. */
export function fromPublicProduct(product: PublicProduct): CustomizableProduct {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    imageUrl: product.imageUrl,
    priceCents: product.priceCents,
    isAvailable: product.isAvailable,
    ingredients: product.ingredients.map((ingredient) => ({
      id: ingredient.ingredientId,
      name: ingredient.name,
      isRemovable: ingredient.isRemovable,
      isAvailable: !ingredient.isForcedRemoved,
      priceCents: ingredient.priceCents,
    })),
    groups: product.optionGroups.map(publicGroup),
  };
}

export function publicReplacements(
  replacements: readonly PublicReplacement[],
): ReplacementOption[] {
  return replacements.map((r) => ({ id: r.ingredientId, name: r.name, priceCents: r.priceCents }));
}

export function fromPublicMenu(menu: PublicMenu): ComposableMenu {
  return {
    id: menu.id,
    name: menu.name,
    description: menu.description,
    imageUrl: menu.imageUrl,
    priceCents: menu.priceCents,
    isAvailable: menu.isAvailable,
    slots: menu.slots.map((slot) => ({
      id: slot.id,
      label: slot.label,
      min: slot.minChoices,
      max: slot.maxChoices,
      options: slot.options.map((option) => ({ ...option })),
    })),
    groups: (menu.optionGroups ?? []).map(publicGroup),
  };
}

/**
 * Le menu vu comme un produit sans composition : ses suppléments se choisissent avec les mêmes
 * outils que les options d'un produit (assistant, groupes manquants, libellés).
 */
export function menuAsProduct(menu: ComposableMenu): CustomizableProduct {
  return {
    id: menu.id,
    name: menu.name,
    description: menu.description,
    imageUrl: menu.imageUrl,
    priceCents: menu.priceCents,
    isAvailable: menu.isAvailable,
    ingredients: [],
    groups: menu.groups,
  };
}

/** Ingrédient à ajouter dans l'échange : un remplaçant proposé ou un ingrédient de base doublé. */
export interface SwapCandidate {
  id: string;
  name: string;
  priceCents: number | null;
  /** Déjà dans la composition : l'ajouter le double. */
  isBase: boolean;
}

/**
 * Ingrédients proposés à l'ajout (R4) : ceux de la composition encore disponibles (pour les
 * doubler), puis les remplaçants proposés qui n'en font pas partie.
 */
export function swapCandidates(
  product: CustomizableProduct,
  replacements: readonly ReplacementOption[],
): SwapCandidate[] {
  const base = product.ingredients
    .filter((ingredient) => ingredient.isAvailable)
    .map(({ id, name, priceCents }) => ({ id, name, priceCents, isBase: true }));
  const inProduct = new Set(product.ingredients.map((ingredient) => ingredient.id));
  const others = replacements
    .filter((replacement) => !inProduct.has(replacement.id))
    .map(({ id, name, priceCents }) => ({ id, name, priceCents, isBase: false }));
  return [...base, ...others];
}

/**
 * Surcoût affiché d'un échange : `max(0, Σ prix ajoutés − Σ prix retirés)` (ADR-0015), ou
 * `null` si un prix n'est pas connu. Simple indication : le serveur recalcule (R2).
 */
export function swapSurcharge(
  removed: readonly { priceCents: number | null }[],
  added: readonly { priceCents: number | null }[],
): number | null {
  const prices = [...removed, ...added].map((item) => item.priceCents);
  if (prices.some((price) => price === null)) {
    return null;
  }
  const sum = (items: readonly { priceCents: number | null }[]) =>
    items.reduce((total, item) => total + (item.priceCents ?? 0), 0);
  return Math.max(0, sum(added) - sum(removed));
}

/** Nom d'un ingrédient retiré ou ajouté (libellés du ticket et du résumé), `''` si inconnu. */
export function ingredientNamer(
  product: CustomizableProduct,
  replacements: readonly ReplacementOption[],
): (id: string) => string {
  const names = new Map<string, string>();
  replacements.forEach((r) => names.set(r.id, r.name));
  product.ingredients.forEach((i) => names.set(i.id, i.name));
  return (id) => names.get(id) ?? '';
}
