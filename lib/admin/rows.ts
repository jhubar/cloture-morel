import type { AdminGallery } from "@/lib/assets";
import type { EquestreAdminModel } from "@/lib/equestre-draft";
import { listEquestreFallbackProducts } from "@/lib/equestre-builder";
import { readEquestreFile, type EquestreFile } from "@/lib/equestre-config";
import type { PageCopyModel } from "@/lib/page-copy";
import type { HomeCarouselSlide } from "@/lib/home-carousel";
import type { Catalog, Category, Price, Product, ProductDetails } from "@/lib/types";
import { getProductPricing } from "@/lib/pricing";
import { isDimensionLike } from "@/lib/product-display";
import { readOutillagePackaging, type OutillagePackagingMode } from "@/lib/admin/outillage";

export interface AdminRow {
  id: string;
  categoryId: string;
  categoryTitle: string;
  parentTitle: string | null;
  subParentTitle: string | null;
  format: string;
  disponibilite: string | null;
  article: string;
  label: string;
  reference: string;
  prixUnitaireHTVA: Price;
  /** Faux quand l'article n'a pas de prix camion dans le catalogue. */
  truckEnabled: boolean;
  prixCamionCompletHTVA: number | null;
  piecesPerPalette: string | null;
  quantitePack: string | null;
  quantiteCarton: string | null;
  /** Prix de l'unité vendue au client (palette, sachet ou unité). */
  customerUnitPrice: number | null;
  customerUnitLabel: string;
  photoKey: string | null;
  conditionnement: string | null;
  note: string | null;
  packagingMode: OutillagePackagingMode | null;
  contenu: string | null;
  /** Taille utile quand la référence catalogue est vide (ex. passage canadien). */
  taille: string | null;
  tailleRouleau: string | null;
  modele: string | null;
  details: ProductDetails | null;
}

const DIMENSION_FIELD_FORMATS = new Set([
  "palette",
  "passage_canadien",
  "brandes",
  "ganivelles",
  "equestre",
]);

/** Taille affichable tirée des détails, sans inventer une référence. */
export function usefulCatalogSize(details?: ProductDetails | null): string | null {
  const taille = details?.taille?.trim();
  if (taille) return taille;
  const dimension = details?.dimension?.trim();
  if (dimension) return dimension;
  const longueur = details?.longueur?.trim();
  if (longueur) return longueur;
  return null;
}

/** Libellé du second champ : Dimension pour les formats de mesure, sinon Référence. */
export function adminIdentityFieldLabel(format: string, references: string[] = []): "Dimension" | "Référence" {
  if (DIMENSION_FIELD_FORMATS.has(format)) return "Dimension";
  if (format === "standard_note") {
    const values = references.map((value) => value.trim()).filter(Boolean);
    if (values.length > 0 && values.every((value) => isDimensionLike(value))) return "Dimension";
  }
  return "Référence";
}

/** Valeur du second champ : la référence, ou la taille utile si la référence est vide. */
export function displayAdminIdentity(reference: string, taille?: string | null): string {
  const value = reference.trim();
  if (value) return value;
  return taille?.trim() || "";
}

/** Taille de fiche à afficher sans la transformer en référence catalogue. */
export function adminShowsFallbackTaille(reference: string, taille?: string | null): boolean {
  return !reference.trim() && Boolean(taille?.trim());
}

export function selectionGalleryId(categoryId: string, key: string): string {
  return `${categoryId}::${key.trim()}`;
}

export function rowSelectionGalleryKeys(row: Pick<AdminRow, "photoKey" | "reference" | "tailleRouleau" | "modele">): string[] {
  return [row.photoKey, row.reference, row.tailleRouleau, row.modele]
    .map((value) => value?.trim() ?? "")
    .filter(Boolean);
}

export interface AdminDescription {
  categoryId: string;
  categoryTitle: string;
  notes: string[];
}

export interface AdminCategoryOption {
  id: string;
  title: string;
  parentTitle: string | null;
  subParentTitle: string | null;
  format: string;
}

export interface AdminFamilyOption {
  id: string;
  label: string;
  categoryIds: string[];
}

export interface AdminEditorData {
  baseSha: string;
  canPublish: boolean;
  notice: string | null;
  rows: AdminRow[];
  categories: AdminCategoryOption[];
  descriptions: AdminDescription[];
  galleries: AdminGallery[];
  imageOrderSha: string;
  equestre: EquestreAdminModel;
  equestreSha: string;
  pages: PageCopyModel;
  pagesSha: string;
  families: AdminFamilyOption[];
  familyChoices: Record<string, { src: string; alt: string }[]>;
  homeCarousel: HomeCarouselSlide[];
  homeCarouselSha: string;
}

export function adminCategoryOptionLabel(category: {
  title: string;
  subParentTitle?: string | null;
}): string {
  const subParent = category.subParentTitle?.trim();
  return subParent ? `${category.title} — ${subParent}` : category.title;
}

export function equestreDetailsLine(row: {
  format?: string;
  reference?: string;
  details?: ProductDetails | null;
}): string | null {
  if (row.format !== "equestre") return null;
  const details = row.details ?? {};
  const parts: string[] = [];
  const section = details.section?.trim() || row.reference?.trim();
  if (section) parts.push(`Section ${section}`);
  const height = details.dimension?.trim();
  if (height) {
    const railLike = !details.mortaises?.trim() && (!details.tete?.trim() || details.tete.trim() === "0");
    parts.push(`${railLike ? "Longueur" : "Hauteur"} ${height}`);
  }
  const tete = details.tete?.trim();
  if (tete && tete !== "0") parts.push(`Tête ${tete}`);
  const mortaises = details.mortaises?.trim();
  if (mortaises) {
    parts.push(mortaises.toLowerCase() === "sans" ? "Sans mortaise" : `${mortaises} mortaises`);
  }
  const info = details.info?.trim();
  if (info) parts.push(info);
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function toAdminCategories(catalog: Catalog): AdminCategoryOption[] {
  return catalog.categories.map((category) => ({
    id: category.id,
    title: category.title,
    parentTitle: category.parentTitle,
    subParentTitle: category.subParentTitle ?? null,
    format: category.format,
  }));
}

export function toAdminDescriptions(catalog: Catalog): AdminDescription[] {
  return catalog.categories.map((category) => ({
    categoryId: category.id,
    categoryTitle: category.title,
    notes: [...category.notes],
  }));
}

function catalogProductIds(catalog: Catalog): Set<string> {
  return new Set(catalog.categories.flatMap((category) => category.products.map((product) => product.id)));
}

function adminPrice(product: Product, fromFallback: boolean): Price {
  if (!fromFallback) return product.prixUnitaireHTVA;
  if (typeof product.prixUnitaireHTVA === "number" && product.prixUnitaireHTVA > 0) {
    return product.prixUnitaireHTVA;
  }
  if (typeof product.prixUnitaireHTVA === "string" && product.prixUnitaireHTVA.trim()) {
    return product.prixUnitaireHTVA;
  }
  return "Sur demande";
}

function toAdminRow(category: Category, product: Product, fromFallback: boolean): AdminRow {
  const priced = { ...product, prixUnitaireHTVA: adminPrice(product, fromFallback) };
  const pricing = getProductPricing(priced);
  const packaging = category.format === "outillage" ? readOutillagePackaging(product.details) : null;
  return {
    id: product.id,
    categoryId: category.id,
    categoryTitle: category.title,
    parentTitle: category.parentTitle,
    subParentTitle: category.subParentTitle ?? null,
    format: category.format,
    disponibilite: product.disponibilite,
    article: product.article,
    label: product.label,
    reference: product.reference ?? "",
    prixUnitaireHTVA: priced.prixUnitaireHTVA,
    truckEnabled: Object.prototype.hasOwnProperty.call(product, "prixCamionCompletHTVA"),
    prixCamionCompletHTVA: product.prixCamionCompletHTVA ?? null,
    piecesPerPalette: product.details?.nombre_par_palette ?? null,
    quantitePack: product.details?.quantite_pack ?? null,
    quantiteCarton: product.details?.quantite_carton ?? null,
    customerUnitPrice: pricing.unitPrice,
    customerUnitLabel: pricing.unitLabel,
    photoKey: product.photoKey?.trim() || null,
    conditionnement: product.details?.conditionnement ?? null,
    note: product.details?.note ?? null,
    packagingMode: packaging?.mode ?? null,
    contenu: packaging?.contenu || null,
    taille: usefulCatalogSize(product.details),
    tailleRouleau: product.details?.taille_rouleau?.trim() || null,
    modele: product.details?.modele?.trim() || null,
    details: product.details ? { ...product.details } : null,
  };
}

export function productsForAdminCategory(
  category: Category,
  taken: Set<string>,
  file: EquestreFile = readEquestreFile(),
): { products: Product[]; fromFallback: boolean } {
  if (category.products.length > 0) return { products: category.products, fromFallback: false };
  if (category.format !== "equestre") return { products: [], fromFallback: false };
  return {
    products: listEquestreFallbackProducts(category, taken, file),
    fromFallback: true,
  };
}

export function toAdminRows(catalog: Catalog, file: EquestreFile = readEquestreFile()): AdminRow[] {
  const catalogIds = catalogProductIds(catalog);
  return catalog.categories.flatMap((category) => {
    const { products, fromFallback } = productsForAdminCategory(category, new Set(catalogIds), file);
    return products.map((product) => toAdminRow(category, product, fromFallback));
  });
}
