import type { Catalog, Price, Product } from "@/lib/types";

/** Libellés de prix fermés. Aucune saisie libre n'est acceptée. */
export const PRICE_LABELS = ["Sur demande", "À convenir"] as const;

export type PriceLabel = (typeof PRICE_LABELS)[number];

export const MAX_PRICE_EUR = 100_000;

export class PricePatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PricePatchError";
  }
}

export function isPriceLabel(value: string): value is PriceLabel {
  return (PRICE_LABELS as readonly string[]).includes(value);
}

/** Arrondi bancaire au centime, en passant par les entiers pour éviter le bruit flottant. */
export function roundCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/**
 * Accepte « 5,29 », « 5.29 » et les espaces de milliers.
 * Retourne null si la saisie n'est pas un montant positif exploitable.
 */
export function parseBelgianAmount(raw: string): number | null {
  const trimmed = raw.trim().replace(/\s/g, "").replace("€", "");
  if (!trimmed) return null;
  if (!/^\d+([.,]\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed.replace(",", "."));
  if (!Number.isFinite(value)) return null;
  const rounded = roundCents(value);
  if (rounded <= 0 || rounded > MAX_PRICE_EUR) return null;
  return rounded;
}

export interface PriceChange {
  productId: string;
  prixUnitaireHTVA: number | PriceLabel;
  /** Présent seulement pour les articles qui ont déjà un prix camion. */
  prixCamionCompletHTVA?: number;
}

function normalizeUnitPrice(price: number | PriceLabel): Price {
  if (typeof price === "number") {
    if (!Number.isFinite(price)) {
      throw new PricePatchError("Prix invalide.");
    }
    const rounded = roundCents(price);
    if (rounded <= 0 || rounded > MAX_PRICE_EUR) {
      throw new PricePatchError("Le prix doit être compris entre 0,01 € et 100 000 €.");
    }
    return rounded;
  }
  if (!isPriceLabel(price)) {
    throw new PricePatchError("Libellé de prix non autorisé.");
  }
  return price;
}

function productIds(catalog: Catalog): string[] {
  return catalog.categories.flatMap((category) => category.products.map((product) => product.id));
}

function findProduct(catalog: Catalog, productId: string): Product | undefined {
  for (const category of catalog.categories) {
    const product = category.products.find((item) => item.id === productId);
    if (product) return product;
  }
  return undefined;
}

/**
 * Applique des changements de prix sur une copie du catalogue.
 * N'ajoute, ne retire ni ne renomme aucun article. Lève PricePatchError sinon.
 */
export function applyPricePatch(catalog: Catalog, changes: PriceChange[]): Catalog {
  const next = structuredClone(catalog);
  const before = productIds(next);
  const seen = new Set<string>();

  for (const change of changes) {
    if (seen.has(change.productId)) {
      throw new PricePatchError("Le même article est modifié deux fois.");
    }
    seen.add(change.productId);

    const product = findProduct(next, change.productId);
    if (!product) {
      throw new PricePatchError("Article inconnu.");
    }

    const hasTruck = Object.prototype.hasOwnProperty.call(product, "prixCamionCompletHTVA");
    if (!hasTruck && change.prixCamionCompletHTVA != null) {
      throw new PricePatchError("Prix camion non autorisé pour cet article.");
    }
    if (hasTruck && change.prixCamionCompletHTVA == null) {
      throw new PricePatchError("Le prix camion est requis pour cet article.");
    }

    product.prixUnitaireHTVA = normalizeUnitPrice(change.prixUnitaireHTVA);
    if (hasTruck && change.prixCamionCompletHTVA != null) {
      product.prixCamionCompletHTVA = normalizeUnitPrice(change.prixCamionCompletHTVA) as number;
    }
  }

  const after = productIds(next);
  if (before.length !== after.length || before.some((id, index) => id !== after[index])) {
    throw new PricePatchError("La structure du catalogue a changé.");
  }

  next.generatedAt = new Date().toISOString();
  next.source = "admin";
  return next;
}

export function serializeCatalog(catalog: Catalog): string {
  return `${JSON.stringify(catalog, null, 2)}\n`;
}

export function formatBelgianAmount(amount: number): string {
  return roundCents(amount).toFixed(2).replace(".", ",");
}

export interface PriceDraft {
  mode: "amount" | PriceLabel;
  amount: string;
  truck: string;
}

export interface DraftEvaluation {
  change: PriceChange | null;
  dirty: boolean;
  error: string | null;
  unitError: string | null;
  truckError: string | null;
}

function samePrice(current: Price | null, next: number | PriceLabel): boolean {
  if (typeof next === "number") {
    return typeof current === "number" && roundCents(current) === next;
  }
  return current === next;
}

/** Compare une saisie au prix d'origine et produit le changement à publier. */
export function evaluateDraft(
  row: {
    id: string;
    prixUnitaireHTVA: Price;
    truckEnabled: boolean;
    prixCamionCompletHTVA: number | null;
  },
  draft: PriceDraft,
): DraftEvaluation {
  let nextUnit: number | PriceLabel | null = null;
  let unitError: string | null = null;

  if (draft.mode === "amount") {
    if (!draft.amount.trim()) {
      unitError = "Indiquez un prix.";
    } else {
      nextUnit = parseBelgianAmount(draft.amount);
      if (nextUnit == null) unitError = "Prix invalide.";
    }
  } else {
    nextUnit = draft.mode;
  }

  let nextTruck: number | undefined;
  let truckError: string | null = null;
  if (row.truckEnabled) {
    const parsed = parseBelgianAmount(draft.truck);
    if (parsed == null) truckError = "Prix camion invalide.";
    else nextTruck = parsed;
  }

  const error = unitError ?? truckError;
  const unitDirty = nextUnit != null && !samePrice(row.prixUnitaireHTVA, nextUnit);
  const truckDirty =
    row.truckEnabled && nextTruck != null && !samePrice(row.prixCamionCompletHTVA, nextTruck);
  const dirty = error != null || unitDirty || truckDirty;

  if (error || nextUnit == null || !dirty) {
    return { change: null, dirty, error, unitError, truckError };
  }

  return {
    change: {
      productId: row.id,
      prixUnitaireHTVA: nextUnit,
      ...(row.truckEnabled && nextTruck != null ? { prixCamionCompletHTVA: nextTruck } : {}),
    },
    dirty: true,
    error: null,
    unitError: null,
    truckError: null,
  };
}
