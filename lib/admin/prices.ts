import type { Catalog, Price, Product } from "@/lib/types";

/** Libellés de prix fermés. Aucune saisie libre n'est acceptée. */
export const PRICE_LABELS = ["Sur demande", "À convenir"] as const;

export type PriceLabel = (typeof PRICE_LABELS)[number];

export const AVAILABILITY_VALUES = ["En stock", "Sur commande", "Masqué"] as const;

export type AvailabilityValue = (typeof AVAILABILITY_VALUES)[number];

export function normalizeAvailability(value: string | null | undefined): AvailabilityValue | null {
  if (value == null || !value.trim()) return null;
  if ((AVAILABILITY_VALUES as readonly string[]).includes(value)) return value as AvailabilityValue;
  throw new PricePatchError("Disponibilité inconnue.");
}

function currentAvailability(value: string | null | undefined): AvailabilityValue | null {
  if (value == null || !value.trim()) return null;
  return (AVAILABILITY_VALUES as readonly string[]).includes(value) ? (value as AvailabilityValue) : null;
}

export const MAX_PRICE_EUR = 100_000;
export const MAX_LABEL_LENGTH = 160;
export const MAX_NOTE_LENGTH = 1000;
export const MAX_NOTES = 30;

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
  /** Dénomination affichée au client, sur le site et sur le devis PDF. */
  label: string;
  /** Dimension ou référence. Absente si elle ne change pas. */
  reference?: string;
  /** Pièces par palette. Présent seulement si l'article en a déjà. */
  piecesPerPalette?: number;
  /** Pièces par sachet. Présent seulement si l'article en a déjà. */
  quantitePack?: number;
  /** Pièces par carton. Présent seulement si l'article en a déjà. */
  quantiteCarton?: number;
  prixUnitaireHTVA: number | PriceLabel;
  /** Présent seulement pour les articles qui ont déjà un prix camion. */
  prixCamionCompletHTVA?: number;
  /** Présent seulement quand la disponibilité change. null retire l'indication. */
  disponibilite?: AvailabilityValue | null;
}

/** Réduit les espaces et refuse un intitulé vide ou trop long. */
export function normalizeProductLabel(value: string): string {
  const label = value.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  if (!label) {
    throw new PricePatchError("L'intitulé est requis.");
  }
  if (label.length > MAX_LABEL_LENGTH) {
    throw new PricePatchError("L'intitulé est trop long.");
  }
  return label;
}

/**
 * Quand l'intitulé suit « article — référence », le nom de groupe du catalogue
 * suit le nouveau préfixe. Sinon seul l'intitulé de la ligne change.
 */
function applyLabel(product: Product, rawLabel: string): void {
  const label = normalizeProductLabel(rawLabel);
  const article = product.article?.trim() ?? "";
  const reference = product.reference?.trim() ?? "";
  const separator = reference ? ` — ${reference}` : "";
  const composed = separator ? `${article}${separator}` : article;
  const current = product.label?.trim() ?? "";

  if (separator && current === composed && label.endsWith(separator)) {
    const nextArticle = label.slice(0, -separator.length).trim();
    if (nextArticle) product.article = nextArticle;
  } else if (current === article) {
    product.article = label;
  }

  product.label = label;
}

export interface DescriptionChange {
  categoryId: string;
  /** Une entrée par puce affichée dans « Informations sur cette gamme ». */
  notes: string[];
}

/** Découpe la saisie en puces : une ligne non vide = une information. */
export function parseDescription(text: string): { notes: string[] | null; error: string | null } {
  const notes = text
    .split(/\n/)
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean);
  if (notes.length > MAX_NOTES) {
    return { notes: null, error: `${MAX_NOTES} lignes maximum.` };
  }
  if (notes.some((note) => note.length > MAX_NOTE_LENGTH)) {
    return { notes: null, error: "Une ligne de la description est trop longue." };
  }
  return { notes, error: null };
}

export function evaluateDescription(
  current: string[],
  text: string,
): { dirty: boolean; error: string | null; notes: string[] | null } {
  const parsed = parseDescription(text);
  if (parsed.error || parsed.notes == null) {
    return { dirty: true, error: parsed.error, notes: null };
  }
  const dirty =
    parsed.notes.length !== current.length ||
    parsed.notes.some((note, index) => note !== current[index]);
  return { dirty, error: null, notes: dirty ? parsed.notes : null };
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
 * Applique des changements de prix et de description sur une copie du catalogue.
 * N'ajoute ni ne retire aucun article. Lève PricePatchError sinon.
 */
export function applyPricePatch(
  catalog: Catalog,
  changes: PriceChange[],
  descriptions: DescriptionChange[] = [],
): Catalog {
  if (changes.length === 0 && descriptions.length === 0) {
    throw new PricePatchError("Aucune modification.");
  }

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

    if (change.reference != null) applyReference(product, change.reference);
    applyStoredCount(
      product,
      "nombre_par_palette",
      change.piecesPerPalette,
      "Cet article n'est pas vendu à la palette.",
    );
    applyStoredCount(
      product,
      "quantite_pack",
      change.quantitePack,
      "Cet article n'est pas vendu au sachet.",
    );
    applyStoredCount(
      product,
      "quantite_carton",
      change.quantiteCarton,
      "Cet article n'est pas vendu au carton.",
    );
    applyLabel(product, change.label);
    product.prixUnitaireHTVA = normalizeUnitPrice(change.prixUnitaireHTVA);
    if (hasTruck && change.prixCamionCompletHTVA != null) {
      product.prixCamionCompletHTVA = normalizeUnitPrice(change.prixCamionCompletHTVA) as number;
    }
    if (change.disponibilite !== undefined) {
      product.disponibilite = normalizeAvailability(change.disponibilite);
    }
  }

  const seenCategories = new Set<string>();
  for (const update of descriptions) {
    if (seenCategories.has(update.categoryId)) {
      throw new PricePatchError("La même gamme est modifiée deux fois.");
    }
    seenCategories.add(update.categoryId);
    const category = next.categories.find((item) => item.id === update.categoryId);
    if (!category) {
      throw new PricePatchError("Gamme inconnue.");
    }
    const parsed = parseDescription(update.notes.join("\n"));
    if (parsed.error || parsed.notes == null) {
      throw new PricePatchError(parsed.error ?? "Description invalide.");
    }
    category.notes = parsed.notes;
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
  label: string;
  /** Dimension affichée sur le devis. Absente : on conserve la référence d'origine. */
  dimension?: string;
  /** Pièces par palette ou par sachet. Absente : on conserve la quantité d'origine. */
  quantity?: string;
  /** Pièces par carton, pour les articles qui en ont un. */
  carton?: string;
  mode: "amount" | PriceLabel;
  amount: string;
  truck: string;
  /** "" quand aucune disponibilité n'est affichée. */
  availability?: string;
}

export function normalizeProductReference(value: string): string {
  const reference = value.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  if (reference.length > MAX_LABEL_LENGTH) {
    throw new PricePatchError("La dimension est trop longue.");
  }
  return reference;
}

function isPieceCount(value: string | null | undefined): boolean {
  return value != null && /^\d+$/.test(value.trim());
}

function parsePieceCount(raw: string): number {
  const value = Number(raw.trim());
  if (!/^\d+$/.test(raw.trim()) || value < 1 || value > 500) {
    throw new PricePatchError("Indiquez un nombre de pièces entre 1 et 500.");
  }
  return value;
}

function applyReference(product: Product, raw: string): void {
  const next = normalizeProductReference(raw);
  const previous = product.reference?.trim() ?? "";
  if (previous && next && previous !== next && product.label.includes(previous)) {
    product.label = product.label.replace(previous, next);
  }
  product.reference = next;
}

function applyStoredCount(
  product: Product,
  key: "nombre_par_palette" | "quantite_pack" | "quantite_carton",
  count: number | undefined,
  refused: string,
): void {
  if (count == null) return;
  if (!product.details || product.details[key] == null) {
    throw new PricePatchError(refused);
  }
  product.details[key] = String(count);
  if (key === "nombre_par_palette" && product.details.nombre_par_palette_camion != null) {
    product.details.nombre_par_palette_camion = String(count);
  }
}

export interface DraftEvaluation {
  change: PriceChange | null;
  dirty: boolean;
  error: string | null;
  labelError: string | null;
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
    label: string;
    reference?: string;
    piecesPerPalette?: string | null;
    quantitePack?: string | null;
    quantiteCarton?: string | null;
    prixUnitaireHTVA: Price;
    truckEnabled: boolean;
    prixCamionCompletHTVA: number | null;
    disponibilite?: string | null;
  },
  draft: PriceDraft,
): DraftEvaluation {
  let nextLabel: string | null = null;
  let labelError: string | null = null;
  try {
    nextLabel = normalizeProductLabel(draft.label);
  } catch (error) {
    labelError = error instanceof PricePatchError ? error.message : "Intitulé invalide.";
  }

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
    if (draft.mode === "amount") {
      const parsed = parseBelgianAmount(draft.truck);
      if (parsed == null) truckError = "Prix camion invalide.";
      else nextTruck = parsed;
    } else if (row.prixCamionCompletHTVA != null) {
      nextTruck = row.prixCamionCompletHTVA;
    }
  }

  let nextReference: string | undefined;
  let referenceError: string | null = null;
  if (draft.dimension != null) {
    try {
      nextReference = normalizeProductReference(draft.dimension);
    } catch (error) {
      referenceError = error instanceof PricePatchError ? error.message : "Dimension invalide.";
    }
  }

  let nextPieces: number | undefined;
  let nextPack: number | undefined;
  let nextCarton: number | undefined;
  let quantityError: string | null = null;
  try {
    if (draft.quantity != null && isPieceCount(row.piecesPerPalette)) nextPieces = parsePieceCount(draft.quantity);
    else if (draft.quantity != null && isPieceCount(row.quantitePack)) nextPack = parsePieceCount(draft.quantity);
    if (draft.carton != null && row.quantiteCarton != null) nextCarton = parsePieceCount(draft.carton);
  } catch (error) {
    quantityError = error instanceof PricePatchError ? error.message : "Nombre de pièces invalide.";
  }

  const labelDirty = nextLabel != null && nextLabel !== row.label.trim();
  const referenceDirty = nextReference != null && nextReference !== (row.reference ?? "").trim();
  const piecesDirty = nextPieces != null && String(nextPieces) !== row.piecesPerPalette;
  const packDirty = nextPack != null && String(nextPack) !== row.quantitePack;
  const cartonDirty = nextCarton != null && String(nextCarton) !== row.quantiteCarton;
  const unitDirty = nextUnit != null && !samePrice(row.prixUnitaireHTVA, nextUnit);
  const truckDirty =
    row.truckEnabled && nextTruck != null && !samePrice(row.prixCamionCompletHTVA, nextTruck);
  let nextAvailability: AvailabilityValue | null | undefined;
  let availabilityError: string | null = null;
  const availabilityText = draft.availability ?? "";
  try {
    nextAvailability = normalizeAvailability(availabilityText);
  } catch (error) {
    availabilityError = error instanceof PricePatchError ? error.message : "Disponibilité inconnue.";
  }
  const availabilityDirty =
    availabilityError == null && nextAvailability !== currentAvailability(row.disponibilite);
  const error = labelError ?? unitError ?? truckError ?? referenceError ?? quantityError ?? availabilityError;
  const dirty =
    error != null ||
    labelDirty ||
    referenceDirty ||
    piecesDirty ||
    packDirty ||
    cartonDirty ||
    unitDirty ||
    truckDirty ||
    availabilityDirty ||
    availabilityError != null;

  if (error || nextLabel == null || nextUnit == null || !dirty) {
    return { change: null, dirty, error, labelError, unitError, truckError };
  }

  return {
    change: {
      productId: row.id,
      label: nextLabel,
      prixUnitaireHTVA: nextUnit,
      ...(referenceDirty && nextReference != null ? { reference: nextReference } : {}),
      ...(piecesDirty && nextPieces != null ? { piecesPerPalette: nextPieces } : {}),
      ...(packDirty && nextPack != null ? { quantitePack: nextPack } : {}),
      ...(cartonDirty && nextCarton != null ? { quantiteCarton: nextCarton } : {}),
      ...(row.truckEnabled && nextTruck != null ? { prixCamionCompletHTVA: nextTruck } : {}),
      ...(availabilityDirty ? { disponibilite: nextAvailability ?? null } : {}),
    },
    dirty: true,
    error: null,
    labelError: null,
    unitError: null,
    truckError: null,
  };
}
