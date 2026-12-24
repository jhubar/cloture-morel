import type { AdminRow } from "@/lib/admin/rows";
import {
  applyPricePatch,
  PricePatchError,
  rememberPhotoKey,
  type DescriptionChange,
  type PriceChange,
  type PriceDraft,
} from "@/lib/admin/prices";
import { applyArticleAdditions, applyArticleRemovals, type ArticleAddition, type ArticleRemoval } from "@/lib/admin/article-additions";
import { applyProductOrders, type ProductOrderChange } from "@/lib/admin/outillage";
import { parsePiquetReference } from "@/lib/product-variants";
import { readEquestreFile, type EquestreFile } from "@/lib/equestre-config";
import type { Catalog, Product } from "@/lib/types";

export interface DimensionCombination {
  productId: string;
  longueur: string;
  diametre: string;
  /** Article existant à copier quand productId n'est pas encore dans le catalogue. */
  templateProductId?: string;
  /** Pièces par palette. Absent : on conserve le nombre déjà enregistré. */
  pieces?: number;
}

export interface DimensionChange {
  categoryId: string;
  article: string;
  combinations: DimensionCombination[];
}

export interface DiameterDraft {
  key: string;
  productId: string;
  input: string;
  committed: string;
  isNew: boolean;
  templateProductId: string | null;
  pieces: string;
  error: string | null;
}

export interface LengthDraft {
  key: string;
  input: string;
  committed: string;
  error: string | null;
  diameters: DiameterDraft[];
}

export interface ArticleDimensionDraft {
  categoryId: string;
  article: string;
  lengths: LengthDraft[];
}

export interface DimensionEdit {
  categoryId: string;
  article: string;
  summary: string;
}

const LONGUEUR_MIN = 50;
const LONGUEUR_MAX = 1200;

export function normalizeLongueur(raw: string): string {
  const match = raw.trim().toLowerCase().replace(/\s+/g, "").match(/^(\d+)(cm)?$/);
  if (!match) {
    throw new PricePatchError("Indiquez une longueur en centimètres, par exemple 450.");
  }
  const value = Number(match[1]);
  if (value < LONGUEUR_MIN || value > LONGUEUR_MAX) {
    throw new PricePatchError(`La longueur doit être comprise entre ${LONGUEUR_MIN} et ${LONGUEUR_MAX} cm.`);
  }
  return `${value} cm`;
}

export function normalizeDiametre(raw: string): string {
  const match = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .match(/^(\d+)\/(\d+)(cm)?$/);
  if (!match) {
    throw new PricePatchError("Indiquez un diamètre, par exemple 10/12.");
  }
  const small = Number(match[1]);
  const large = Number(match[2]);
  if (small <= 0 || large <= small || large > 80) {
    throw new PricePatchError("Ce diamètre n'est pas valide.");
  }
  return `${small}/${large} cm`;
}

export function dimensionReference(longueur: string, diametre: string): string {
  return `${longueur} diamètre ${diametre}`;
}

function composedLabel(article: string, reference: string): string {
  return `${article} — ${reference}`;
}

/** Garde la dénomination et remplace l'ancienne dimension, dans l'intitulé comme sur le devis. */
function labelWithReference(
  label: string,
  article: string,
  previousReference: string,
  reference: string,
): string {
  const current = label.trim();
  const previous = composedLabel(article, previousReference);
  if (current === previous || current === article) return composedLabel(article, reference);
  if (previousReference && current.includes(previousReference)) {
    return current.replace(previousReference, reference);
  }
  return current;
}

/**
 * Déplace une seule dimension, sans entraîner les autres diamètres de la même longueur.
 */
export function relocateProductDimension(
  articles: ArticleDimensionDraft[],
  productId: string,
  longueur: string,
  diametre: string,
): ArticleDimensionDraft[] {
  const nextLongueur = normalizeLongueur(longueur);
  const nextDiametre = normalizeDiametre(diametre);
  return articles.map((article) => {
    const owns = article.lengths.some((length) =>
      length.diameters.some((diameter) => diameter.productId === productId),
    );
    if (!owns) return article;

    let moved: DiameterDraft | null = null;
    const stripped = article.lengths
      .map((length) => ({
        ...length,
        diameters: length.diameters.filter((diameter) => {
          if (diameter.productId !== productId) return true;
          moved = {
            ...diameter,
            input: nextDiametre,
            committed: nextDiametre,
            error: null,
          };
          return false;
        }),
      }))
      .filter((length) => length.diameters.length > 0);

    if (!moved) return article;
    const clash = stripped.some(
      (length) =>
        length.committed === nextLongueur &&
        length.diameters.some((diameter) => diameter.committed === nextDiametre),
    );
    if (clash) {
      throw new PricePatchError("Ce diamètre existe déjà pour cette longueur.");
    }

    const host = stripped.find((length) => length.committed === nextLongueur);
    if (host) {
      host.diameters.push(moved);
    } else {
      stripped.push({
        key: `l-${productId}`,
        input: nextLongueur,
        committed: nextLongueur,
        error: null,
        diameters: [moved],
      });
    }
    return sortArticle({ ...article, lengths: stripped });
  });
}

function slugPart(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function createDimensionId(
  categoryId: string,
  longueur: string,
  diametre: string,
  taken: Set<string>,
): string {
  const base = `${categoryId}-${slugPart(longueur)}-diametre-${slugPart(diametre)}`;
  let id = base;
  let suffix = 2;
  while (taken.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  return id;
}

function applyPieces(product: Product, pieces: number | undefined): void {
  if (pieces == null || !product.details) return;
  const value = String(pieces);
  if (product.details.nombre_par_palette != null) product.details.nombre_par_palette = value;
  if (product.details.nombre_par_palette_camion != null) {
    product.details.nombre_par_palette_camion = value;
  }
}

function assertProductId(productId: string): void {
  if (!/^[a-z0-9-]{3,140}$/.test(productId)) {
    throw new PricePatchError("Identifiant d'article invalide.");
  }
}

export function readDimensionDrafts(
  rows: Pick<AdminRow, "id" | "categoryId" | "article" | "reference" | "piecesPerPalette">[],
): ArticleDimensionDraft[] {
  const articles = new Map<string, ArticleDimensionDraft>();
  for (const row of rows) {
    const parsed = parsePiquetReference(row.reference);
    if (!parsed) continue;
    const mapKey = `${row.categoryId}\u0000${row.article}`;
    const article = articles.get(mapKey) ?? {
      categoryId: row.categoryId,
      article: row.article,
      lengths: [],
    };
    let length = article.lengths.find((item) => item.committed === parsed.longueur);
    if (!length) {
      length = {
        key: `l-${row.id}`,
        input: parsed.longueur,
        committed: parsed.longueur,
        error: null,
        diameters: [],
      };
      article.lengths.push(length);
    }
    length.diameters.push({
      key: row.id,
      productId: row.id,
      input: parsed.diametre,
      committed: parsed.diametre,
      isNew: false,
      templateProductId: null,
      pieces: row.piecesPerPalette ?? "",
      error: null,
    });
    articles.set(mapKey, article);
  }

  return [...articles.values()].map(sortArticle);
}

function sortArticle(article: ArticleDimensionDraft): ArticleDimensionDraft {
  const lengths = [...article.lengths].sort(
    (a, b) => cmValue(a.committed) - cmValue(b.committed),
  );
  return {
    ...article,
    lengths: lengths.map((length) => ({
      ...length,
      diameters: [...length.diameters].sort(
        (a, b) => cmValue(a.committed) - cmValue(b.committed),
      ),
    })),
  };
}

function cmValue(value: string): number {
  const match = value.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

export function dimensionDraftError(articles: ArticleDimensionDraft[]): string | null {
  for (const article of articles) {
    for (const length of article.lengths) {
      if (length.error) return length.error;
      if (length.diameters.length === 0) return "Chaque longueur a besoin d'un diamètre.";
      for (const diameter of length.diameters) {
        if (diameter.error) return diameter.error;
        try {
          normalizePieces(diameter.pieces);
        } catch (caught) {
          return caught instanceof PricePatchError ? caught.message : "Nombre de pièces invalide.";
        }
      }
    }
  }
  return null;
}

export function listDimensionEdits(
  saved: ArticleDimensionDraft[],
  current: ArticleDimensionDraft[],
): DimensionEdit[] {
  const savedPairs = flatten(saved);
  const currentPairs = flatten(current);
  const edits: DimensionEdit[] = [];

  for (const pair of currentPairs) {
    const previous = savedPairs.find((item) => item.productId === pair.productId);
    if (!previous) {
      edits.push({
        categoryId: pair.categoryId,
        article: pair.article,
        summary: `Ajout ${pair.longueur} · ${pair.diametre}`,
      });
      continue;
    }
    if (previous.longueur !== pair.longueur || previous.diametre !== pair.diametre) {
      edits.push({
        categoryId: pair.categoryId,
        article: pair.article,
        summary: `${previous.longueur} · ${previous.diametre} → ${pair.longueur} · ${pair.diametre}`,
      });
    } else if (previous.pieces !== pair.pieces) {
      edits.push({
        categoryId: pair.categoryId,
        article: pair.article,
        summary: `${pair.longueur} · ${pair.diametre} : ${previous.pieces || "—"} → ${pair.pieces} pièces`,
      });
    }
  }

  for (const pair of savedPairs) {
    if (!currentPairs.some((item) => item.productId === pair.productId)) {
      edits.push({
        categoryId: pair.categoryId,
        article: pair.article,
        summary: `Retrait ${pair.longueur} · ${pair.diametre}`,
      });
    }
  }

  return edits;
}

export function toDimensionChanges(
  saved: ArticleDimensionDraft[],
  current: ArticleDimensionDraft[],
): DimensionChange[] {
  const edits = listDimensionEdits(saved, current);
  const touched = new Set(edits.map((edit) => `${edit.categoryId}\u0000${edit.article}`));
  return current
    .filter((article) => touched.has(`${article.categoryId}\u0000${article.article}`))
    .map((article) => ({
      categoryId: article.categoryId,
      article: article.article,
      combinations: article.lengths.flatMap((length) =>
        length.diameters.map((diameter) => ({
          productId: diameter.productId,
          longueur: length.committed,
          diametre: diameter.committed,
          pieces: normalizePieces(diameter.pieces),
          ...(diameter.isNew && diameter.templateProductId
            ? { templateProductId: diameter.templateProductId }
            : {}),
        })),
      ),
    }));
}

function flatten(articles: ArticleDimensionDraft[]) {
  return articles.flatMap((article) =>
    article.lengths.flatMap((length) =>
      length.diameters.map((diameter) => ({
        categoryId: article.categoryId,
        article: article.article,
        productId: diameter.productId,
        longueur: length.committed,
        diametre: diameter.committed,
        pieces: diameter.pieces,
      })),
    ),
  );
}

export function normalizePieces(raw: string): number {
  const value = Number(raw.trim());
  if (!/^\d+$/.test(raw.trim()) || value < 1 || value > 500) {
    throw new PricePatchError("Indiquez un nombre de pièces entre 1 et 500.");
  }
  return value;
}

export function pairKey(longueur: string, diametre: string): string {
  return `${longueur}|${diametre}`;
}

export function rewriteDimensionRow(
  rows: AdminRow[],
  drafts: Record<string, PriceDraft>,
  productId: string,
  longueur: string,
  diametre: string,
): { rows: AdminRow[]; drafts: Record<string, PriceDraft> } {
  const reference = dimensionReference(longueur, diametre);
  let draftsNext = drafts;
  const nextRows = rows.map((row) => {
    if (row.id !== productId) return row;
    const previousReference = row.reference.trim();
    const previousLabel = composedLabel(row.article, previousReference);
    const nextLabel = labelWithReference(row.label, row.article, previousReference, reference);
    const draft = drafts[row.id];
    if (draft) {
      const draftLabel = labelWithReference(draft.label, row.article, previousReference, reference);
      if (draftLabel !== draft.label || (draft.dimension ?? row.reference) !== reference) {
        draftsNext = {
          ...draftsNext,
          [row.id]: { ...draft, label: draftLabel, dimension: reference },
        };
      }
    }
    return {
      ...row,
      reference,
      label: row.label.trim() === previousLabel ? composedLabel(row.article, reference) : nextLabel,
    };
  });
  return { rows: nextRows, drafts: draftsNext };
}

/**
 * Ajoute, retire ou renomme les couples longueur × diamètre.
 * Les autres articles de la gamme restent en place.
 */
export function applyDimensionChanges(catalog: Catalog, changes: DimensionChange[]): void {
  const seenArticles = new Set<string>();

  for (const change of changes) {
    const articleKey = `${change.categoryId}\u0000${change.article}`;
    if (seenArticles.has(articleKey)) {
      throw new PricePatchError("La même gamme est modifiée deux fois.");
    }
    seenArticles.add(articleKey);

    const category = catalog.categories.find((item) => item.id === change.categoryId);
    if (!category) throw new PricePatchError("Gamme inconnue.");
    if (change.combinations.length === 0) {
      throw new PricePatchError("Gardez au moins une longueur.");
    }

    const normalized = change.combinations.map((combination) => {
      assertProductId(combination.productId);
      if (combination.templateProductId) assertProductId(combination.templateProductId);
      const longueur = normalizeLongueur(combination.longueur);
      const diametre = normalizeDiametre(combination.diametre);
      const pieces = combination.pieces == null ? undefined : normalizePieces(String(combination.pieces));
      return { ...combination, longueur, diametre, pieces };
    });

    const pairs = new Set<string>();
    const ids = new Set<string>();
    for (const combination of normalized) {
      const pair = pairKey(combination.longueur, combination.diametre);
      if (pairs.has(pair) || ids.has(combination.productId)) {
        throw new PricePatchError("Ce diamètre existe déjà pour cette longueur.");
      }
      pairs.add(pair);
      ids.add(combination.productId);
    }

    const managed = category.products.filter(
      (product) =>
        product.article === change.article && parsePiquetReference(product.reference),
    );
    if (managed.length === 0) {
      throw new PricePatchError("Cette gamme n'a pas de longueurs à modifier.");
    }

    const managedIds = new Set(managed.map((product) => product.id));
    const catalogIds = new Set(
      catalog.categories.flatMap((item) => item.products.map((product) => product.id)),
    );
    const nextManaged: Product[] = [];

    for (const combination of normalized) {
      const reference = dimensionReference(combination.longueur, combination.diametre);
      const existing = category.products.find((product) => product.id === combination.productId);
      if (existing) {
        if (!managedIds.has(existing.id)) {
          throw new PricePatchError("Article inconnu.");
        }
        const previousReference = existing.reference.trim();
        existing.label = labelWithReference(
          existing.label,
          existing.article,
          previousReference,
          reference,
        );
        rememberPhotoKey(existing, previousReference, reference, category.id);
        existing.reference = reference;
        applyPieces(existing, combination.pieces);
        nextManaged.push(existing);
        continue;
      }
      if (catalogIds.has(combination.productId)) {
        throw new PricePatchError("Article inconnu.");
      }
      const template = category.products.find(
        (product) => product.id === combination.templateProductId && product.article === change.article,
      );
      if (!template) throw new PricePatchError("Article de référence introuvable.");
      const created = structuredClone(template);
      created.id = combination.productId;
      created.reference = reference;
      delete created.photoKey;
      created.label = composedLabel(template.article, reference);
      created.disponibilite = "Sur commande";
      applyPieces(created, combination.pieces);
      nextManaged.push(created);
      catalogIds.add(created.id);
    }

    let inserted = false;
    const rebuilt: Product[] = [];
    for (const product of category.products) {
      if (!managedIds.has(product.id)) {
        rebuilt.push(product);
        continue;
      }
      if (!inserted) {
        rebuilt.push(...nextManaged);
        inserted = true;
      }
    }
    category.products = rebuilt;
  }
}

/** Prix, descriptions, dimensions et nouveaux articles. La structure est appliquée avant les prix. */
export function applyCatalogPatch(
  catalog: Catalog,
  changes: PriceChange[],
  descriptions: DescriptionChange[] = [],
  dimensions: DimensionChange[] = [],
  articles: ArticleAddition[] = [],
  removals: ArticleRemoval[] = [],
  productOrders: ProductOrderChange[] = [],
  file: EquestreFile = readEquestreFile(),
): Catalog {
  if (
    changes.length === 0 &&
    descriptions.length === 0 &&
    dimensions.length === 0 &&
    articles.length === 0 &&
    removals.length === 0 &&
    productOrders.length === 0
  ) {
    throw new PricePatchError("Aucune modification.");
  }

  const next = structuredClone(catalog);
  if (dimensions.length > 0) applyDimensionChanges(next, dimensions);
  if (articles.length > 0) applyArticleAdditions(next, articles);
  if (removals.length > 0) applyArticleRemovals(next, removals);
  if (productOrders.length > 0) applyProductOrders(next, productOrders);
  if (articles.length > 0 || dimensions.length > 0 || removals.length > 0 || productOrders.length > 0) {
    next.generatedAt = new Date().toISOString();
    next.source = "admin";
  }
  if (changes.length === 0 && descriptions.length === 0) return next;
  return applyPricePatch(next, changes, descriptions, file);
}
