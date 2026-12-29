import type { Catalog, Price, Product, ProductDetails } from "@/lib/types";
import { catalogProductReference, isMetalBarrierCategoryId, poteauModeleFromReference } from "@/lib/metal-barriers";
import { isQuincaillerieCategoryId } from "@/lib/quincaillerie";
import {
  AVAILABILITY_VALUES,
  isPriceLabel,
  normalizeAvailability,
  normalizeProductLabel,
  parseBelgianAmount,
  PricePatchError,
  type AvailabilityValue,
  type PriceLabel,
} from "@/lib/admin/prices";
function normalizeArticleText(value: string): string {
  return value.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
}

function sameArticleIdentity(left: string, right: string): boolean {
  return normalizeArticleText(left).localeCompare(normalizeArticleText(right), "fr", { sensitivity: "base" }) === 0;
}

export const OUTILLAGE_CATEGORY_ID = "outillage-et-accessoires-clotures";
export const OUTILLAGE_FORMAT = "outillage";

export const OUTILLAGE_PACKAGING_MODES = ["unit", "pack", "descriptive"] as const;
export type OutillagePackagingMode = (typeof OUTILLAGE_PACKAGING_MODES)[number];

export const MAX_PACKAGING_TEXT = 200;
export const MAX_NOTE_TEXT = 500;

export interface OutillagePackaging {
  mode: OutillagePackagingMode;
  conditionnement: string;
  contenu: string;
  piecesParSachet: string;
  piecesParCarton: string;
}

export interface OutillagePackagingInput {
  packagingMode?: OutillagePackagingMode;
  conditionnement?: string | null;
  contenu?: string | null;
  quantitePack?: number;
  quantiteCarton?: number | null;
  note?: string | null;
}

export function isOutillageFormat(format: string | null | undefined): boolean {
  return format === OUTILLAGE_FORMAT;
}

export function isOutillageCategoryId(categoryId: string | null | undefined): boolean {
  return categoryId === OUTILLAGE_CATEGORY_ID;
}

export function usesDedicatedArticleAdmin(
  categoryId: string | null | undefined,
  format?: string | null,
): boolean {
  return (
    isOutillageFormat(format) ||
    isOutillageCategoryId(categoryId) ||
    isQuincaillerieCategoryId(categoryId) ||
    isMetalBarrierCategoryId(categoryId)
  );
}

/** Écran dédié sans conditionnement : quincailleries et barrières métal. */
export function usesSimpleArticleAdmin(
  categoryId: string | null | undefined,
  format?: string | null,
): boolean {
  return usesDedicatedArticleAdmin(categoryId, format) && !isOutillageFormat(format) && !isOutillageCategoryId(categoryId);
}

export function canReorderProducts(
  categoryId: string | null | undefined,
  format?: string | null,
): boolean {
  return usesDedicatedArticleAdmin(categoryId, format);
}

export function isNumericCount(value: string | null | undefined): boolean {
  return value != null && /^\d+$/.test(value.trim());
}

export function isPackCount(value: string | null | undefined): boolean {
  return isNumericCount(value) && Number(value) > 1;
}

export function outillageGalleryKey(reference: string, photoKey?: string | null): string {
  return photoKey?.trim() || reference.trim();
}

export function outillageGalleryId(
  categoryId: string,
  reference: string,
  photoKey?: string | null,
): string {
  return `${categoryId}::${outillageGalleryKey(reference, photoKey)}`;
}

/** Galerie d'un article déjà enregistré : identité photo publiée, pas le brouillon. */
export function existingOutillageGalleryId(
  categoryId: string,
  row: { reference: string; photoKey?: string | null; taille?: string | null },
): string {
  const identity = row.photoKey?.trim() || row.reference.trim() || row.taille?.trim() || "";
  return outillageGalleryId(categoryId, identity, row.photoKey);
}

export function movePendingGalleryOrders(
  orders: Record<string, string[]>,
  categoryId: string,
  previousReference: string,
  nextReference: string,
): Record<string, string[]> {
  const previousGallery = outillageGalleryId(categoryId, previousReference);
  const nextGallery = outillageGalleryId(categoryId, nextReference);
  if (previousGallery === nextGallery) return orders;
  const moved = { ...orders, [nextGallery]: orders[previousGallery] ?? orders[nextGallery] ?? [] };
  delete moved[previousGallery];
  return moved;
}

export function clearedPackagingFields(mode: OutillagePackagingMode): {
  packagingMode: OutillagePackagingMode;
  conditionnement: string;
  contenu: string;
  piecesParSachet: string;
  piecesParCarton: string;
} {
  return {
    packagingMode: mode,
    conditionnement: "",
    contenu: "",
    piecesParSachet: "",
    piecesParCarton: "",
  };
}

export function readOutillagePackaging(details?: ProductDetails | null): OutillagePackaging {
  const pack = details?.quantite_pack?.trim() ?? "";
  const carton = details?.quantite_carton?.trim() ?? "";
  const conditionnement = details?.conditionnement?.trim() ?? "";
  if (isPackCount(pack)) {
    return {
      mode: "pack",
      conditionnement,
      contenu: "",
      piecesParSachet: pack,
      piecesParCarton: isNumericCount(carton) ? carton : "",
    };
  }
  const descriptive = pack && !isNumericCount(pack) ? pack : "";
  if (descriptive) {
    return {
      mode: "descriptive",
      conditionnement,
      contenu: conditionnement || descriptive,
      piecesParSachet: "",
      piecesParCarton: "",
    };
  }
  return {
    mode: "unit",
    conditionnement,
    contenu: "",
    piecesParSachet: "",
    piecesParCarton: "",
  };
}

export function normalizePackagingText(value: string | null | undefined, label: string): string {
  const text = (value ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  if (text.length > MAX_PACKAGING_TEXT) {
    throw new PricePatchError(`${label} est trop long.`);
  }
  return text;
}

export function parsePackCount(raw: string, label: string, minimum: number): number {
  const trimmed = raw.trim();
  const value = Number(trimmed);
  if (!/^\d+$/.test(trimmed) || value < minimum || value > 500) {
    throw new PricePatchError(`${label} doit être un nombre entre ${minimum} et 500.`);
  }
  return value;
}

function ensureDetails(product: Product): ProductDetails {
  product.details = { ...(product.details ?? {}) };
  return product.details;
}

function clearNumericPack(details: ProductDetails): void {
  if (isNumericCount(details.quantite_pack)) delete details.quantite_pack;
  if (isNumericCount(details.quantite_carton) || details.quantite_carton != null) {
    delete details.quantite_carton;
  }
}

function writeConditionnement(details: ProductDetails, value: string): void {
  if (value) details.conditionnement = value;
  else delete details.conditionnement;
}

function writeNote(details: ProductDetails, value: string): void {
  if (value) details.note = value;
  else delete details.note;
}

/** Applique le mode de vente outillage : unité, sachet/carton ou contenu descriptif. */
export function applyOutillagePackaging(product: Product, input: OutillagePackagingInput): void {
  const details = ensureDetails(product);
  const previous = readOutillagePackaging(details);
  const mode = input.packagingMode ?? previous.mode;

  if (input.note !== undefined) {
    writeNote(details, normalizePackagingText(input.note, "La note"));
  }

  if (mode === "pack") {
    const pack =
      input.quantitePack ??
      (isPackCount(details.quantite_pack) ? Number(details.quantite_pack) : null);
    if (pack == null) throw new PricePatchError("Indiquez le nombre de pièces par sachet.");
    if (pack < 2 || pack > 500) {
      throw new PricePatchError("Le sachet doit contenir entre 2 et 500 pièces.");
    }
    details.quantite_pack = String(pack);
    if (input.quantiteCarton === null || input.quantiteCarton === undefined) {
      if (input.quantiteCarton === null) delete details.quantite_carton;
      else if (!isNumericCount(details.quantite_carton)) delete details.quantite_carton;
    } else {
      if (input.quantiteCarton <= pack || input.quantiteCarton > 500) {
        throw new PricePatchError("Le carton doit contenir plus de pièces que le sachet.");
      }
      details.quantite_carton = String(input.quantiteCarton);
    }
    if (input.conditionnement !== undefined) {
      writeConditionnement(details, normalizePackagingText(input.conditionnement, "Le conditionnement"));
    }
    return;
  }

  clearNumericPack(details);

  if (mode === "descriptive") {
    const storedDescriptive =
      details.quantite_pack && !isNumericCount(details.quantite_pack) ? details.quantite_pack.trim() : "";
    const contenu = normalizePackagingText(
      input.contenu ?? input.conditionnement ?? details.conditionnement ?? details.quantite_pack,
      "Le contenu",
    );
    if (!contenu) throw new PricePatchError("Indiquez le contenu du lot.");
    const contenuUnchanged = previous.mode === "descriptive" && contenu === previous.contenu;
    if (contenuUnchanged && storedDescriptive && !details.conditionnement?.trim()) {
      return;
    }
    writeConditionnement(details, contenu);
    if (details.quantite_pack && !isNumericCount(details.quantite_pack)) {
      delete details.quantite_pack;
    }
    return;
  }

  if (details.quantite_pack && !isNumericCount(details.quantite_pack)) {
    delete details.quantite_pack;
  }
  if (input.conditionnement !== undefined) {
    writeConditionnement(details, normalizePackagingText(input.conditionnement, "Le conditionnement"));
  } else if (input.contenu !== undefined) {
    writeConditionnement(details, normalizePackagingText(input.contenu, "Le conditionnement"));
  }
}

export function packagingDetailsFromInput(input: OutillagePackagingInput): ProductDetails {
  const product: Product = {
    id: "tmp",
    label: "tmp",
    article: "tmp",
    reference: "tmp",
    prixUnitaireHTVA: 1,
    disponibilite: null,
    details: {},
  };
  applyOutillagePackaging(product, {
    packagingMode: input.packagingMode ?? "unit",
    conditionnement: input.conditionnement ?? "",
    contenu: input.contenu ?? "",
    quantitePack: input.quantitePack,
    quantiteCarton: input.quantiteCarton ?? null,
    note: input.note ?? "",
  });
  return product.details ?? {};
}

export interface PreparedOutillageArticle {
  article: string;
  reference: string;
  prixUnitaireHTVA: number | PriceLabel;
  disponibilite: AvailabilityValue | null;
  packagingMode: OutillagePackagingMode;
  conditionnement: string;
  contenu: string;
  quantitePack?: number;
  quantiteCarton?: number;
  note: string;
  metres: string;
}

export function prepareOutillageArticleAddition(
  input: {
    article: string;
    reference: string;
    mode: "amount" | PriceLabel;
    amount: string;
    availability: string;
    packagingMode: OutillagePackagingMode;
    conditionnement: string;
    contenu: string;
    piecesParSachet: string;
    piecesParCarton: string;
    note: string;
  },
  taken: { article: string; reference: string }[],
  categoryId?: string,
): PreparedOutillageArticle {
  const article = normalizeArticleText(input.article);
  const reference = normalizeArticleText(input.reference);
  if (!article) throw new PricePatchError("Indiquez la famille ou la dénomination.");
  if (article.length > 120) throw new PricePatchError("La dénomination est trop longue.");
  if (!reference) throw new PricePatchError("Indiquez le modèle ou la référence.");
  if (reference.length > 160) throw new PricePatchError("La référence est trop longue.");
  if (categoryId === "poteaux-galvanises-pour-barrieres" && !poteauModeleFromReference(reference)) {
    throw new PricePatchError("La référence d'un poteau doit commencer par Support ou Récepteur.");
  }
  normalizeProductLabel(`${article} — ${reference}`);
  if (taken.some((item) => sameArticleIdentity(item.article, article) && sameArticleIdentity(item.reference, reference))) {
    throw new PricePatchError("Cet article existe déjà dans la catégorie.");
  }

  let prixUnitaireHTVA: number | PriceLabel;
  if (input.mode === "amount") {
    const amount = parseBelgianAmount(input.amount);
    if (amount == null) throw new PricePatchError("Indiquez un prix HTVA, par exemple 175,00.");
    prixUnitaireHTVA = amount;
  } else if (isPriceLabel(input.mode)) {
    prixUnitaireHTVA = input.mode;
  } else {
    throw new PricePatchError("Libellé de prix non autorisé.");
  }

  const disponibilite = normalizeAvailability(input.availability);
  const note = normalizePackagingText(input.note, "La note");
  const conditionnement = normalizePackagingText(input.conditionnement, "Le conditionnement");
  const contenu = normalizePackagingText(input.contenu, "Le contenu");

  let quantitePack: number | undefined;
  let quantiteCarton: number | undefined;
  if (input.packagingMode === "pack") {
    quantitePack = parsePackCount(input.piecesParSachet, "Le nombre de pièces par sachet", 2);
    if (input.piecesParCarton.trim()) {
      quantiteCarton = parsePackCount(input.piecesParCarton, "Le nombre de pièces par carton", quantitePack + 1);
    }
  } else if (input.packagingMode === "descriptive" && !contenu) {
    throw new PricePatchError("Indiquez le contenu du lot.");
  }

  return {
    article,
    reference,
    prixUnitaireHTVA,
    disponibilite,
    packagingMode: input.packagingMode,
    conditionnement: input.packagingMode === "unit" ? conditionnement : input.packagingMode === "descriptive" ? contenu : conditionnement,
    contenu,
    quantitePack,
    quantiteCarton,
    note,
    metres: "",
  };
}

export function packagingInputFromPrepared(item: {
  packagingMode?: OutillagePackagingMode;
  conditionnement?: string;
  contenu?: string;
  quantitePack?: number;
  quantiteCarton?: number;
  note?: string;
}): OutillagePackagingInput {
  return {
    packagingMode: item.packagingMode ?? "unit",
    conditionnement: item.conditionnement ?? "",
    contenu: item.contenu ?? "",
    quantitePack: item.quantitePack,
    quantiteCarton: item.quantiteCarton ?? null,
    note: item.note ?? "",
  };
}

export function pendingOutillagePublishError(item: {
  article: string;
  reference: string;
  prixUnitaireHTVA: number | PriceLabel;
  packagingMode?: OutillagePackagingMode;
  conditionnement?: string;
  contenu?: string;
  quantitePack?: number;
  quantiteCarton?: number;
  note?: string;
  disponibilite?: string | null;
}): string | null {
  try {
    const article = normalizeArticleText(item.article);
    const reference = normalizeArticleText(item.reference);
    if (!article) throw new PricePatchError("Indiquez la famille ou la dénomination d'un nouvel article.");
    if (article.length > 120) throw new PricePatchError("La dénomination d'un nouvel article est trop longue.");
    if (!reference) throw new PricePatchError("Indiquez le modèle ou la référence d'un nouvel article.");
    if (reference.length > 160) throw new PricePatchError("La référence d'un nouvel article est trop longue.");
    normalizeProductLabel(`${article} — ${reference}`);
    if (typeof item.prixUnitaireHTVA === "number") {
      if (!Number.isFinite(item.prixUnitaireHTVA) || item.prixUnitaireHTVA <= 0) {
        throw new PricePatchError("Indiquez un prix HTVA pour le nouvel article, par exemple 175,00.");
      }
    } else if (!isPriceLabel(item.prixUnitaireHTVA)) {
      throw new PricePatchError("Libellé de prix non autorisé.");
    }
    normalizeAvailability(item.disponibilite);
    normalizePackagingText(item.note, "La note");
    normalizePackagingText(item.conditionnement, "Le conditionnement");
    const contenu = normalizePackagingText(item.contenu, "Le contenu");
    const mode = item.packagingMode ?? "unit";
    if (mode === "pack") {
      const pack = item.quantitePack;
      if (pack == null || !Number.isInteger(pack) || pack < 2 || pack > 500) {
        throw new PricePatchError("Indiquez le nombre de pièces par sachet du nouvel article.");
      }
      if (item.quantiteCarton != null) {
        if (!Number.isInteger(item.quantiteCarton) || item.quantiteCarton <= pack || item.quantiteCarton > 500) {
          throw new PricePatchError("Le carton du nouvel article doit contenir plus de pièces que le sachet.");
        }
      }
    } else if (mode === "descriptive" && !contenu) {
      throw new PricePatchError("Indiquez le contenu du lot du nouvel article.");
    }
    return null;
  } catch (error) {
    return error instanceof PricePatchError ? error.message : "Un nouvel article outillage est incomplet.";
  }
}

export function availabilityOptions(): readonly string[] {
  return AVAILABILITY_VALUES;
}

export interface ProductOrderItem {
  productId?: string;
  article?: string;
  reference?: string;
}

export interface ProductOrderChange {
  categoryId: string;
  items: ProductOrderItem[];
}

export function moveListItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || target < 0 || target >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(index, 1);
  if (moved === undefined) return items;
  next.splice(target, 0, moved);
  return next;
}

export function syncItemOrder(order: string[], keys: string[]): string[] {
  const known = new Set(keys);
  const next = order.filter((key) => known.has(key));
  for (const key of keys) {
    if (!next.includes(key)) next.push(key);
  }
  return next;
}

export function groupOrderByFamily(
  order: string[],
  familyOf: (key: string) => string,
): { family: string; keys: string[] }[] {
  const families: string[] = [];
  const groups = new Map<string, string[]>();
  for (const key of order) {
    const family = familyOf(key).trim() || "Article";
    const existing = [...groups.keys()].find((name) => sameArticleIdentity(name, family));
    const groupKey = existing ?? family;
    if (!groups.has(groupKey)) {
      families.push(groupKey);
      groups.set(groupKey, []);
    }
    groups.get(groupKey)!.push(key);
  }
  return families.map((family) => ({ family, keys: groups.get(family) ?? [] }));
}

export function flattenFamilyOrder(groups: { family: string; keys: string[] }[]): string[] {
  return groups.flatMap((group) => group.keys);
}

export function moveFamilyOrder(
  order: string[],
  familyOf: (key: string) => string,
  family: string,
  direction: -1 | 1,
): string[] {
  const groups = groupOrderByFamily(order, familyOf);
  const index = groups.findIndex((group) => sameArticleIdentity(group.family, family));
  return flattenFamilyOrder(moveListItem(groups, index, direction));
}

export function moveItemInFamily(
  order: string[],
  familyOf: (key: string) => string,
  key: string,
  direction: -1 | 1,
): string[] {
  const groups = groupOrderByFamily(order, familyOf);
  const family = familyOf(key);
  const group = groups.find((item) => sameArticleIdentity(item.family, family));
  if (!group) return order;
  const index = group.keys.indexOf(key);
  group.keys = moveListItem(group.keys, index, direction);
  return flattenFamilyOrder(groups);
}

function findOrderedProduct(products: Product[], item: ProductOrderItem): number {
  if (item.productId) return products.findIndex((product) => product.id === item.productId);
  const article = item.article?.trim() ?? "";
  const reference = item.reference?.trim() ?? "";
  if (!article || !reference) return -1;
  return products.findIndex(
    (product) =>
      sameArticleIdentity(product.article, article) &&
      sameArticleIdentity(catalogProductReference(product), reference),
  );
}

export function applyProductOrders(catalog: Catalog, orders: ProductOrderChange[]): void {
  for (const order of orders) {
    const category = catalog.categories.find((item) => item.id === order.categoryId);
    if (!category) throw new PricePatchError("Cette gamme est introuvable.");
    if (!canReorderProducts(category.id, category.format)) {
      throw new PricePatchError(
        "L'ordre des articles ne peut être modifié que pour l'outillage, le matériel électrique, les abris et boxes, les quincailleries et les barrières métal.",
      );
    }
    const remaining = [...category.products];
    const next: Product[] = [];
    for (const item of order.items) {
      const index = findOrderedProduct(remaining, item);
      if (index < 0) continue;
      next.push(remaining.splice(index, 1)[0]!);
    }
    category.products = [...next, ...remaining];
  }
}
