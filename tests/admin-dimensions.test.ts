import { describe, expect, it } from "vitest";

import { applyCatalogPatch, normalizeDiametre, normalizeLongueur, readDimensionDrafts, relocateProductDimension } from "@/lib/admin/dimensions";
import { publishPricesSchema } from "@/lib/validation";
import type { Catalog } from "@/lib/types";

function catalog(): Catalog {
  return {
    generatedAt: "2026-01-01T00:00:00.000Z",
    source: "test",
    currency: "EUR",
    taxNote: "Tous les prix sont HTVA",
    categories: [
      {
        id: "piquets",
        title: "Piquets",
        parent: null,
        parentTitle: null,
        format: "palette",
        dualPricing: true,
        notes: [],
        products: [
          {
            id: "piquets-160-cm-diametre-8-10-cm",
            label: "Piquets — 160 cm diamètre 8/10 cm",
            article: "Piquets",
            reference: "160 cm diamètre 8/10 cm",
            prixUnitaireHTVA: 5.29,
            disponibilite: "En stock",
            details: { nombre_par_palette: "100" },
            prixCamionCompletHTVA: 4.9,
          },
          {
            id: "accessoire",
            label: "Accessoire",
            article: "Accessoire",
            reference: "unité",
            prixUnitaireHTVA: "Sur demande",
            disponibilite: null,
          },
        ],
      },
    ],
  };
}

const keep = {
  productId: "piquets-160-cm-diametre-8-10-cm",
  longueur: "160 cm",
  diametre: "8/10 cm",
};

describe("longueurs et diamètres", () => {
  it("normalise une longueur et un diamètre", () => {
    expect(normalizeLongueur("450")).toBe("450 cm");
    expect(normalizeDiametre("10 / 12")).toBe("10/12 cm");
  });

  it("ajoute un diamètre en copiant le prix et la palette", () => {
    const next = applyCatalogPatch(catalog(), [], [], [
      {
        categoryId: "piquets",
        article: "Piquets",
        combinations: [
          keep,
          {
            productId: "piquets-160-cm-diametre-10-12-cm",
            longueur: "160",
            diametre: "10/12",
            templateProductId: "piquets-160-cm-diametre-8-10-cm",
            pieces: 70,
          },
        ],
      },
    ]);
    const created = next.categories[0].products[1];
    expect(created.reference).toBe("160 cm diamètre 10/12 cm");
    expect(created.label).toBe("Piquets — 160 cm diamètre 10/12 cm");
    expect(created.prixUnitaireHTVA).toBe(5.29);
    expect(created.prixCamionCompletHTVA).toBe(4.9);
    expect(created.details?.nombre_par_palette).toBe("70");
    expect(created.disponibilite).toBe("Sur commande");
    expect(next.categories[0].products.map((product) => product.id)).toEqual([
      "piquets-160-cm-diametre-8-10-cm",
      "piquets-160-cm-diametre-10-12-cm",
      "accessoire",
    ]);
  });

  it("renomme la longueur et retire un diamètre", () => {
    const source = catalog();
    source.categories[0].products.unshift({
      id: "piquets-450-cm-diametre-12-14-cm",
      label: "Piquets — 450 cm diamètre 12/14 cm",
      article: "Piquets",
      reference: "450 cm diamètre 12/14 cm",
      prixUnitaireHTVA: 33.87,
      disponibilite: "Sur commande",
      details: { nombre_par_palette: "50" },
      prixCamionCompletHTVA: 31.36,
    });
    const next = applyCatalogPatch(source, [], [], [
      {
        categoryId: "piquets",
        article: "Piquets",
        combinations: [{ ...keep, longueur: "170" }],
      },
    ]);
    expect(next.categories[0].products.map((product) => product.reference)).toEqual([
      "170 cm diamètre 8/10 cm",
      "unité",
    ]);
    expect(next.categories[0].products[0].label).toBe("Piquets — 170 cm diamètre 8/10 cm");
    expect(next.categories[0].products[0].photoKey).toBeUndefined();
  });

  it("ne recopie pas la clé photo sur une nouvelle longueur", () => {
    const source = catalog();
    source.categories[0].products[0].photoKey = "160 cm diamètre 8/10 cm";
    const next = applyCatalogPatch(source, [], [], [
      {
        categoryId: "piquets",
        article: "Piquets",
        combinations: [
          keep,
          {
            productId: "piquets-180-cm-diametre-8-10-cm",
            longueur: "180",
            diametre: "8/10",
            templateProductId: "piquets-160-cm-diametre-8-10-cm",
          },
        ],
      },
    ]);
    expect(next.categories[0].products[1].photoKey).toBeUndefined();
  });

  it("applique le prix saisi sur un diamètre ajouté", () => {
    const next = applyCatalogPatch(
      catalog(),
      [
        {
          productId: "piquets-160-cm-diametre-10-12-cm",
          label: "Piquets — 160 cm diamètre 10/12 cm",
          prixUnitaireHTVA: 7.9,
          prixCamionCompletHTVA: 7.32,
        },
      ],
      [],
      [
        {
          categoryId: "piquets",
          article: "Piquets",
          combinations: [
            keep,
            {
              productId: "piquets-160-cm-diametre-10-12-cm",
              longueur: "160 cm",
              diametre: "10/12 cm",
              templateProductId: "piquets-160-cm-diametre-8-10-cm",
            },
          ],
        },
      ],
    );
    expect(next.categories[0].products[1].prixUnitaireHTVA).toBe(7.9);
    expect(next.categories[0].products[1].prixCamionCompletHTVA).toBe(7.32);
  });

  it("refuse un doublon et une gamme vide", () => {
    expect(() =>
      applyCatalogPatch(catalog(), [], [], [
        {
          categoryId: "piquets",
          article: "Piquets",
          combinations: [keep, { ...keep, productId: "piquets-autre" }],
        },
      ]),
    ).toThrow(/déjà/i);

    expect(() =>
      applyCatalogPatch(catalog(), [], [], [
        { categoryId: "piquets", article: "Piquets", combinations: [] },
      ]),
    ).toThrow(/longueur/i);
  });

  it("déplace une seule dimension sans entraîner l'autre diamètre", () => {
    const drafts = readDimensionDrafts([
      {
        id: "a",
        categoryId: "piquets",
        article: "Piquets",
        reference: "160 cm diamètre 8/10 cm",
        piecesPerPalette: "100",
      },
      {
        id: "b",
        categoryId: "piquets",
        article: "Piquets",
        reference: "160 cm diamètre 10/12 cm",
        piecesPerPalette: "70",
      },
    ]);
    const next = relocateProductDimension(drafts, "a", "180 cm", "8/10 cm");
    const pairs = next.flatMap((article) =>
      article.lengths.flatMap((length) =>
        length.diameters.map((diameter) => `${diameter.productId}:${length.committed}:${diameter.committed}`),
      ),
    );
    expect(pairs).toContain("a:180 cm:8/10 cm");
    expect(pairs).toContain("b:160 cm:10/12 cm");
  });

  it("accepte une publication qui ne contient que des dimensions", () => {
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        dimensions: [
          {
            categoryId: "piquets",
            article: "Piquets",
            combinations: [keep],
          },
        ],
      }).success,
    ).toBe(true);
  });
});
