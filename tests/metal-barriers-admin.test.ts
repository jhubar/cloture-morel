import { describe, expect, it } from "vitest";

import { applyArticleAdditions } from "@/lib/admin/article-additions";
import { applyCatalogPatch } from "@/lib/admin/dimensions";
import { applyProductOrders, canReorderProducts, usesDedicatedArticleAdmin, usesSimpleArticleAdmin } from "@/lib/admin/outillage";
import { applyPricePatch } from "@/lib/admin/prices";
import {
  galleryCanonicalSrcs,
  getCategoryImagesForSelection,
  listAdminGalleries,
  registerCatalogSelectionGalleries,
} from "@/lib/assets";
import { savedImageLibrary } from "@/lib/image-order";
import { isMetalBarrierCategoryId } from "@/lib/metal-barriers";
import { getProductDetailRows } from "@/lib/product-display";
import { getAxisOptions, getVariantAxesForGroup, groupCategoryProducts } from "@/lib/product-variants";
import { publishPricesSchema } from "@/lib/validation";
import type { Catalog, Product } from "@/lib/types";

function metalBarrierCatalog(): Catalog {
  return {
    generatedAt: "2026-01-01T00:00:00.000Z",
    source: "test",
    currency: "EUR",
    taxNote: "Tous les prix sont HTVA",
    categories: [
      {
        id: "barrieres-fixes-en-7-tubes-h-120-cm",
        title: "Barrières fixes en 7 tubes H.120 cm",
        parent: "barrieres-galvanisees",
        parentTitle: "Barrières galvanisées",
        format: "standard_note",
        dualPricing: false,
        notes: [],
        products: [
          {
            id: "barrieres-fixes-en-7-tubes-h-120-cm-365-cm-0",
            label: "7 tubes fixes — 365 cm",
            article: "7 tubes fixes",
            reference: "365 cm",
            prixUnitaireHTVA: 133.53,
            disponibilite: "En stock",
            details: {},
          },
          {
            id: "barrieres-fixes-en-7-tubes-h-120-cm-460-cm-1",
            label: "7 tubes fixes — 460 cm",
            article: "7 tubes fixes",
            reference: "460 cm",
            prixUnitaireHTVA: 285,
            disponibilite: "Sur commande",
            details: {},
          },
          {
            id: "barrieres-fixes-en-7-tubes-h-120-cm-600-cm-2",
            label: "7 tubes fixes — 600 cm",
            article: "7 tubes fixes",
            reference: "600 cm",
            prixUnitaireHTVA: 340,
            disponibilite: "Sur commande",
            details: {},
          },
        ],
      },
      {
        id: "poteaux-galvanises-pour-barrieres",
        title: "Poteaux galvanisés pour barrières",
        parent: "barrieres-galvanisees",
        parentTitle: "Barrières galvanisées",
        format: "poteaux_barriere",
        dualPricing: false,
        notes: [],
        products: [
          {
            id: "poteaux-galvanises-pour-barrieres-barrieres-h120-cm-0",
            label: "Poteaux barrières galvanisées — Support pour barrières H120 cm",
            article: "Poteaux barrières galvanisées",
            reference: "Support pour barrières H120 cm",
            prixUnitaireHTVA: 98.83,
            disponibilite: "En stock",
            details: { modele: "Support" },
          },
          {
            id: "poteaux-galvanises-pour-barrieres-barrieres-h120-cm-1",
            label: "Poteaux barrières galvanisées — Récepteur pour barrières H120 cm",
            article: "Poteaux barrières galvanisées",
            reference: "Récepteur pour barrières H120 cm",
            prixUnitaireHTVA: 81.58,
            disponibilite: "En stock",
            details: { modele: "Récepteur" },
          },
        ],
      },
      {
        id: "passage-canadien",
        title: "Passage canadien",
        parent: "barrieres-galvanisees",
        parentTitle: "Barrières galvanisées",
        format: "passage_canadien",
        dualPricing: false,
        notes: [],
        products: [
          {
            id: "passage-canadien-3-65-m-x-2-8-m-0",
            label: "Passages canadiens poids lourds — 3,65 m x 2,8 m",
            article: "Passages canadiens poids lourds",
            reference: "",
            prixUnitaireHTVA: 2150,
            disponibilite: "En stock",
            details: { taille: "3,65 m x 2,8 m" },
          },
        ],
      },
      {
        id: "fabrication-sur-mesure-barrieres-galvanisees",
        title: "Barrières et ouvrages galvanisés sur mesure",
        parent: "barrieres-galvanisees",
        parentTitle: "Barrières galvanisées",
        format: "standard_note",
        dualPricing: false,
        notes: [],
        products: [
          {
            id: "fabrication-sur-mesure-barrieres-galvanisees-sur-mesure-0",
            label: "Fabrication sur mesure — Barrières et ouvrages galvanisés",
            article: "Fabrication sur mesure",
            reference: "Sur mesure",
            prixUnitaireHTVA: "À convenir",
            disponibilite: "Sur commande",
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

describe("admin des barrières métal", () => {
  it("utilise l'écran dédié sans conditionnement pour toute la famille", () => {
    expect(isMetalBarrierCategoryId("barrieres-fixes-en-7-tubes-h-120-cm")).toBe(true);
    expect(isMetalBarrierCategoryId("passage-canadien")).toBe(true);
    expect(usesDedicatedArticleAdmin("barrieres-demi-grillagees-h-120-cm", "standard_note")).toBe(true);
    expect(usesSimpleArticleAdmin("barrieres-demi-grillagees-h-120-cm", "standard_note")).toBe(true);
    expect(usesSimpleArticleAdmin("poteaux-galvanises-pour-barrieres", "poteaux_barriere")).toBe(true);
    expect(usesSimpleArticleAdmin("outillage-et-accessoires-clotures", "outillage")).toBe(false);
    expect(canReorderProducts("ganivelles-en-robiniers-faux-acacia", "standard_note")).toBe(false);
  });

  it("ajoute une barrière sans cloner le modèle, y compris À convenir", () => {
    const source = metalBarrierCatalog();
    applyArticleAdditions(source, [
      {
        categoryId: "barrieres-fixes-en-7-tubes-h-120-cm",
        article: "7 tubes fixes",
        reference: "500 cm",
        prixUnitaireHTVA: 310,
        disponibilite: "Sur commande",
      },
      {
        categoryId: "fabrication-sur-mesure-barrieres-galvanisees",
        article: "Fabrication sur mesure",
        reference: "Portail spécial",
        prixUnitaireHTVA: "À convenir",
        disponibilite: "Sur commande",
      },
    ]);
    expect(source.categories[0].products.at(-1)).toMatchObject({
      reference: "500 cm",
      prixUnitaireHTVA: 310,
      disponibilite: "Sur commande",
      details: {},
    });
    expect(source.categories[3].products.at(-1)).toMatchObject({
      reference: "Portail spécial",
      prixUnitaireHTVA: "À convenir",
      details: {},
    });
  });

  it("déduit le modèle d'un poteau et la taille d'un passage", () => {
    const source = metalBarrierCatalog();
    applyArticleAdditions(source, [
      {
        categoryId: "poteaux-galvanises-pour-barrieres",
        article: "Poteaux barrières galvanisées",
        reference: "Support pour barrières H200 cm",
        prixUnitaireHTVA: 160,
      },
      {
        categoryId: "passage-canadien",
        article: "Passages canadiens poids lourds",
        reference: "4 m x 3 m",
        prixUnitaireHTVA: 2400,
      },
    ]);
    expect(source.categories[1].products.at(-1)?.details).toEqual({ modele: "Support" });
    expect(source.categories[2].products.at(-1)).toMatchObject({
      reference: "4 m x 3 m",
      details: { taille: "4 m x 3 m" },
    });
  });

  it("enregistre l'ordre et l'affiche dans le catalogue", () => {
    const catalog = metalBarrierCatalog();
    applyProductOrders(catalog, [
      {
        categoryId: "barrieres-fixes-en-7-tubes-h-120-cm",
        items: [
          { productId: "barrieres-fixes-en-7-tubes-h-120-cm-600-cm-2" },
          { productId: "barrieres-fixes-en-7-tubes-h-120-cm-365-cm-0" },
          { productId: "barrieres-fixes-en-7-tubes-h-120-cm-460-cm-1" },
        ],
      },
    ]);
    expect(catalog.categories[0].products.map((item) => item.reference)).toEqual(["600 cm", "365 cm", "460 cm"]);
    const group = groupCategoryProducts(catalog.categories[0])[0];
    const axes = getVariantAxesForGroup(group.variants, "standard_note");
    expect(
      getAxisOptions(
        group.variants,
        axes,
        "reference",
        {},
        "standard_note",
        "barrieres-fixes-en-7-tubes-h-120-cm",
      ),
    ).toEqual(["600 cm", "365 cm", "460 cm"]);
  });

  it("refuse de réordonner une autre gamme standard_note", () => {
    expect(() =>
      applyProductOrders(metalBarrierCatalog(), [
        {
          categoryId: "ganivelles-en-robiniers-faux-acacia",
          items: [{ productId: "ganivelle-120" }],
        },
      ]),
    ).toThrow(/barrières métal/);
  });

  it("accepte une publication qui ne change que l'ordre des barrières", () => {
    const next = applyCatalogPatch(
      metalBarrierCatalog(),
      [],
      [],
      [],
      [],
      [],
      [
        {
          categoryId: "barrieres-fixes-en-7-tubes-h-120-cm",
          items: [
            { productId: "barrieres-fixes-en-7-tubes-h-120-cm-600-cm-2" },
            { article: "7 tubes fixes", reference: "500 cm" },
          ],
        },
      ],
    );
    expect(next.categories[0].products[0]?.reference).toBe("600 cm");
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        productOrders: [
          {
            categoryId: "barrieres-fixes-en-7-tubes-h-120-cm",
            items: [{ productId: "barrieres-fixes-en-7-tubes-h-120-cm-365-cm-0" }],
          },
        ],
      }).success,
    ).toBe(true);
  });

  it("crée une galerie vide pour une nouvelle barrière et conserve les photos au renommage", () => {
    const catalog = metalBarrierCatalog();
    applyArticleAdditions(catalog, [
      {
        categoryId: "barrieres-fixes-en-7-tubes-h-120-cm",
        article: "7 tubes fixes",
        reference: "500 cm",
        prixUnitaireHTVA: 310,
      },
    ]);
    registerCatalogSelectionGalleries(catalog);
    const created = catalog.categories[0].products.at(-1)!;
    const galleryId = "barrieres-fixes-en-7-tubes-h-120-cm::500 cm";
    expect(galleryCanonicalSrcs(galleryId)).toEqual([]);
    expect(
      listAdminGalleries(savedImageLibrary(), [
        { categoryId: "barrieres-fixes-en-7-tubes-h-120-cm", reference: "500 cm" },
      ]).some((gallery) => gallery.id === galleryId),
    ).toBe(true);

    const renamed = applyPricePatch(catalog, [
      {
        productId: created.id,
        label: "7 tubes fixes — 5 m",
        reference: "5 m",
        prixUnitaireHTVA: 310,
      },
    ]);
    expect(product(renamed, created.id).photoKey).toBe("500 cm");
    expect(product(renamed, created.id).reference).toBe("5 m");
  });

  it("crée une galerie dédiée pour un nouveau poteau, sans reprendre les photos Support", () => {
    const catalog = metalBarrierCatalog();
    applyArticleAdditions(catalog, [
      {
        categoryId: "poteaux-galvanises-pour-barrieres",
        article: "Poteaux barrières galvanisées",
        reference: "Support pour barrières H200 cm",
        prixUnitaireHTVA: 160,
      },
    ]);
    registerCatalogSelectionGalleries(catalog);
    const created = catalog.categories[1].products.at(-1)!;
    expect(created.details?.modele).toBe("Support");
    expect(galleryCanonicalSrcs("poteaux-galvanises-pour-barrieres::Support pour barrières H200 cm")).toEqual([]);
    const images = getCategoryImagesForSelection("poteaux-galvanises-pour-barrieres", {
      reference: "Support pour barrières H200 cm",
      modele: "Support",
    });
    expect(images[0]?.src).toBeNull();
  });

  it("refuse un poteau sans préfixe Support ou Récepteur", () => {
    const catalog = metalBarrierCatalog();
    expect(() =>
      applyArticleAdditions(catalog, [
        {
          categoryId: "poteaux-galvanises-pour-barrieres",
          article: "Poteaux barrières galvanisées",
          reference: "Poteau spécial H200",
          prixUnitaireHTVA: 160,
        },
      ]),
    ).toThrow(/Support ou Récepteur/);
  });

  it("met à jour le modèle d'un poteau au renommage", () => {
    const catalog = metalBarrierCatalog();
    const next = applyPricePatch(catalog, [
      {
        productId: "poteaux-galvanises-pour-barrieres-barrieres-h120-cm-0",
        label: "Poteaux barrières galvanisées — Récepteur pour barrières H120 cm bis",
        reference: "Récepteur pour barrières H120 cm bis",
        prixUnitaireHTVA: 98.83,
      },
    ]);
    expect(product(next, "poteaux-galvanises-pour-barrieres-barrieres-h120-cm-0").details?.modele).toBe(
      "Récepteur",
    );
  });

  it("synchronise la taille du passage canadien et refuse un doublon", () => {
    const catalog = metalBarrierCatalog();
    const renamed = applyPricePatch(catalog, [
      {
        productId: "passage-canadien-3-65-m-x-2-8-m-0",
        label: "Passages canadiens poids lourds — 4 m x 3 m",
        reference: "4 m x 3 m",
        prixUnitaireHTVA: 2150,
      },
    ]);
    const passage = product(renamed, "passage-canadien-3-65-m-x-2-8-m-0");
    expect(passage.reference).toBe("4 m x 3 m");
    expect(passage.details?.taille).toBe("4 m x 3 m");
    expect(passage.photoKey).toBe("3,65 m x 2,8 m");
    expect(getProductDetailRows(passage).some((row) => row.value === "3,65 m x 2,8 m")).toBe(false);

    expect(() =>
      applyArticleAdditions(catalog, [
        {
          categoryId: "passage-canadien",
          article: "Passages canadiens poids lourds",
          reference: "3,65 m x 2,8 m",
          prixUnitaireHTVA: 2150,
        },
      ]),
    ).toThrow(/existe déjà/);
  });

  it("garde les photos du passage canadien et des poteaux", () => {
    const passage = getCategoryImagesForSelection("passage-canadien", { taille: "3,65 m x 2,8 m" });
    expect(passage[0]?.src).toContain("/passages-canadiens/");

    const support = getCategoryImagesForSelection("poteaux-galvanises-pour-barrieres", {
      reference: "Support pour barrières H120 cm",
      modele: "Support",
    });
    expect(support[0]?.src).toContain("/poteaux-galvanises/supports/");
  });
});
