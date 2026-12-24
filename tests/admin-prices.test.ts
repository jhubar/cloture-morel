import { describe, expect, it } from "vitest";

import {
  applyPricePatch,
  evaluateDescription,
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
      { productId: "piquet-a", label: "Piquet A", prixUnitaireHTVA: 6.1, prixCamionCompletHTVA: 5.5 },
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

  it("met à jour la dimension, la dénomination et les pièces de la palette", () => {
    const next = applyPricePatch(sampleCatalog(), [
      {
        productId: "piquet-a",
        label: "Piquet robinier — 180 cm",
        reference: "180 cm",
        piecesPerPalette: 70,
        prixUnitaireHTVA: 5.29,
        prixCamionCompletHTVA: 4.9,
      },
    ]);
    const product = next.categories[0].products[0];
    expect(product.label).toBe("Piquet robinier — 180 cm");
    expect(product.reference).toBe("180 cm");
    expect(product.photoKey).toBeUndefined();
    expect(product.details?.nombre_par_palette).toBe("70");
  });

  it("mémorise la clé photo d'une galerie liée à la référence", () => {
    const catalog = sampleCatalog();
    catalog.categories[0].id = "outillage-et-accessoires-clotures";
    catalog.categories[0].products[0].reference = "Clames 33 mm";
    catalog.categories[0].products[0].label = "Clameuse — Clames 33 mm";
    const next = applyPricePatch(catalog, [
      {
        productId: "piquet-a",
        label: "Clameuse — Clames Senco 33 mm",
        reference: "Clames Senco 33 mm",
        prixUnitaireHTVA: 5.29,
        prixCamionCompletHTVA: 4.9,
      },
    ]);
    expect(next.categories[0].products[0].photoKey).toBe("Clames 33 mm");
  });

  it("garde la clé photo si la référence est vidée", () => {
    const catalog = sampleCatalog();
    catalog.categories[0].id = "outillage-et-accessoires-clotures";
    catalog.categories[0].products[0].reference = "Clames 33 mm";
    const next = applyPricePatch(catalog, [
      {
        productId: "piquet-a",
        label: "Piquet A",
        reference: "",
        prixUnitaireHTVA: 5.29,
        prixCamionCompletHTVA: 4.9,
      },
    ]);
    expect(next.categories[0].products[0].reference).toBe("");
    expect(next.categories[0].products[0].photoKey).toBe("Clames 33 mm");
  });

  it("garde la clé photo d'origine après un second renommage", () => {
    const catalog = sampleCatalog();
    catalog.categories[0].products[0].photoKey = "Clames 33 mm";
    const next = applyPricePatch(catalog, [
      {
        productId: "piquet-a",
        label: "Piquet robinier — 200 cm",
        reference: "200 cm",
        prixUnitaireHTVA: 5.29,
        prixCamionCompletHTVA: 4.9,
      },
    ]);
    expect(next.categories[0].products[0].reference).toBe("200 cm");
    expect(next.categories[0].products[0].photoKey).toBe("Clames 33 mm");
  });

  it("arrondit au centime", () => {
    const next = applyPricePatch(sampleCatalog(), [
      { productId: "piquet-a", label: "Piquet A", prixUnitaireHTVA: 5.296, prixCamionCompletHTVA: 4.904 },
    ]);
    expect(next.categories[0].products[0].prixUnitaireHTVA).toBe(5.3);
    expect(next.categories[0].products[0].prixCamionCompletHTVA).toBe(4.9);
  });

  it("accepte un libellé connu et refuse les autres", () => {
    const next = applyPricePatch(sampleCatalog(), [
      { productId: "accessoire", label: "Accessoire", prixUnitaireHTVA: "À convenir" },
    ]);
    expect(next.categories[0].products[1].prixUnitaireHTVA).toBe("À convenir");

    expect(() =>
      applyPricePatch(sampleCatalog(), [
        { productId: "accessoire", label: "Accessoire", prixUnitaireHTVA: "Gratuit" as PriceChange["prixUnitaireHTVA"] },
      ]),
    ).toThrow(PricePatchError);
  });

  it("refuse un article inconnu et un prix camion ajouté", () => {
    expect(() =>
      applyPricePatch(sampleCatalog(), [
        { productId: "inconnu", label: "Inconnu", prixUnitaireHTVA: 2 },
      ]),
    ).toThrow(/inconnu/i);

    expect(() =>
      applyPricePatch(sampleCatalog(), [
        { productId: "accessoire", label: "Accessoire", prixUnitaireHTVA: 3, prixCamionCompletHTVA: 2 },
      ]),
    ).toThrow(/camion/i);
  });

  it("exige le prix camion quand le champ existe déjà", () => {
    expect(() =>
      applyPricePatch(sampleCatalog(), [
        { productId: "piquet-a", label: "Piquet A", prixUnitaireHTVA: 6 },
      ]),
    ).toThrow(/camion/i);
  });

  it("renomme l'intitulé et le nom de groupe quand il suit « article — référence »", () => {
    const catalog = sampleCatalog();
    catalog.categories[0].products[0].label = "Piquet — 160 cm";
    catalog.categories[0].products[0].article = "Piquet";
    catalog.categories[0].products[0].reference = "160 cm";

    const next = applyPricePatch(catalog, [
      {
        productId: "piquet-a",
        label: "Piquet acacia — 160 cm",
        prixUnitaireHTVA: 5.29,
        prixCamionCompletHTVA: 4.9,
      },
    ]);

    expect(next.categories[0].products[0].label).toBe("Piquet acacia — 160 cm");
    expect(next.categories[0].products[0].article).toBe("Piquet acacia");
    expect(next.categories[0].products[1].label).toBe("Accessoire");
  });

  it("remplace la description d'une gamme sans toucher aux articles", () => {
    const catalog = sampleCatalog();
    catalog.categories[0].notes = ["Ancienne information"];
    const next = applyPricePatch(
      catalog,
      [],
      [{ categoryId: "piquets", notes: ["Nouvelle information", "Deuxième ligne"] }],
    );
    expect(next.categories[0].notes).toEqual(["Nouvelle information", "Deuxième ligne"]);
    expect(next.categories[0].products[0].prixUnitaireHTVA).toBe(5.29);
    expect(catalog.categories[0].notes).toEqual(["Ancienne information"]);
  });

  it("refuse une gamme inconnue", () => {
    expect(() =>
      applyPricePatch(sampleCatalog(), [], [{ categoryId: "inconnue", notes: ["Texte"] }]),
    ).toThrow(/gamme/i);
  });

  it("refuse un intitulé vide", () => {
    expect(() =>
      applyPricePatch(sampleCatalog(), [
        { productId: "accessoire", label: "   ", prixUnitaireHTVA: "Sur demande" },
      ]),
    ).toThrow(/intitulé/i);
  });
});

describe("evaluateDraft", () => {
  const row = {
    id: "piquet-a",
    label: "Piquet A",
    prixUnitaireHTVA: 5.29 as const,
    truckEnabled: true,
    prixCamionCompletHTVA: 4.9,
  };

  it("ignore une saisie identique au prix d'origine", () => {
    const result = evaluateDraft(row, { label: "Piquet A", mode: "amount", amount: "5,29", truck: "4,90" });
    expect(result.dirty).toBe(false);
    expect(result.change).toBeNull();
  });

  it("signale un intitulé modifié sans changer le prix", () => {
    const result = evaluateDraft(row, { label: "Piquet acacia", mode: "amount", amount: "5,29", truck: "4,90" });
    expect(result.dirty).toBe(true);
    expect(result.change?.label).toBe("Piquet acacia");
    expect(result.change?.prixUnitaireHTVA).toBe(5.29);
  });

  it("retient une dimension et une quantité de palette", () => {
    const result = evaluateDraft(
      { ...row, reference: "160 cm", piecesPerPalette: "100" },
      { label: "Piquet A", dimension: "180 cm", quantity: "70", mode: "amount", amount: "5,29", truck: "4,90" },
    );
    expect(result.change?.reference).toBe("180 cm");
    expect(result.change?.piecesPerPalette).toBe(70);
    expect(result.change?.label).toBe("Piquet A");
  });

  it("passe l'article en sur demande sans demander un nouveau prix camion", () => {
    const result = evaluateDraft(row, { label: "Piquet A", mode: "Sur demande", amount: "", truck: "" });
    expect(result.error).toBeNull();
    expect(result.change?.prixUnitaireHTVA).toBe("Sur demande");
    expect(result.change?.prixCamionCompletHTVA).toBe(4.9);
  });

  it("signale un prix invalide sans produire de changement", () => {
    const result = evaluateDraft(row, { label: "Piquet A", mode: "amount", amount: "-1", truck: "4,90" });
    expect(result.dirty).toBe(true);
    expect(result.unitError).toBe("Prix invalide.");
    expect(result.change).toBeNull();
  });
});

describe("evaluateDescription", () => {
  it("ignore une description inchangée et retient une ligne ajoutée", () => {
    expect(evaluateDescription(["Déjà là"], "Déjà là").dirty).toBe(false);
    const next = evaluateDescription(["Déjà là"], "Déjà là\nNouvelle information");
    expect(next.dirty).toBe(true);
    expect(next.notes).toEqual(["Déjà là", "Nouvelle information"]);
  });
});

describe("publishPricesSchema", () => {
  it("refuse un prix négatif, un champ en trop et un doublon", () => {
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [{ productId: "a", label: "Article", prixUnitaireHTVA: -1 }],
      }).success,
    ).toBe(false);

    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [{ productId: "a", label: "Article", prixUnitaireHTVA: 2, extra: "nope" }],
      }).success,
    ).toBe(false);

    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [
          { productId: "a", label: "Article", prixUnitaireHTVA: 2 },
          { productId: "a", label: "Article", prixUnitaireHTVA: 3 },
        ],
      }).success,
    ).toBe(false);
  });

  it("accepte un libellé fermé", () => {
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [{ productId: "a", label: "Article", prixUnitaireHTVA: "Sur demande" }],
      }).success,
    ).toBe(true);
  });
});
