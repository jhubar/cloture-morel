import { describe, expect, it } from "vitest";

import { getCatalog } from "@/lib/catalog";
import { isPriceLabel } from "@/lib/admin/prices";
import { isNumericPrice } from "@/lib/format";
import { getProductPricing } from "@/lib/pricing";

function round2(amount: number): number {
  return Math.round(amount * 100) / 100;
}

describe("Invariants du catalogue", () => {
  const catalog = getCatalog();
  const products = catalog.categories.flatMap((category) => category.products);

  it("a des identifiants uniques", () => {
    const ids = products.map((product) => product.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.trim().length).toBeGreaterThan(0);
  });

  it("n'accepte qu'un prix positif ou un libellé connu", () => {
    for (const product of products) {
      const price = product.prixUnitaireHTVA;
      if (typeof price === "string") {
        expect(isPriceLabel(price), product.id).toBe(true);
      } else {
        expect(isNumericPrice(price), product.id).toBe(true);
        expect(price).toBeGreaterThan(0);
        expect(price).toBeLessThanOrEqual(100_000);
      }
    }
  });

  it("facture une palette au prix pièce × quantité", () => {
    for (const product of products) {
      const pricing = getProductPricing(product);
      if (!pricing.isPalette || pricing.piecePrice == null || pricing.piecesPerPalette == null) {
        continue;
      }
      expect(round2(pricing.unitPrice!), product.id).toBe(
        round2(pricing.piecePrice * pricing.piecesPerPalette),
      );
    }
  });

  it("ne garde un prix camion que comme montant positif", () => {
    for (const product of products) {
      if (!Object.prototype.hasOwnProperty.call(product, "prixCamionCompletHTVA")) continue;
      expect(typeof product.prixCamionCompletHTVA, product.id).toBe("number");
      expect(product.prixCamionCompletHTVA).toBeGreaterThan(0);
      expect(product.prixCamionCompletHTVA).toBeLessThanOrEqual(100_000);
    }
  });
});
