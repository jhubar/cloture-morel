import type { Catalog, Price, Product } from "@/lib/types";
import {
  MAX_PRICE_EUR,
  PricePatchError,
  isPriceLabel,
  normalizeAvailability,
  normalizeProductLabel,
  parseBelgianAmount,
  roundCents,
  type PriceLabel,
} from "@/lib/admin/prices";
import {
  isOutillageFormat,
  packagingDetailsFromInput,
  type OutillagePackagingMode,
} from "@/lib/admin/outillage";
import {
  catalogProductReference,
  isMetalBarrierCategoryId,
  poteauModeleFromReference,
} from "@/lib/metal-barriers";
import { isQuincaillerieCategoryId } from "@/lib/quincaillerie";

export interface ArticleRemoval {
  categoryId: string;
  productId: string;
}

export interface ArticleAddition {
  categoryId: string;
  article: string;
  reference: string;
  prixUnitaireHTVA: number | PriceLabel;
  prixCamionCompletHTVA?: number;
  metresParRlx?: string;
  disponibilite?: string | null;
  packagingMode?: OutillagePackagingMode;
  conditionnement?: string;
  contenu?: string;
  quantitePack?: number;
  quantiteCarton?: number;
  note?: string;
}

export interface PreparedArticle {
  article: string;
  reference: string;
  prixUnitaireHTVA: number | PriceLabel;
  prixCamionCompletHTVA?: number;
  metres: string;
  disponibilite?: string | null;
  packagingMode?: OutillagePackagingMode;
  conditionnement?: string;
  contenu?: string;
  quantitePack?: number;
  quantiteCarton?: number;
  note?: string;
}

export function normalizeArticleText(value: string): string {
  return value.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
}

export function sameArticleIdentity(left: string, right: string): boolean {
  return normalizeArticleText(left).localeCompare(normalizeArticleText(right), "fr", { sensitivity: "base" }) === 0;
}

export function templateExpectsTruck(
  article: string,
  templates: { article: string; truckEnabled: boolean }[],
): boolean {
  const named = normalizeArticleText(article);
  const match = named
    ? [...templates].reverse().find((item) => sameArticleIdentity(item.article, named))
    : undefined;
  return Boolean((match ?? templates.at(-1))?.truckEnabled);
}

function slugify(value: string): string {
  const slug = value
    .replace(/œ/gi, "oe")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "article";
}

export function articleProductId(
  categoryId: string,
  article: string,
  reference: string,
  taken: Set<string>,
): string {
  const base = `${categoryId}-${slugify(article)}-${slugify(reference)}`.replace(/-+/g, "-").replace(/^-|-$/g, "");
  let id = base.slice(0, 80).replace(/-$/g, "");
  let suffix = 2;
  while (taken.has(id) || id.length < 3) {
    const tail = `-${suffix}`;
    id = `${base.slice(0, Math.max(3, 80 - tail.length))}${tail}`.replace(/-+/g, "-");
    suffix += 1;
  }
  return id;
}

function assertPrice(amount: number, label: string): number {
  if (!Number.isFinite(amount)) throw new PricePatchError("Prix invalide.");
  const price = roundCents(amount);
  if (price <= 0 || price > MAX_PRICE_EUR) {
    throw new PricePatchError(`${label} doit être compris entre 0,01 € et 100 000 €.`);
  }
  return price;
}

function additionPrice(value: Price, allowLabel: boolean): Price {
  if (typeof value === "string") {
    if (!allowLabel || !isPriceLabel(value)) {
      throw new PricePatchError("Indiquez un prix HTVA, par exemple 175,00.");
    }
    return value;
  }
  return assertPrice(value, "Le prix");
}

export function prepareArticleAddition(
  input: { article: string; reference: string; amount: string; truck?: string; metres?: string },
  taken: { article: string; reference: string }[],
  truckRequired: boolean,
): PreparedArticle {
  const article = normalizeArticleText(input.article);
  const reference = normalizeArticleText(input.reference);
  if (!article) throw new PricePatchError("Indiquez la dénomination de l'article.");
  if (article.length > 120) throw new PricePatchError("La dénomination est trop longue.");
  if (!reference) throw new PricePatchError("Indiquez la référence.");
  if (reference.length > 160) throw new PricePatchError("La référence est trop longue.");
  normalizeProductLabel(`${article} — ${reference}`);
  if (taken.some((item) => sameArticleIdentity(item.article, article) && sameArticleIdentity(item.reference, reference))) {
    throw new PricePatchError("Cet article existe déjà dans la catégorie.");
  }

  const prixUnitaireHTVA = parseBelgianAmount(input.amount);
  if (prixUnitaireHTVA == null) {
    throw new PricePatchError("Indiquez un prix HTVA, par exemple 175,00.");
  }

  const truckText = input.truck?.trim() ?? "";
  let prixCamionCompletHTVA: number | undefined;
  if (truckRequired || truckText) {
    const truck = parseBelgianAmount(truckText);
    if (truck == null) throw new PricePatchError("Indiquez le prix camion HTVA.");
    prixCamionCompletHTVA = truck;
  }

  const metres = normalizeArticleText(input.metres ?? "");
  if (metres.length > 40) throw new PricePatchError("La longueur du rouleau est trop longue.");

  return { article, reference, prixUnitaireHTVA, prixCamionCompletHTVA, metres };
}

function simpleArticleDetails(
  categoryId: string,
  format: string,
  reference: string,
): Product["details"] {
  if (categoryId === "poteaux-galvanises-pour-barrieres") {
    const modele = poteauModeleFromReference(reference);
    if (!modele) {
      throw new PricePatchError("La référence d'un poteau doit commencer par Support ou Récepteur.");
    }
    return { modele };
  }
  if (format === "passage_canadien") return { taille: reference };
  return {};
}

export function applyArticleAdditions(catalog: Catalog, additions: ArticleAddition[]): void {
  const ids = new Set(catalog.categories.flatMap((category) => category.products.map((product) => product.id)));
  const createdIds = new Set<string>();

  for (const addition of additions) {
    const category = catalog.categories.find((item) => item.id === addition.categoryId);
    if (!category) throw new PricePatchError("Cette catégorie est introuvable.");

    const article = normalizeArticleText(addition.article);
    const reference = normalizeArticleText(addition.reference);
    if (!article || article.length > 120) throw new PricePatchError("Indiquez la dénomination de l'article.");
    if (!reference || reference.length > 160) throw new PricePatchError("Indiquez la référence.");
    if (
      category.products.some(
        (product) =>
          sameArticleIdentity(product.article, article) &&
          sameArticleIdentity(catalogProductReference(product), reference),
      )
    ) {
      throw new PricePatchError("Cet article existe déjà dans la catégorie.");
    }

    const original = category.products.filter((product) => !createdIds.has(product.id));
    const template =
      [...original].reverse().find((product) => sameArticleIdentity(product.article, article)) ??
      original.at(-1);

    const id = articleProductId(category.id, article, reference, ids);
    const outillage = isOutillageFormat(category.format);
    const quincaillerie = isQuincaillerieCategoryId(category.id);
    const metalBarrier = isMetalBarrierCategoryId(category.id);
    const simple = quincaillerie || metalBarrier;
    const price = additionPrice(addition.prixUnitaireHTVA, outillage || simple);
    const metres = normalizeArticleText(addition.metresParRlx ?? "");
    if (metres.length > 40) throw new PricePatchError("La longueur du rouleau est trop longue.");

    const created: Product = outillage
      ? {
          id,
          article,
          reference,
          label: normalizeProductLabel(`${article} — ${reference}`),
          prixUnitaireHTVA: price,
          disponibilite:
            addition.disponibilite !== undefined
              ? normalizeAvailability(addition.disponibilite)
              : "En stock",
          details: packagingDetailsFromInput({
            packagingMode: addition.packagingMode ?? "unit",
            conditionnement: addition.conditionnement ?? "",
            contenu: addition.contenu ?? "",
            quantitePack: addition.quantitePack,
            quantiteCarton: addition.quantiteCarton ?? null,
            note: addition.note ?? "",
          }),
        }
      : simple
        ? {
            id,
            article,
            reference,
            label: normalizeProductLabel(`${article} — ${reference}`),
            prixUnitaireHTVA: price,
            disponibilite:
              addition.disponibilite !== undefined
                ? normalizeAvailability(addition.disponibilite)
                : "En stock",
            details: simpleArticleDetails(category.id, category.format, reference),
          }
        : template
        ? {
            ...structuredClone(template),
            id,
            article,
            reference,
            label: normalizeProductLabel(`${article} — ${reference}`),
            prixUnitaireHTVA: price,
            disponibilite: template.disponibilite,
            details: { ...(template.details ?? {}) },
          }
        : {
            id,
            article,
            reference,
            label: normalizeProductLabel(`${article} — ${reference}`),
            prixUnitaireHTVA: price,
            disponibilite: "En stock",
            details: {},
          };

    delete created.photoKey;
    if (metres) created.details = { ...(created.details ?? {}), metres_par_rlx: metres };

    const templateHasTruck =
      !outillage &&
      !simple &&
      template != null &&
      Object.prototype.hasOwnProperty.call(template, "prixCamionCompletHTVA");
    if (templateHasTruck) {
      if (addition.prixCamionCompletHTVA == null) {
        throw new PricePatchError("Indiquez le prix camion HTVA.");
      }
      created.prixCamionCompletHTVA = assertPrice(addition.prixCamionCompletHTVA, "Le prix camion");
    } else {
      delete created.prixCamionCompletHTVA;
    }

    category.products.push(created);
    ids.add(id);
    createdIds.add(id);
  }
}

export function applyArticleRemovals(catalog: Catalog, removals: ArticleRemoval[]): void {
  const seen = new Set<string>();
  for (const removal of removals) {
    if (seen.has(removal.productId)) {
      throw new PricePatchError("Le même article est retiré deux fois.");
    }
    seen.add(removal.productId);
    const category = catalog.categories.find((item) => item.id === removal.categoryId);
    if (!category) throw new PricePatchError("Cette catégorie est introuvable.");
    const index = category.products.findIndex((product) => product.id === removal.productId);
    if (index < 0) {
      const elsewhere = catalog.categories.some((item) =>
        item.products.some((product) => product.id === removal.productId),
      );
      if (elsewhere) throw new PricePatchError("Article inconnu.");
      continue;
    }
    category.products.splice(index, 1);
  }
}
