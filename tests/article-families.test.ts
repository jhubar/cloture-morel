import { describe, expect, it } from "vitest";

import { applyCatalogPatch } from "@/lib/admin/dimensions";
import { applyPricePatch } from "@/lib/admin/prices";
import {
  applyProductOrders,
  canReorderProducts,
  usesDedicatedArticleAdmin,
} from "@/lib/admin/outillage";
import { toAdminCategories } from "@/lib/admin/rows";
import {
  categoryUsesSelectionGalleries,
  galleryCanonicalSrcs,
  registerCatalogSelectionGalleries,
} from "@/lib/assets";
import { getCatalog } from "@/lib/catalog";
import { getFamilies } from "@/lib/families";
import { getProductPricing } from "@/lib/pricing";
import type { Catalog } from "@/lib/types";

const ARTICLE_FAMILIES = [
  { id: "materiel-electrique", title: "Matériel électrique" },
  { id: "abris-et-boxes", title: "Abris et boxes" },
] as const;

function emptyFamilyCatalog(categoryId: string, title: string): Catalog {
  return {
    generatedAt: "2026-01-01T00:00:00.000Z",
    source: "test",
    currency: "EUR",
    taxNote: "Tous les prix sont HTVA",
    categories: [
      {
        id: categoryId,
        title,
        parent: null,
        parentTitle: null,
        format: "outillage",
        dualPricing: false,
        notes: [],
        products: [],
      },
    ],
  };
}

describe("familles gérées comme l'outillage", () => {
  it("ajoute Matériel électrique et Abris et boxes au catalogue", () => {
    const catalog = getCatalog();
    const families = getFamilies();
    for (const family of ARTICLE_FAMILIES) {
      const category = catalog.categories.find((item) => item.id === family.id);
      expect(category?.title).toBe(family.title);
      expect(category?.format).toBe("outillage");
      expect(category?.parent).toBeNull();
      expect(usesDedicatedArticleAdmin(family.id, category?.format)).toBe(true);
      expect(canReorderProducts(family.id, category?.format)).toBe(true);
      expect(categoryUsesSelectionGalleries(family.id)).toBe(true);
      expect(families.some((item) => item.id === family.id && item.label === family.title)).toBe(true);
      expect(toAdminCategories(catalog).some((item) => item.id === family.id)).toBe(true);
      const published = families.find((item) => item.id === family.id);
      expect(published?.descriptionNotes).toEqual(category?.notes ?? []);
      expect(published?.description).toBe(category?.notes[0] ?? "");
    }
  });

  it.each(ARTICLE_FAMILIES)("ajoute, conditionne et réordonne un article dans $title", ({ id, title }) => {
    const source = emptyFamilyCatalog(id, title);
    const next = applyCatalogPatch(
      source,
      [],
      [],
      [],
      [
        {
          categoryId: id,
          article: "Gamme test",
          reference: "Modèle A",
          prixUnitaireHTVA: 25,
          packagingMode: "pack",
          quantitePack: 10,
          quantiteCarton: 100,
          disponibilite: "En stock",
        },
        {
          categoryId: id,
          article: "Gamme test",
          reference: "Modèle B",
          prixUnitaireHTVA: "Sur demande",
          packagingMode: "unit",
          conditionnement: "Vendu à l'unité",
        },
      ],
    );

    const products = next.categories[0]?.products ?? [];
    expect(products).toHaveLength(2);
    expect(getProductPricing(products[0]!).isPack).toBe(true);
    expect(products[1]?.prixUnitaireHTVA).toBe("Sur demande");

    registerCatalogSelectionGalleries(next);
    expect(galleryCanonicalSrcs(`${id}::Modèle A`)).toEqual([]);

    const priced = applyPricePatch(next, [
      {
        productId: products[0]!.id,
        label: products[0]!.label,
        prixUnitaireHTVA: 27,
        packagingMode: "unit",
        conditionnement: "Boîtier seul",
      },
    ]);
    expect(priced.categories[0]?.products[0]?.details?.conditionnement).toBe("Boîtier seul");
    expect(priced.categories[0]?.products[0]?.details?.quantite_pack).toBeUndefined();

    applyProductOrders(priced, [
      {
        categoryId: id,
        items: [{ productId: products[1]!.id }, { productId: products[0]!.id }],
      },
    ]);
    expect(priced.categories[0]?.products.map((product) => product.reference)).toEqual(["Modèle B", "Modèle A"]);
  });
});
