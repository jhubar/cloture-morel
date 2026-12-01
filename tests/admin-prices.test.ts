import { describe, expect, it } from "vitest";

import {
  applyPricePatch,
  evaluateDraft,
  parseBelgianAmount,
  PricePatchError,
  type PriceChange,
} from "@/lib/admin/prices";
import { publishPricesSchema } from "@/lib/validation";
import type { Catalog } from "@/lib/types";

function sampleCatalog(): Catalog {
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
            id: "piquet-a",
            label: "Piquet A",
            article: "Piquet",
            reference: "160 cm",
            prixUnitaireHTVA: 5.29,
            disponibilite: "Sur commande",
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

describe("parseBelgianAmount", () => {
  it("accepte la virgule et le point, arrondis au centime", () => {
    expect(parseBelgianAmount("5,29")).toBe(5.29);
    expect(parseBelgianAmount("5.29")).toBe(5.29);
    expect(parseBelgianAmount(" 12,3 ")).toBe(12.3);
  });

  it("refuse un montant vide, nul ou trop élevé", () => {
    expect(parseBelgianAmount("")).toBeNull();
    expect(parseBelgianAmount("0")).toBeNull();
    expect(parseBelgianAmount("-2")).toBeNull();
    expect(parseBelgianAmount("abc")).toBeNull();
    expect(parseBelgianAmount("100001")).toBeNull();
  });
});

describe("applyPricePatch", () => {
  it("modifie le prix unitaire et le prix camion sans toucher au reste", () => {
    const catalog = sampleCatalog();
    const next = applyPricePatch(catalog, [
      { productId: "piquet-a", prixUnitaireHTVA: 6.1, prixCamionCompletHTVA: 5.5 },
    ]);

    expect(catalog.categories[0].products[0].prixUnitaireHTVA).toBe(5.29);
    expect(next.categories[0].products[0].prixUnitaireHTVA).toBe(6.1);
    expect(next.categories[0].products[0].prixCamionCompletHTVA).toBe(5.5);
    expect(next.categories[0].products[0].label).toBe("Piquet A");
    expect(next.categories[0].products[0].details?.nombre_par_palette).toBe("100");
    expect(next.categories[0].products[1].prixUnitaireHTVA).toBe("Sur demande");
    expect(next.categories[0].products.map((product) => product.id)).toEqual([
      "piquet-a",
      "accessoire",
    ]);
    expect(next.source).toBe("admin");
    expect(next.generatedAt).not.toBe(catalog.generatedAt);
  });

  it("arrondit au centime", () => {
    const next = applyPricePatch(sampleCatalog(), [
      { productId: "piquet-a", prixUnitaireHTVA: 5.296, prixCamionCompletHTVA: 4.904 },
    ]);
    expect(next.categories[0].products[0].prixUnitaireHTVA).toBe(5.3);
    expect(next.categories[0].products[0].prixCamionCompletHTVA).toBe(4.9);
  });

  it("accepte un libellé connu et refuse les autres", () => {
    const next = applyPricePatch(sampleCatalog(), [
      { productId: "accessoire", prixUnitaireHTVA: "À convenir" },
    ]);
    expect(next.categories[0].products[1].prixUnitaireHTVA).toBe("À convenir");

    expect(() =>
      applyPricePatch(sampleCatalog(), [
        { productId: "accessoire", prixUnitaireHTVA: "Gratuit" as PriceChange["prixUnitaireHTVA"] },
      ]),
    ).toThrow(PricePatchError);
  });

  it("refuse un article inconnu et un prix camion ajouté", () => {
    expect(() =>
      applyPricePatch(sampleCatalog(), [
        { productId: "inconnu", prixUnitaireHTVA: 2 },
      ]),
    ).toThrow(/inconnu/i);

    expect(() =>
      applyPricePatch(sampleCatalog(), [
        { productId: "accessoire", prixUnitaireHTVA: 3, prixCamionCompletHTVA: 2 },
      ]),
    ).toThrow(/camion/i);
  });

  it("exige le prix camion quand le champ existe déjà", () => {
    expect(() =>
      applyPricePatch(sampleCatalog(), [{ productId: "piquet-a", prixUnitaireHTVA: 6 }]),
    ).toThrow(/camion/i);
  });
});

describe("evaluateDraft", () => {
  const row = {
    id: "piquet-a",
    prixUnitaireHTVA: 5.29 as const,
    truckEnabled: true,
    prixCamionCompletHTVA: 4.9,
  };

  it("ignore une saisie identique au prix d'origine", () => {
    const result = evaluateDraft(row, { mode: "amount", amount: "5,29", truck: "4,90" });
    expect(result.dirty).toBe(false);
    expect(result.change).toBeNull();
  });

  it("signale un prix invalide sans produire de changement", () => {
    const result = evaluateDraft(row, { mode: "amount", amount: "-1", truck: "4,90" });
    expect(result.dirty).toBe(true);
    expect(result.unitError).toBe("Prix invalide.");
    expect(result.change).toBeNull();
  });
});

describe("publishPricesSchema", () => {
  it("refuse un prix négatif, un champ en trop et un doublon", () => {
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [{ productId: "a", prixUnitaireHTVA: -1 }],
      }).success,
    ).toBe(false);

    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [{ productId: "a", prixUnitaireHTVA: 2, label: "nope" }],
      }).success,
    ).toBe(false);

    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [
          { productId: "a", prixUnitaireHTVA: 2 },
          { productId: "a", prixUnitaireHTVA: 3 },
        ],
      }).success,
    ).toBe(false);
  });

  it("accepte un libellé fermé", () => {
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [{ productId: "a", prixUnitaireHTVA: "Sur demande" }],
      }).success,
    ).toBe(true);
  });
});
