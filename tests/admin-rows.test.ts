import { describe, expect, it } from "vitest";

import { initialDraft } from "@/lib/admin/drafts";
import { applyImageOrders } from "@/lib/admin/images";
import { applyCatalogPatch } from "@/lib/admin/dimensions";
import { applyPricePatch, evaluateDraft } from "@/lib/admin/prices";
import {
  adminCategoryOptionLabel,
  adminIdentityFieldLabel,
  adminShowsFallbackTaille,
  displayAdminIdentity,
  equestreDetailsLine,
  rowSelectionGalleryKeys,
  selectionGalleryId,
  toAdminCategories,
  toAdminRows,
  usefulCatalogSize,
} from "@/lib/admin/rows";
import { getCatalog } from "@/lib/catalog";
import { EMPTY_EQUESTRE_FILE } from "@/lib/equestre-config";
import { EQUESTRE_ESSENCES, getPostOptions } from "@/lib/equestre-builder";
import { isPiquetRoundVariant } from "@/lib/piquet-dimensions";
import { galleryCanonicalSrcs, registerSelectionGallery } from "@/lib/assets";
import { EMPTY_IMAGE_LIBRARY } from "@/lib/image-order";
import type { Catalog } from "@/lib/types";

function catalog(): Catalog {
  return {
    generatedAt: "2026-01-01T00:00:00.000Z",
    source: "test",
    currency: "EUR",
    taxNote: "Tous les prix sont HTVA",
    categories: [
      {
        id: "passage-canadien",
        title: "Passage canadien",
        parent: null,
        parentTitle: null,
        format: "passage_canadien",
        dualPricing: false,
        notes: [],
        products: [
          {
            id: "passage-canadien-3-65-m-x-2-8-m-0",
            label: "Passages canadiens poids lourds — 3,65 m x 2,8 m",
            article: "Passages canadiens poids lourds",
            reference: null as unknown as string,
            prixUnitaireHTVA: 2150,
            disponibilite: "En stock",
            details: { taille: "3,65 m x 2,8 m" },
          },
        ],
      },
      {
        id: "grillage-a-mailles-progressives",
        title: "Grillage à mailles progressives",
        parent: null,
        parentTitle: null,
        format: "grillage",
        dualPricing: false,
        notes: [],
        products: [
          {
            id: "grillage-a-mailles-progressives-8-80-15-0",
            label: "Grillage — 8/80/15",
            article: "Grillage",
            reference: "8/80/15",
            prixUnitaireHTVA: 175,
            disponibilite: "En stock",
            details: { metres_par_rlx: "100 mètres" },
          },
        ],
      },
      {
        id: "piquets-en-robiniers-faux-acacia-ronds",
        title: "Piquets en robiniers faux acacia ronds",
        parent: null,
        parentTitle: null,
        format: "palette",
        dualPricing: true,
        notes: [],
        products: [
          {
            id: "piquets-en-robiniers-faux-acacia-ronds-160-cm-diametre-8-10-cm-0",
            label: "Piquets en robiniers faux acacia — 160 cm diamètre 8/10 cm",
            article: "Piquets en robiniers faux acacia",
            reference: "160 cm diamètre 8/10 cm",
            prixUnitaireHTVA: 5.29,
            disponibilite: "Sur commande",
            details: { nombre_par_palette: "100" },
            prixCamionCompletHTVA: 4.9,
          },
        ],
      },
      {
        id: "barrieres-fixes-en-7-tubes-h-120-cm",
        title: "Barrières fixes en 7 tubes H.120 cm",
        parent: null,
        parentTitle: null,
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
        ],
      },
    ],
  };
}

describe("lignes admin génériques", () => {
  it("garde la référence vide du passage canadien et expose la taille", () => {
    const row = toAdminRows(catalog()).find((item) => item.categoryId === "passage-canadien");
    expect(row?.reference).toBe("");
    expect(row?.taille).toBe("3,65 m x 2,8 m");
    expect(displayAdminIdentity(row?.reference ?? "", row?.taille)).toBe("3,65 m x 2,8 m");
    expect(adminShowsFallbackTaille(row?.reference ?? "", row?.taille)).toBe(true);
  });

  it("n'écrit pas la taille du passage canadien dans la référence catalogue", () => {
    const row = toAdminRows(catalog()).find((item) => item.categoryId === "passage-canadien");
    expect(row).toBeDefined();
    const draft = initialDraft(row!);
    expect(draft.dimension).toBe("");
    expect(evaluateDraft(row!, draft)).toMatchObject({ dirty: false, change: null });
    expect(evaluateDraft(row!, { ...draft, dimension: row!.taille ?? "" }).change?.reference).toBe(
      "3,65 m x 2,8 m",
    );
  });

  it("n'invente pas une taille quand la référence existe déjà", () => {
    expect(usefulCatalogSize({ taille: "3,65 m x 2,8 m" })).toBe("3,65 m x 2,8 m");
    expect(displayAdminIdentity("8/80/15", "3,65 m x 2,8 m")).toBe("8/80/15");
  });

  it("nomme Dimension les formats de mesure et Référence les autres", () => {
    expect(adminIdentityFieldLabel("palette", ["160 cm diamètre 8/10 cm"])).toBe("Dimension");
    expect(adminIdentityFieldLabel("passage_canadien", [""])).toBe("Dimension");
    expect(adminIdentityFieldLabel("brandes", ["150 cm"])).toBe("Dimension");
    expect(adminIdentityFieldLabel("standard_note", ["365 cm", "460 cm"])).toBe("Dimension");
    expect(adminIdentityFieldLabel("grillage", ["8/80/15"])).toBe("Référence");
    expect(adminIdentityFieldLabel("standard_note", ["Sur mesure"])).toBe("Référence");
    expect(adminIdentityFieldLabel("poteaux_barriere", ["Support pour barrières H120 cm"])).toBe("Référence");
  });

  it("retrouve la galerie d'un article par référence, photo ou format", () => {
    expect(selectionGalleryId("grillage-a-mailles-progressives", "8/80/15")).toBe(
      "grillage-a-mailles-progressives::8/80/15",
    );
    expect(
      rowSelectionGalleryKeys({
        photoKey: null,
        reference: "H120 cm x 100 cm",
        tailleRouleau: "H.120 cm x 100 cm",
        modele: null,
      }),
    ).toEqual(["H120 cm x 100 cm", "H.120 cm x 100 cm"]);
  });

  it("prépare une galerie vide pour un nouvel article sans recopier d'autres photos", () => {
    const galleryId = "grillage-a-mailles-progressives::22/250/15";
    expect(galleryCanonicalSrcs(galleryId)).toBeNull();
    expect(registerSelectionGallery("grillage-a-mailles-progressives", "22/250/15")).toBe(true);
    expect(galleryCanonicalSrcs(galleryId)).toEqual([]);
    expect(galleryCanonicalSrcs("grillage-a-mailles-progressives::8/80/15")?.length).toBeGreaterThan(0);
    const uploaded = "/images/admin/grillage/nouveau.jpg";
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      { id: galleryId, srcs: [uploaded], added: [{ src: uploaded, alt: "Nouveau grillage" }] },
    ]);
    expect(library.added[galleryId]).toEqual([{ src: uploaded, alt: "Nouveau grillage" }]);
  });
});

const EMPTY_EQUESTRE_IDS = [
  "bois-exotique-poteaux",
  "bois-exotique-lisses-en-bois-exotique",
  "bois-exotique-lisses-en-bois-autoclavees-classe-4",
  "post-and-rail-poteaux-ronds",
] as const;

describe("admin catalogue rows", () => {
  const catalog = getCatalog();

  it("distingue les deux gammes Poteaux ronds dans le sélecteur", () => {
    const categories = toAdminCategories(catalog);
    const nobifix = categories.find((category) => category.id === "nobifix-poteaux-ronds");
    const acacia = categories.find((category) => category.id === "post-and-rail-poteaux-ronds");
    expect(nobifix?.title).toBe("Poteaux ronds");
    expect(acacia?.title).toBe("Poteaux ronds");
    expect(adminCategoryOptionLabel(nobifix!)).toBe("Poteaux ronds — Pin traité Nobifix");
    expect(adminCategoryOptionLabel(acacia!)).toBe("Poteaux ronds — Post and rail en robinier faux acacia");
    expect(adminCategoryOptionLabel(nobifix!)).not.toBe(adminCategoryOptionLabel(acacia!));
  });

  it("propose des prix Sur demande pour les gammes équestres encore vides", () => {
    const rows = toAdminRows(catalog, EMPTY_EQUESTRE_FILE);
    for (const categoryId of EMPTY_EQUESTRE_IDS) {
      const categoryRows = rows.filter((row) => row.categoryId === categoryId);
      expect(categoryRows.length, categoryId).toBeGreaterThan(0);
      expect(categoryRows.every((row) => row.prixUnitaireHTVA === "Sur demande")).toBe(true);
      expect(categoryRows.every((row) => row.subParentTitle)).toBe(true);
    }
  });

  it("conserve les prix déjà publiés des gammes équestres remplies", () => {
    const rows = toAdminRows(catalog, EMPTY_EQUESTRE_FILE);
    const nobifix = rows.filter((row) => row.categoryId === "nobifix-poteaux-ronds");
    const catalogProducts = catalog.categories.find((category) => category.id === "nobifix-poteaux-ronds")?.products ?? [];
    expect(nobifix).toHaveLength(catalogProducts.length);
    expect(nobifix[0]?.prixUnitaireHTVA).toBe(catalogProducts[0]?.prixUnitaireHTVA);
    expect(nobifix[0]?.id).toBe(catalogProducts[0]?.id);
  });

  it("affiche hauteur, tête, mortaises et section sur une ligne équestre", () => {
    const rows = toAdminRows(catalog, EMPTY_EQUESTRE_FILE);
    const post = rows.find((row) => row.categoryId === "nobifix-poteaux-carres");
    expect(equestreDetailsLine(post!)).toMatch(/Section 12 x 12 cm/);
    expect(equestreDetailsLine(post!)).toMatch(/Hauteur /);
    expect(equestreDetailsLine(post!)).toMatch(/Tête /);
    expect(equestreDetailsLine(post!)).toMatch(/mortaises/);

    const rail = rows.find((row) => row.categoryId === "post-and-rail-lisses-fendues");
    expect(equestreDetailsLine(rail!)).toMatch(/Section /);
    expect(equestreDetailsLine(rail!)).toMatch(/Longueur /);

    const piquet = {
      format: "palette",
      reference: "160 cm diamètre 10/12",
      details: { longueur: "160 cm" },
    };
    expect(equestreDetailsLine(piquet)).toBeNull();
  });
});

describe("publication des prix équestres encore absents", () => {
  it("écrit la gamme vide dans le catalogue sans inventer les autres prix", () => {
    const catalog = structuredClone(getCatalog());
    const rows = toAdminRows(catalog, EMPTY_EQUESTRE_FILE).filter(
      (row) => row.categoryId === "post-and-rail-poteaux-ronds",
    );
    expect(rows.length).toBeGreaterThan(1);
    const target = rows[0]!;

    const next = applyPricePatch(catalog, [
      {
        productId: target.id,
        label: target.label,
        prixUnitaireHTVA: 42.5,
      },
    ]);

    const published = next.categories.find((category) => category.id === "post-and-rail-poteaux-ronds");
    expect(published?.products.length).toBe(rows.length);
    expect(published?.products.find((product) => product.id === target.id)?.prixUnitaireHTVA).toBe(42.5);
    expect(
      published?.products
        .filter((product) => product.id !== target.id)
        .every((product) => product.prixUnitaireHTVA === "Sur demande"),
    ).toBe(true);
    expect(catalog.categories.find((category) => category.id === "post-and-rail-poteaux-ronds")?.products).toEqual([]);
  });

  it("passe par le même pipeline de publication que l'admin", () => {
    const catalog = structuredClone(getCatalog());
    const rows = toAdminRows(catalog, EMPTY_EQUESTRE_FILE).filter(
      (row) => row.categoryId === "bois-exotique-lisses-en-bois-exotique",
    );
    const target = rows[0]!;
    const next = applyCatalogPatch(catalog, [
      {
        productId: target.id,
        label: target.label,
        reference: target.reference,
        prixUnitaireHTVA: 18,
      },
    ]);
    const published = next.categories.find((category) => category.id === "bois-exotique-lisses-en-bois-exotique");
    expect(published?.products.length).toBe(rows.length);
    expect(published?.products.find((product) => product.id === target.id)?.prixUnitaireHTVA).toBe(18);
  });

  it("garde le prix publié d’un poteau rond mortaisé dans le configurateur", () => {
    const catalog = structuredClone(getCatalog());
    const rows = toAdminRows(catalog, EMPTY_EQUESTRE_FILE).filter(
      (row) => row.categoryId === "post-and-rail-poteaux-ronds",
    );
    const target = rows.find(
      (row) =>
        row.details?.mortaises === "2" &&
        row.details?.section === "12/14 cm" &&
        row.details?.dimension === "200 cm",
    );
    expect(target).toBeDefined();
    expect(isPiquetRoundVariant({
      id: target!.id,
      label: target!.label,
      article: target!.article,
      reference: target!.reference,
      prixUnitaireHTVA: target!.prixUnitaireHTVA,
      disponibilite: target!.disponibilite,
      details: target!.details ?? undefined,
    })).toBe(false);

    const next = applyPricePatch(
      catalog,
      [{ productId: target!.id, label: target!.label, prixUnitaireHTVA: 55.4 }],
      [],
      EMPTY_EQUESTRE_FILE,
    );
    const published = next.categories
      .find((category) => category.id === "post-and-rail-poteaux-ronds")
      ?.products.find((product) => product.id === target!.id);
    expect(published?.prixUnitaireHTVA).toBe(55.4);

    const posts = getPostOptions(EQUESTRE_ESSENCES[0], EMPTY_EQUESTRE_FILE, next);
    const ronds = posts.find((post) => post.categoryId === "post-and-rail-poteaux-ronds");
    const variant = ronds?.group.variants.find(
      (product) =>
        product.details?.mortaises === "2" &&
        product.details?.section === "12/14 cm" &&
        product.details?.dimension === "200 cm",
    );
    expect(variant?.prixUnitaireHTVA).toBe(55.4);
    expect(variant?.prixUnitaireHTVA).not.toBe(0);
  });
});
