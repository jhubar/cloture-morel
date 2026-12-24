import { describe, expect, it } from "vitest";

import { applyArticleAdditions, prepareArticleAddition } from "@/lib/admin/article-additions";
import { applyCatalogPatch } from "@/lib/admin/dimensions";
import { applyImageOrders } from "@/lib/admin/images";
import {
  applyProductOrders,
  existingOutillageGalleryId,
  moveFamilyOrder,
  moveItemInFamily,
  movePendingGalleryOrders,
  outillageGalleryId,
  pendingOutillagePublishError,
  prepareOutillageArticleAddition,
  readOutillagePackaging,
} from "@/lib/admin/outillage";
import { getAxisOptions, getVariantAxesForGroup, groupCategoryProducts } from "@/lib/product-variants";
import { applyPricePatch, evaluateDraft, normalizeAvailability } from "@/lib/admin/prices";
import {
  galleryCanonicalSrcs,
  listAdminGalleries,
  registerCatalogSelectionGalleries,
} from "@/lib/assets";
import { getProductConditionnement } from "@/lib/product-display";
import { getProductPricing } from "@/lib/pricing";
import { EMPTY_IMAGE_LIBRARY, savedImageLibrary } from "@/lib/image-order";
import { publishPricesSchema } from "@/lib/validation";
import type { Catalog, Product } from "@/lib/types";

function outillageCatalog(): Catalog {
  return {
    generatedAt: "2026-01-01T00:00:00.000Z",
    source: "test",
    currency: "EUR",
    taxNote: "Tous les prix sont HTVA",
    categories: [
      {
        id: "outillage-et-accessoires-clotures",
        title: "Outillage et accessoires clôtures",
        parent: null,
        parentTitle: null,
        format: "outillage",
        dualPricing: false,
        notes: [],
        products: [
          {
            id: "outillage-pince",
            label: "Gripple — Pince de tension métallique",
            article: "Gripple",
            reference: "Pince de tension métallique",
            prixUnitaireHTVA: 165.55,
            disponibilite: "En stock",
            details: {},
          },
          {
            id: "outillage-gripple",
            label: "Gripple — Gripple plus médium",
            article: "Gripple",
            reference: "Gripple plus médium",
            prixUnitaireHTVA: 18.8,
            disponibilite: "En stock",
            details: { quantite_pack: "20", quantite_carton: "200" },
          },
          {
            id: "outillage-clames",
            label: "Clameuse — Clames Senco 33 mm",
            article: "Clameuse",
            reference: "Clames Senco 33 mm",
            photoKey: "Clames 33 mm",
            prixUnitaireHTVA: 147,
            disponibilite: "Sur commande",
            details: {
              conditionnement: "1 seau de 2700 clames",
              note: "Recommandées pour les bois durs (acacia).",
            },
          },
          {
            id: "outillage-consommable",
            label: "Clameuse — Consommable ST 315I",
            article: "Clameuse",
            reference: "Consommable ST 315I",
            prixUnitaireHTVA: 159,
            disponibilite: "En stock",
            details: { quantite_pack: "1800 clames + 3 cartouches de gaz" },
          },
        ],
      },
      {
        id: "quincailleries",
        title: "Quincailleries",
        parent: null,
        parentTitle: null,
        format: "quincaillerie_simple",
        dualPricing: false,
        notes: [],
        products: [
          {
            id: "quincailleries-paire-de-gonds-0",
            label: "Quincailleries — Paire de gonds",
            article: "Quincailleries",
            reference: "Paire de gonds",
            prixUnitaireHTVA: 24.32,
            disponibilite: null,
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

describe("ajout d'un article outillage", () => {
  it("prépare un article à l'unité avec conditionnement, sans préremplir Gripple", () => {
    expect(
      prepareOutillageArticleAddition(
        {
          article: "Clameuse",
          reference: "Agrafeuse test",
          mode: "amount",
          amount: "89,00",
          availability: "En stock",
          packagingMode: "unit",
          conditionnement: "Par pièce",
          contenu: "",
          piecesParSachet: "",
          piecesParCarton: "",
          note: "",
        },
        [{ article: "Gripple", reference: "Pince de tension métallique" }],
      ),
    ).toMatchObject({
      article: "Clameuse",
      reference: "Agrafeuse test",
      prixUnitaireHTVA: 89,
      packagingMode: "unit",
      conditionnement: "Par pièce",
    });
  });

  it("ajoute un article à l'unité sans copier la pince ni le Gripple", () => {
    const source = outillageCatalog();
    applyArticleAdditions(source, [
      {
        categoryId: "outillage-et-accessoires-clotures",
        article: "Gripple",
        reference: "Gripple small",
        prixUnitaireHTVA: 12.5,
        packagingMode: "unit",
        conditionnement: "Vendu à l'unité",
        disponibilite: "Sur commande",
      },
    ]);
    const created = source.categories[0].products.at(-1);
    expect(created).toMatchObject({
      article: "Gripple",
      reference: "Gripple small",
      prixUnitaireHTVA: 12.5,
      disponibilite: "Sur commande",
      details: { conditionnement: "Vendu à l'unité" },
    });
    expect(created?.details?.quantite_pack).toBeUndefined();
    expect(created?.photoKey).toBeUndefined();
    expect(getProductPricing(created!).isPack).toBe(false);
  });

  it("ajoute un article sachet/carton et un article Sur demande", () => {
    const source = outillageCatalog();
    applyArticleAdditions(source, [
      {
        categoryId: "outillage-et-accessoires-clotures",
        article: "Gripple",
        reference: "Gripple large",
        prixUnitaireHTVA: 22,
        packagingMode: "pack",
        quantitePack: 25,
        quantiteCarton: 250,
      },
      {
        categoryId: "outillage-et-accessoires-clotures",
        article: "Nouvelle famille",
        reference: "Outil spécial",
        prixUnitaireHTVA: "Sur demande",
        packagingMode: "unit",
        disponibilite: "Sur commande",
      },
    ]);
    const pack = source.categories[0].products.find((item) => item.reference === "Gripple large");
    const request = source.categories[0].products.find((item) => item.reference === "Outil spécial");
    expect(pack?.details).toMatchObject({ quantite_pack: "25", quantite_carton: "250" });
    expect(getProductPricing(pack!).isPack).toBe(true);
    expect(request?.prixUnitaireHTVA).toBe("Sur demande");
    expect(request?.details?.quantite_pack).toBeUndefined();
  });

  it("laisse les autres gammes cloner le modèle", () => {
    const source = outillageCatalog();
    applyArticleAdditions(source, [
      {
        categoryId: "quincailleries",
        article: "Quincailleries",
        reference: "Levier de fermeture",
        prixUnitaireHTVA: 23.84,
      },
    ]);
    expect(source.categories[1].products[1]).toMatchObject({
      reference: "Levier de fermeture",
      prixUnitaireHTVA: 23.84,
    });
    expect(() =>
      applyArticleAdditions(outillageCatalog(), [
        {
          categoryId: "quincailleries",
          article: "Quincailleries",
          reference: "Autre levier",
          prixUnitaireHTVA: "Sur demande",
        },
      ]),
    ).toThrow(/prix/i);
    expect(
      prepareArticleAddition(
        { article: "Quincailleries", reference: "Levier", amount: "10,00" },
        [],
        false,
      ).prixUnitaireHTVA,
    ).toBe(10);
  });
});

describe("édition du conditionnement outillage", () => {
  it("passe une pince à l'unité en sachet/carton puis revient à l'unité", () => {
    const packed = applyPricePatch(outillageCatalog(), [
      {
        productId: "outillage-pince",
        label: "Gripple — Pince de tension métallique",
        prixUnitaireHTVA: 165.55,
        packagingMode: "pack",
        quantitePack: 10,
        quantiteCarton: 80,
      },
    ]);
    expect(product(packed, "outillage-pince").details).toMatchObject({
      quantite_pack: "10",
      quantite_carton: "80",
    });
    expect(getProductPricing(product(packed, "outillage-pince")).isPack).toBe(true);

    const unit = applyPricePatch(packed, [
      {
        productId: "outillage-pince",
        label: "Gripple — Pince de tension métallique",
        prixUnitaireHTVA: 165.55,
        packagingMode: "unit",
        conditionnement: "Vendu à l'unité",
      },
    ]);
    expect(product(unit, "outillage-pince").details?.quantite_pack).toBeUndefined();
    expect(product(unit, "outillage-pince").details?.quantite_carton).toBeUndefined();
    expect(product(unit, "outillage-pince").details?.conditionnement).toBe("Vendu à l'unité");
    expect(getProductPricing(product(unit, "outillage-pince")).isPack).toBe(false);
  });

  it("édite le texte de conditionnement et le contenu du consommable", () => {
    const next = applyPricePatch(outillageCatalog(), [
      {
        productId: "outillage-clames",
        label: "Clameuse — Clames Senco 33 mm",
        prixUnitaireHTVA: 147,
        packagingMode: "unit",
        conditionnement: "1 seau de 2500 clames",
        note: "Bois durs.",
      },
      {
        productId: "outillage-consommable",
        label: "Clameuse — Consommable ST 315I",
        prixUnitaireHTVA: 159,
        packagingMode: "descriptive",
        contenu: "1800 clames + 3 cartouches",
      },
    ]);
    expect(product(next, "outillage-clames").details?.conditionnement).toBe("1 seau de 2500 clames");
    expect(product(next, "outillage-clames").details?.note).toBe("Bois durs.");
    expect(product(next, "outillage-consommable").details?.conditionnement).toBe("1800 clames + 3 cartouches");
    expect(product(next, "outillage-consommable").details?.quantite_pack).toBeUndefined();
    expect(getProductConditionnement(product(next, "outillage-consommable"))).toBe("1800 clames + 3 cartouches");
  });

  it("affiche encore le contenu descriptif déjà stocké dans quantite_pack", () => {
    const consommable = product(outillageCatalog(), "outillage-consommable");
    expect(readOutillagePackaging(consommable.details).mode).toBe("descriptive");
    expect(getProductConditionnement(consommable)).toBe("1800 clames + 3 cartouches de gaz");
    expect(getProductPricing(consommable).isPack).toBe(false);
    expect(getProductPricing(product(outillageCatalog(), "outillage-gripple")).isPack).toBe(true);
  });

  it("retient un changement de conditionnement dans le brouillon", () => {
    const result = evaluateDraft(
      {
        id: "outillage-pince",
        label: "Gripple — Pince de tension métallique",
        reference: "Pince de tension métallique",
        quantitePack: null,
        quantiteCarton: null,
        prixUnitaireHTVA: 165.55,
        truckEnabled: false,
        prixCamionCompletHTVA: null,
        format: "outillage",
        conditionnement: null,
        note: null,
      },
      {
        label: "Gripple — Pince de tension métallique",
        dimension: "Pince de tension métallique",
        mode: "amount",
        amount: "165,55",
        truck: "",
        packagingMode: "pack",
        quantity: "12",
        carton: "96",
        conditionnement: "",
        contenu: "",
        note: "",
      },
    );
    expect(result.error).toBeNull();
    expect(result.change?.packagingMode).toBe("pack");
    expect(result.change?.quantitePack).toBe(12);
    expect(result.change?.quantiteCarton).toBe(96);
  });
});

describe("photos d'un nouvel article outillage", () => {
  it("crée une galerie vide et accepte des photos avec l'article", () => {
    const galleryKey = "Agrafeuse test";
    const galleryId = `outillage-et-accessoires-clotures::${galleryKey}`;
    expect(galleryCanonicalSrcs(galleryId)).toBeNull();
    expect(() =>
      applyImageOrders(EMPTY_IMAGE_LIBRARY, [
        {
          id: galleryId,
          srcs: ["/images/admin/outillage-et-accessoires-clotures-agrafeuse-test/photo.jpg"],
          added: [
            {
              src: "/images/admin/outillage-et-accessoires-clotures-agrafeuse-test/photo.jpg",
              alt: "Agrafeuse test",
            },
          ],
        },
      ]),
    ).toThrow(/inconnue/i);

    const next = applyCatalogPatch(
      outillageCatalog(),
      [],
      [],
      [],
      [
        {
          categoryId: "outillage-et-accessoires-clotures",
          article: "Clameuse",
          reference: galleryKey,
          prixUnitaireHTVA: 40,
          packagingMode: "unit",
        },
      ],
    );
    expect(next.categories[0].products.some((item) => item.reference === galleryKey)).toBe(true);
    registerCatalogSelectionGalleries(next);
    expect(galleryCanonicalSrcs(galleryId)).toEqual([]);

    const uploaded = "/images/admin/outillage-et-accessoires-clotures-agrafeuse-test/photo.jpg";
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      {
        id: galleryId,
        srcs: [uploaded],
        added: [{ src: uploaded, alt: "Agrafeuse test" }],
      },
    ]);
    expect(library.added[galleryId]).toEqual([{ src: uploaded, alt: "Agrafeuse test" }]);
  });

  it("garde photoKey, les galeries vides et la liste admin", () => {
    const galleries = listAdminGalleries(savedImageLibrary(), [
      {
        categoryId: "outillage-et-accessoires-clotures",
        reference: "Clames Senco 33 mm",
        photoKey: "Clames 33 mm",
      },
    ]);
    expect(galleries.some((gallery) => gallery.id === "outillage-et-accessoires-clotures::Clames 33 mm")).toBe(true);
    expect(galleryCanonicalSrcs("barrieres-demi-grillagees-h-120-cm::600 cm")).toEqual([]);
  });

  it("accepte une publication avec article Sur demande et photos", () => {
    const parsed = publishPricesSchema.safeParse({
      baseSha: "abc",
      changes: [],
      articles: [
        {
          categoryId: "outillage-et-accessoires-clotures",
          article: "Clameuse",
          reference: "Agrafeuse test",
          prixUnitaireHTVA: "Sur demande",
          packagingMode: "unit",
          disponibilite: "Sur commande",
        },
      ],
      imageOrders: [
        {
          id: "outillage-et-accessoires-clotures::Agrafeuse test",
          srcs: ["/images/admin/outillage-et-accessoires-clotures-agrafeuse-test/photo.jpg"],
          added: [
            {
              src: "/images/admin/outillage-et-accessoires-clotures-agrafeuse-test/photo.jpg",
              alt: "Agrafeuse test",
            },
          ],
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("garde la galerie d'un article existant sur l'identité enregistrée, même sans photoKey", () => {
    const row = { reference: "Gripple plus médium", photoKey: null };
    expect(existingOutillageGalleryId("outillage-et-accessoires-clotures", row)).toBe(
      "outillage-et-accessoires-clotures::Gripple plus médium",
    );
    expect(outillageGalleryId("outillage-et-accessoires-clotures", "Gripple plus large")).not.toBe(
      existingOutillageGalleryId("outillage-et-accessoires-clotures", row),
    );
  });

  it("déplace les photos d'un article en attente quand la référence change", () => {
    const previous = "Agrafeuse test";
    const nextReference = "Agrafeuse chantier";
    const photo = "/images/admin/outillage-et-accessoires-clotures-agrafeuse-test/photo.jpg";
    const moved = movePendingGalleryOrders(
      { [outillageGalleryId("outillage-et-accessoires-clotures", previous)]: [photo] },
      "outillage-et-accessoires-clotures",
      previous,
      nextReference,
    );
    expect(moved[outillageGalleryId("outillage-et-accessoires-clotures", nextReference)]).toEqual([photo]);
    expect(moved[outillageGalleryId("outillage-et-accessoires-clotures", previous)]).toBeUndefined();
  });

  it("enregistre la galerie d'un article absent du catalogue local avant de la lister", () => {
    const reference = "Article publié hors catalogue local";
    const galleryId = `outillage-et-accessoires-clotures::${reference}`;
    expect(galleryCanonicalSrcs(galleryId)).toBeNull();
    const catalog = outillageCatalog();
    catalog.categories[0].products.push({
      id: "outillage-hors-catalogue-local",
      label: `Clameuse — ${reference}`,
      article: "Clameuse",
      reference,
      prixUnitaireHTVA: 10,
      disponibilite: "En stock",
      details: {},
    });
    registerCatalogSelectionGalleries(catalog);
    expect(galleryCanonicalSrcs(galleryId)).toEqual([]);
    expect(
      listAdminGalleries(savedImageLibrary(), [
        { categoryId: "outillage-et-accessoires-clotures", reference },
      ]).some((gallery) => gallery.id === galleryId),
    ).toBe(true);
  });
});

describe("publication d'un article outillage en attente", () => {
  it("refuse un article incomplet avant publication", () => {
    expect(
      pendingOutillagePublishError({
        article: "Gripple",
        reference: "Gripple chantier",
        prixUnitaireHTVA: 12,
        packagingMode: "pack",
      }),
    ).toMatch(/sachet/i);
    expect(
      pendingOutillagePublishError({
        article: "Clameuse",
        reference: "Lot test",
        prixUnitaireHTVA: 20,
        packagingMode: "descriptive",
        contenu: "",
      }),
    ).toMatch(/contenu/i);
    expect(
      pendingOutillagePublishError({
        article: "Gripple",
        reference: "Sans prix",
        prixUnitaireHTVA: 0,
        packagingMode: "unit",
      }),
    ).toMatch(/prix/i);
    expect(() =>
      prepareOutillageArticleAddition(
        {
          article: "A".repeat(120),
          reference: "B".repeat(50),
          mode: "amount",
          amount: "10,00",
          availability: "En stock",
          packagingMode: "unit",
          conditionnement: "",
          contenu: "",
          piecesParSachet: "",
          piecesParCarton: "",
          note: "",
        },
        [],
      ),
    ).toThrow(/intitulé/i);
  });

  it("publie une disponibilité vide comme non indiquée", () => {
    expect(normalizeAvailability("")).toBeNull();
    expect(
      pendingOutillagePublishError({
        article: "Gripple",
        reference: "Gripple small",
        prixUnitaireHTVA: 12.5,
        packagingMode: "unit",
        disponibilite: "",
      }),
    ).toBeNull();
    const parsed = publishPricesSchema.safeParse({
      baseSha: "abc",
      changes: [],
      articles: [
        {
          categoryId: "outillage-et-accessoires-clotures",
          article: "Gripple",
          reference: "Gripple small",
          prixUnitaireHTVA: 12.5,
          packagingMode: "unit",
          disponibilite: null,
        },
      ],
    });
    expect(parsed.success).toBe(true);
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        articles: [
          {
            categoryId: "outillage-et-accessoires-clotures",
            article: "Gripple",
            reference: "Gripple small",
            prixUnitaireHTVA: 12.5,
            packagingMode: "unit",
            disponibilite: "",
          },
        ],
      }).success,
    ).toBe(false);
  });
});

describe("stockage du consommable ST 315I", () => {
  it("ne réécrit pas quantite_pack lors d'une sauvegarde de note ou de prix", () => {
    const priced = applyPricePatch(outillageCatalog(), [
      {
        productId: "outillage-consommable",
        label: "Clameuse — Consommable ST 315I",
        prixUnitaireHTVA: 165,
      },
    ]);
    expect(product(priced, "outillage-consommable").details?.quantite_pack).toBe(
      "1800 clames + 3 cartouches de gaz",
    );
    expect(product(priced, "outillage-consommable").details?.conditionnement).toBeUndefined();

    const noted = applyPricePatch(outillageCatalog(), [
      {
        productId: "outillage-consommable",
        label: "Clameuse — Consommable ST 315I",
        prixUnitaireHTVA: 159,
        packagingMode: "descriptive",
        contenu: "1800 clames + 3 cartouches de gaz",
        note: "Lot atelier.",
      },
    ]);
    expect(product(noted, "outillage-consommable").details?.quantite_pack).toBe(
      "1800 clames + 3 cartouches de gaz",
    );
    expect(product(noted, "outillage-consommable").details?.conditionnement).toBeUndefined();
    expect(product(noted, "outillage-consommable").details?.note).toBe("Lot atelier.");
  });
});

describe("ordre des articles outillage", () => {
  it("déplace une famille et un modèle, puis enregistre l'ordre dans le catalogue", () => {
    const familyOf = (key: string) => (key.startsWith("gripple") ? "Gripple" : "Clameuse");
    const movedFamily = moveFamilyOrder(
      ["clame-stockade", "clame-pack", "gripple-medium", "gripple-pince"],
      familyOf,
      "Gripple",
      -1,
    );
    expect(movedFamily).toEqual(["gripple-medium", "gripple-pince", "clame-stockade", "clame-pack"]);
    expect(moveItemInFamily(movedFamily, familyOf, "gripple-pince", -1)).toEqual([
      "gripple-pince",
      "gripple-medium",
      "clame-stockade",
      "clame-pack",
    ]);

    const catalog = outillageCatalog();
    applyProductOrders(catalog, [
      {
        categoryId: "outillage-et-accessoires-clotures",
        items: [
          { productId: "outillage-gripple" },
          { productId: "outillage-pince" },
          { productId: "outillage-consommable" },
          { productId: "outillage-clames" },
        ],
      },
    ]);
    expect(catalog.categories[0].products.map((item) => item.id)).toEqual([
      "outillage-gripple",
      "outillage-pince",
      "outillage-consommable",
      "outillage-clames",
    ]);
    expect(groupCategoryProducts(catalog.categories[0]).map((group) => group.article)).toEqual(["Gripple", "Clameuse"]);
  });

  it("affiche les modèles outillage dans l'ordre du catalogue", () => {
    const catalog = outillageCatalog();
    applyProductOrders(catalog, [
      {
        categoryId: "outillage-et-accessoires-clotures",
        items: [{ productId: "outillage-pince" }, { productId: "outillage-gripple" }],
      },
    ]);
    const gripple = groupCategoryProducts(catalog.categories[0]).find((group) => group.article === "Gripple");
    expect(gripple).toBeTruthy();
    const axes = getVariantAxesForGroup(gripple!.variants, "outillage");
    expect(getAxisOptions(gripple!.variants, axes, "reference", {}, "outillage")).toEqual([
      "Pince de tension métallique",
      "Gripple plus médium",
    ]);
  });

  it("accepte une publication qui ne change que l'ordre", () => {
    const next = applyCatalogPatch(
      outillageCatalog(),
      [],
      [],
      [],
      [],
      [],
      [
        {
          categoryId: "outillage-et-accessoires-clotures",
          items: [{ productId: "outillage-gripple" }, { productId: "outillage-pince" }],
        },
      ],
    );
    expect(next.categories[0].products[0]?.id).toBe("outillage-gripple");
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        productOrders: [
          {
            categoryId: "outillage-et-accessoires-clotures",
            items: [{ productId: "outillage-gripple" }, { article: "Clameuse", reference: "Agrafeuse test" }],
          },
        ],
      }).success,
    ).toBe(true);
  });
});
