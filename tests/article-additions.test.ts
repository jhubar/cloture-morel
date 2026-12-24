import { describe, expect, it } from "vitest";

import { applyArticleAdditions, prepareArticleAddition } from "@/lib/admin/article-additions";
import { applyCatalogPatch } from "@/lib/admin/dimensions";
import { PricePatchError } from "@/lib/admin/prices";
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
            disponibilite: "Sur commande",
            details: { nombre_par_palette: "100" },
            prixCamionCompletHTVA: 4.9,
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

describe("ajout d'un article", () => {
  it("prépare une dénomination libre et un prix", () => {
    expect(
      prepareArticleAddition(
        { article: " Quincailleries ", reference: " Levier de fermeture ", amount: "23,84" },
        [{ article: "Quincailleries", reference: "Paire de gonds" }],
        false,
      ),
    ).toEqual({
      article: "Quincailleries",
      reference: "Levier de fermeture",
      prixUnitaireHTVA: 23.84,
      metres: "",
    });
  });

  it("ajoute un grillage, un piquet et une quincaillerie", () => {
    const source = catalog();
    applyArticleAdditions(source, [
      {
        categoryId: "grillage-a-mailles-progressives",
        article: "Grillage",
        reference: "22/250/15",
        prixUnitaireHTVA: 512.5,
      },
      {
        categoryId: "piquets",
        article: "Piquets",
        reference: "180 cm diamètre 12/14 cm",
        prixUnitaireHTVA: 9,
        prixCamionCompletHTVA: 8.2,
      },
      {
        categoryId: "quincailleries",
        article: "Quincailleries",
        reference: "Levier de fermeture",
        prixUnitaireHTVA: 23.84,
      },
    ]);

    expect(source.categories[0].products[1]).toMatchObject({
      article: "Grillage",
      reference: "22/250/15",
      label: "Grillage — 22/250/15",
      prixUnitaireHTVA: 512.5,
      details: { metres_par_rlx: "100 mètres" },
    });
    expect(source.categories[1].products[1]).toMatchObject({
      reference: "180 cm diamètre 12/14 cm",
      prixUnitaireHTVA: 9,
      prixCamionCompletHTVA: 8.2,
      details: { nombre_par_palette: "100" },
    });
    expect(source.categories[2].products[1]).toMatchObject({
      reference: "Levier de fermeture",
      prixUnitaireHTVA: 23.84,
    });
    expect(source.categories[2].products[1].prixCamionCompletHTVA).toBeUndefined();
  });

  it("ne recopie pas la clé photo du modèle", () => {
    const source = catalog();
    source.categories[2].products[0].photoKey = "Paire de gonds";
    applyArticleAdditions(source, [
      {
        categoryId: "quincailleries",
        article: "Quincailleries",
        reference: "Levier de fermeture",
        prixUnitaireHTVA: 23.84,
      },
    ]);
    expect(source.categories[2].products[1].photoKey).toBeUndefined();
  });

  it("ajoute l'article après un changement de longueur, sans l'effacer", () => {
    const next = applyCatalogPatch(
      catalog(),
      [],
      [],
      [
        {
          categoryId: "piquets",
          article: "Piquets",
          combinations: [
            {
              productId: "piquets-160-cm-diametre-8-10-cm",
              longueur: "160 cm",
              diametre: "8/10 cm",
            },
          ],
        },
      ],
      [
        {
          categoryId: "piquets",
          article: "Chapeau",
          reference: "8/10 cm",
          prixUnitaireHTVA: 2.5,
          prixCamionCompletHTVA: 2.1,
        },
      ],
    );
    const references = next.categories[1].products.map((product) => product.reference);
    expect(references).toEqual(["160 cm diamètre 8/10 cm", "8/10 cm"]);
    expect(next.categories[1].products[1].article).toBe("Chapeau");
  });

  it("refuse un doublon, un piquet sans prix camion et une catégorie inconnue", () => {
    const source = catalog();
    expect(() =>
      applyArticleAdditions(source, [
        {
          categoryId: "quincailleries",
          article: "Quincailleries",
          reference: "Paire de gonds",
          prixUnitaireHTVA: 10,
        },
      ]),
    ).toThrow(/existe déjà/);
    expect(() =>
      applyArticleAdditions(source, [
        {
          categoryId: "piquets",
          article: "Piquets",
          reference: "200 cm diamètre 14/16 cm",
          prixUnitaireHTVA: 12,
        },
      ]),
    ).toThrow(/prix camion/);
    expect(() =>
      applyArticleAdditions(source, [
        { categoryId: "absente", article: "Article", reference: "A", prixUnitaireHTVA: 10 },
      ]),
    ).toThrow(/introuvable/);
    expect(source.categories[1].products).toHaveLength(1);
  });

  it("retire un article publié et masque le stock", () => {
    const source = catalog();
    const next = applyCatalogPatch(
      source,
      [
        {
          productId: "grillage-a-mailles-progressives-8-80-15-0",
          label: "Grillage — 8/80/15",
          prixUnitaireHTVA: 175,
          disponibilite: "Masqué",
        },
      ],
      [],
      [],
      [],
      [{ categoryId: "quincailleries", productId: "quincailleries-paire-de-gonds-0" }],
    );
    expect(next.categories[0].products[0].disponibilite).toBe("Masqué");
    expect(next.categories[2].products).toHaveLength(0);
    expect(next.categories[2].id).toBe("quincailleries");
  });

  it("accepte une publication qui ne contient qu'un nouvel article", () => {
    const parsed = publishPricesSchema.safeParse({
      baseSha: "abc",
      changes: [],
      articles: [
        {
          categoryId: "quincailleries",
          article: "Quincailleries",
          reference: "Levier de fermeture",
          prixUnitaireHTVA: 23.84,
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("refuse le même article deux fois dans la publication", () => {
    const parsed = publishPricesSchema.safeParse({
      baseSha: "abc",
      changes: [],
      articles: [
        { categoryId: "quincailleries", article: "Quincailleries", reference: "Levier", prixUnitaireHTVA: 10 },
        { categoryId: "quincailleries", article: " quincailleries ", reference: "levier", prixUnitaireHTVA: 11 },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});
