import { describe, expect, it } from "vitest";

import { getCatalog } from "@/lib/catalog";
import { isPriceLabel } from "@/lib/admin/prices";
import { categoryUsesSelectionGalleries, getCategoryImagesForSelection, hasSelectionGallery } from "@/lib/assets";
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

  it("relie chaque clé photo à une galerie existante", () => {
    for (const category of catalog.categories) {
      for (const product of category.products) {
        const photoKey = product.photoKey?.trim();
        if (!photoKey || !categoryUsesSelectionGalleries(category.id)) continue;
        expect(hasSelectionGallery(category.id, photoKey), product.id).toBe(true);
      }
    }
  });

  it("donne une galerie à chaque article des gammes photo", () => {
    for (const category of catalog.categories) {
      if (!categoryUsesSelectionGalleries(category.id)) continue;
      for (const product of category.products) {
        const photoKey = product.photoKey?.trim() || product.reference?.trim() || "";
        const taille = product.details?.taille_rouleau?.trim() || product.details?.taille?.trim() || "";
        const modele = product.details?.modele?.trim() ?? "";
        const galleryKey =
          (photoKey && hasSelectionGallery(category.id, photoKey) && photoKey) ||
          (taille && hasSelectionGallery(category.id, taille) && taille) ||
          photoKey ||
          product.reference?.trim() ||
          taille;
        expect(hasSelectionGallery(category.id, galleryKey), product.id).toBe(true);
        if (category.id === "poteaux-galvanises-pour-barrieres" && product.reference?.trim()) {
          expect(hasSelectionGallery(category.id, product.reference.trim()), product.id).toBe(true);
        }
      }
    }
  });

  it("n'affiche pas la photo d'un autre article pour la 600 cm et le kit portillons", () => {
    const demi = getCategoryImagesForSelection("barrieres-demi-grillagees-h-120-cm", { reference: "600 cm" });
    expect(demi[0]?.src).toBeNull();

    const kit = getCategoryImagesForSelection("ganivelles-en-robiniers-faux-acacia", {
      reference: "Kit quincailleries pour portillons",
    });
    expect(kit[0]?.src).toBeNull();

    const ganivelle = getCategoryImagesForSelection("ganivelles-en-robiniers-faux-acacia", {
      reference: "H.50 cm",
      taille_rouleau: "10 mètres",
    });
    const ganivelleSrc = ganivelle[0]?.src ?? "";
    expect(ganivelleSrc.length).toBeGreaterThan(0);
    expect(
      ganivelleSrc.includes("/ganivelles/ganivelles/produit/") || ganivelleSrc.includes("h-50-cm"),
    ).toBe(true);
  });

  it("garde les photos des consommables clameuse déjà renommés", () => {
    const outillage = catalog.categories.find((category) => category.id === "outillage-et-accessoires-clotures");
    const byId = new Map((outillage?.products ?? []).map((product) => [product.id, product]));
    expect(byId.get("outillage-et-accessoires-clotures-clames-33-mm-11")?.photoKey).toBe("Clames 33 mm");
    expect(byId.get("outillage-et-accessoires-clotures-clames-40-mm-12")?.photoKey).toBe("Clames 40 mm");
    expect(byId.get("outillage-et-accessoires-clotures-cartouche-de-gaz-13")?.photoKey).toBe("Cartouche de gaz");
    expect(byId.get("outillage-et-accessoires-clotures-carton-cartouches-de-gaz-14")?.photoKey).toBe(
      "Carton de cartouches de gaz",
    );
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
