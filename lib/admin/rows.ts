import type { AdminGallery } from "@/lib/assets";
import type { EquestreAdminModel } from "@/lib/equestre-draft";
import type { PageCopyModel } from "@/lib/page-copy";
import type { Catalog, Price } from "@/lib/types";
import { getProductPricing } from "@/lib/pricing";

export interface AdminRow {
  id: string;
  categoryId: string;
  categoryTitle: string;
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
}

export interface AdminDescription {
  categoryId: string;
  categoryTitle: string;
  notes: string[];
}

export interface AdminEditorData {
  baseSha: string;
  canPublish: boolean;
  notice: string | null;
  rows: AdminRow[];
  descriptions: AdminDescription[];
  galleries: AdminGallery[];
  imageOrderSha: string;
  equestre: EquestreAdminModel;
  equestreSha: string;
  pages: PageCopyModel;
  pagesSha: string;
}

export function toAdminDescriptions(catalog: Catalog): AdminDescription[] {
  return catalog.categories.map((category) => ({
    categoryId: category.id,
    categoryTitle: category.title,
    notes: [...category.notes],
  }));
}

export function toAdminRows(catalog: Catalog): AdminRow[] {
  return catalog.categories.flatMap((category) =>
    category.products.map((product) => {
      const pricing = getProductPricing(product);
      return {
        id: product.id,
        categoryId: category.id,
        categoryTitle: category.title,
        article: product.article,
        label: product.label,
        reference: product.reference ?? "",
        prixUnitaireHTVA: product.prixUnitaireHTVA,
        truckEnabled: Object.prototype.hasOwnProperty.call(product, "prixCamionCompletHTVA"),
        prixCamionCompletHTVA: product.prixCamionCompletHTVA ?? null,
        piecesPerPalette: product.details?.nombre_par_palette ?? null,
        quantitePack: product.details?.quantite_pack ?? null,
        quantiteCarton: product.details?.quantite_carton ?? null,
        customerUnitPrice: pricing.unitPrice,
        customerUnitLabel: pricing.unitLabel,
      };
    }),
  );
}
