import { describe, expect, it } from "vitest";

import { applyArticleAdditions } from "@/lib/admin/article-additions";
import { applyCatalogPatch } from "@/lib/admin/dimensions";
import { applyImageOrders } from "@/lib/admin/images";
import { applyProductOrders, canReorderProducts, usesDedicatedArticleAdmin } from "@/lib/admin/outillage";
import { applyPricePatch } from "@/lib/admin/prices";
import {
  galleryCanonicalSrcs,
  listAdminGalleries,
  registerCatalogSelectionGalleries,
} from "@/lib/assets";
import { EMPTY_IMAGE_LIBRARY, savedImageLibrary } from "@/lib/image-order";
import { getAxisOptions, getVariantAxesForGroup, groupCategoryProducts } from "@/lib/product-variants";
import { isQuincaillerieCategoryId } from "@/lib/quincaillerie";
import { publishPricesSchema } from "@/lib/validation";
import type { Catalog, Product } from "@/lib/types";

function quincaillerieCatalog(): Catalog {
  return {
    generatedAt: "2026-01-01T00:00:00.000Z",
    source: "test",
    currency: "EUR",
    taxNote: "Tous les prix sont HTVA",
    categories: [
      {
        id: "quincailleries-pour-barrieres-galvanisees",
        title: "Quincailleries pour barrières galvanisées",
        parent: "barrieres-galvanisees",
        parentTitle: "Barrières galvanisées",
        format: "quincaillerie_simple",
        dualPricing: false,
        notes: [],
        products: [
          {
            id: "quincailleries-pour-barrieres-galvanisees-paire-de-gonds-0",
            label: "Quincailleries — Paire de gonds",
            article: "Quincailleries",
            reference: "Paire de gonds",
            prixUnitaireHTVA: 24.32,
            disponibilite: "En stock",
            details: {},
          },
          {
            id: "quincailleries-pour-barrieres-galvanisees-illets-fermeture-1",
            label: "Quincailleries — Œillets fermeture",
            article: "Quincailleries",
            reference: "Œillets fermeture",
            prixUnitaireHTVA: 11.13,
            disponibilite: "En stock",
            details: {},
          },
          {
            id: "quincailleries-pour-barrieres-galvanisees-baionettes-3",
            label: "Quincailleries — Baionettes",
            article: "Quincailleries",
            reference: "Baionettes",
            prixUnitaireHTVA: 23,
            disponibilite: "En stock",
            details: {},
          },
        ],
      },
      {
        id: "quincailleries-pour-barrieres-anglaises",
        title: "Quincailleries pour barrières anglaises",
        parent: "barrieres-anglaises",
        parentTitle: "Barrières anglaises",
        format: "standard_note",
        dualPricing: false,
        notes: [],
        products: [
          {
            id: "quincailleries-pour-barrieres-anglaises-kit-charnieres-reglables-0",
            label: "Quincailleries — Kit charnières réglables",
            article: "Quincailleries",
            reference: "Kit charnières réglables",
            prixUnitaireHTVA: 31.45,
            disponibilite: "En stock",
            details: {},
          },
          {
            id: "quincailleries-pour-barrieres-anglaises-verrou-lourd-4",
            label: "Quincailleries — Verrou lourd",
            article: "Quincailleries",
            reference: "Verrou lourd",
            prixUnitaireHTVA: 6.34,
            disponibilite: "En stock",
            details: {},
          },
        ],
      },
      {
        id: "ganivelles-en-robiniers-faux-acacia",
        title: "Ganivelles",
        parent: null,
        parentTitle: null,
        format: "standard_note",
        dualPricing: false,
        notes: [],
        products: [
          {
            id: "ganivelle-120",
            label: "Ganivelle — 120 cm",
            article: "Ganivelle",
            reference: "120 cm",
            prixUnitaireHTVA: 10,
            disponibilite: "En stock",
            details: {},
          },
        ],
      },
    ],
  };
}

function product(catalog: Catalog, id: string): Product {
  const found = catalog.categories.flatMap((category) => category.products).find((item) => item.id === id);
  if (!found) throw new Error(id);
  return found;
}

describe("admin des quincailleries pour barrières", () => {
  it("utilise l'écran dédié pour les deux gammes", () => {
    expect(isQuincaillerieCategoryId("quincailleries-pour-barrieres-galvanisees")).toBe(true);
    expect(isQuincaillerieCategoryId("quincailleries-pour-barrieres-anglaises")).toBe(true);
    expect(usesDedicatedArticleAdmin("quincailleries-pour-barrieres-galvanisees", "quincaillerie_simple")).toBe(true);
    expect(usesDedicatedArticleAdmin("quincailleries-pour-barrieres-anglaises", "standard_note")).toBe(true);
    expect(canReorderProducts("ganivelles-en-robiniers-faux-acacia", "standard_note")).toBe(false);
  });

  it("ajoute un article sans cloner le modèle, y compris Sur demande", () => {
    const source = quincaillerieCatalog();
    applyArticleAdditions(source, [
      {
        categoryId: "quincailleries-pour-barrieres-galvanisees",
        article: "Quincailleries",
        reference: "Levier de fermeture",
        prixUnitaireHTVA: 23.84,
        disponibilite: "Sur commande",
      },
      {
        categoryId: "quincailleries-pour-barrieres-anglaises",
        article: "Quincailleries",
        reference: "Serrure spéciale",
        prixUnitaireHTVA: "Sur demande",
        disponibilite: null,
      },
    ]);
    expect(source.categories[0].products.at(-1)).toMatchObject({
      reference: "Levier de fermeture",
      prixUnitaireHTVA: 23.84,
      disponibilite: "Sur commande",
      details: {},
    });
    expect(source.categories[0].products.at(-1)?.photoKey).toBeUndefined();
    expect(source.categories[1].products.at(-1)).toMatchObject({
      reference: "Serrure spéciale",
      prixUnitaireHTVA: "Sur demande",
      disponibilite: null,
      details: {},
    });
  });

  it("enregistre l'ordre et l'affiche dans le catalogue", () => {
    const catalog = quincaillerieCatalog();
    applyProductOrders(catalog, [
      {
        categoryId: "quincailleries-pour-barrieres-galvanisees",
        items: [
          { productId: "quincailleries-pour-barrieres-galvanisees-baionettes-3" },
          { productId: "quincailleries-pour-barrieres-galvanisees-paire-de-gonds-0" },
          { productId: "quincailleries-pour-barrieres-galvanisees-illets-fermeture-1" },
        ],
      },
      {
        categoryId: "quincailleries-pour-barrieres-anglaises",
        items: [
          { productId: "quincailleries-pour-barrieres-anglaises-verrou-lourd-4" },
          { productId: "quincailleries-pour-barrieres-anglaises-kit-charnieres-reglables-0" },
        ],
      },
    ]);
    expect(catalog.categories[0].products.map((item) => item.reference)).toEqual([
      "Baionettes",
      "Paire de gonds",
      "Œillets fermeture",
    ]);
    const galvanisees = groupCategoryProducts(catalog.categories[0])[0];
    const axes = getVariantAxesForGroup(galvanisees.variants, "quincaillerie_simple");
    expect(
      getAxisOptions(
        galvanisees.variants,
        axes,
        "reference",
        {},
        "quincaillerie_simple",
        "quincailleries-pour-barrieres-galvanisees",
      ),
    ).toEqual(["Baionettes", "Paire de gonds", "Œillets fermeture"]);

    const anglaises = groupCategoryProducts(catalog.categories[1])[0];
    const anglaiseAxes = getVariantAxesForGroup(anglaises.variants, "standard_note");
    expect(
      getAxisOptions(
        anglaises.variants,
        anglaiseAxes,
        "reference",
        {},
        "standard_note",
        "quincailleries-pour-barrieres-anglaises",
      ),
    ).toEqual(["Verrou lourd", "Kit charnières réglables"]);
  });

  it("refuse de réordonner une autre gamme standard_note", () => {
    expect(() =>
      applyProductOrders(quincaillerieCatalog(), [
        {
          categoryId: "ganivelles-en-robiniers-faux-acacia",
          items: [{ productId: "ganivelle-120" }],
        },
      ]),
    ).toThrow(/quincailleries/);
  });

  it("accepte une publication qui ne change que l'ordre des quincailleries", () => {
    const next = applyCatalogPatch(
      quincaillerieCatalog(),
      [],
      [],
      [],
      [],
      [],
      [
        {
          categoryId: "quincailleries-pour-barrieres-galvanisees",
          items: [
            { productId: "quincailleries-pour-barrieres-galvanisees-baionettes-3" },
            { article: "Quincailleries", reference: "Levier de fermeture" },
          ],
        },
      ],
    );
    expect(next.categories[0].products[0]?.reference).toBe("Baionettes");
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        productOrders: [
          {
            categoryId: "quincailleries-pour-barrieres-anglaises",
            items: [{ productId: "quincailleries-pour-barrieres-anglaises-verrou-lourd-4" }],
          },
        ],
      }).success,
    ).toBe(true);
  });

  it("crée une galerie vide pour un nouvel article et conserve les photos au renommage", () => {
    const catalog = quincaillerieCatalog();
    applyArticleAdditions(catalog, [
      {
        categoryId: "quincailleries-pour-barrieres-galvanisees",
        article: "Quincailleries",
        reference: "Loquet test",
        prixUnitaireHTVA: 12.5,
      },
    ]);
    registerCatalogSelectionGalleries(catalog);
    const created = catalog.categories[0].products.at(-1)!;
    const galleryId = "quincailleries-pour-barrieres-galvanisees::Loquet test";
    expect(galleryCanonicalSrcs(galleryId)).toEqual([]);
    expect(
      listAdminGalleries(savedImageLibrary(), [
        { categoryId: "quincailleries-pour-barrieres-galvanisees", reference: "Loquet test" },
      ]).some((gallery) => gallery.id === galleryId),
    ).toBe(true);

    const uploaded = "/images/admin/quincailleries-pour-barrieres-galvanisees-loquet/photo.webp";
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      {
        id: galleryId,
        srcs: [uploaded],
        added: [{ src: uploaded, alt: "Loquet test" }],
      },
    ]);
    expect(library.added[galleryId]).toEqual([{ src: uploaded, alt: "Loquet test" }]);

    const renamed = applyPricePatch(catalog, [
      {
        productId: created.id,
        label: "Quincailleries — Loquet galvanisé",
        reference: "Loquet galvanisé",
        prixUnitaireHTVA: 12.5,
      },
    ]);
    expect(product(renamed, created.id).photoKey).toBe("Loquet test");
    expect(product(renamed, created.id).reference).toBe("Loquet galvanisé");
  });
});
