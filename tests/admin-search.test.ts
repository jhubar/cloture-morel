import { describe, expect, it } from "vitest";

import { moveFamilyOrder, moveItemInFamily, syncItemOrder } from "@/lib/admin/outillage";
import { toAdminCategories, toAdminRows } from "@/lib/admin/rows";
import {
  adminPendingMatchesSearch,
  adminRowMatchesSearch,
  adminSearchIsActive,
  dedicatedCategoryOrderKeys,
  resolveAdminCategoryId,
  suggestedAdminFamily,
} from "@/lib/admin/search";
import type { Catalog } from "@/lib/types";

function searchCatalog(): Catalog {
  return {
    generatedAt: "2026-01-01T00:00:00.000Z",
    source: "test",
    currency: "EUR",
    taxNote: "Tous les prix sont HTVA",
    categories: [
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
            id: "piquet-160",
            label: "Piquets en robiniers faux acacia — 160 cm diamètre 10/12",
            article: "Piquets en robiniers faux acacia",
            reference: "160 cm diamètre 10/12",
            prixUnitaireHTVA: 5.29,
            disponibilite: "En stock",
            details: {},
          },
        ],
      },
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
            id: "outillage-clames",
            label: "Clameuse — Stockade ST315I",
            article: "Clameuse",
            reference: "Stockade ST315I",
            prixUnitaireHTVA: 1190,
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
            details: {},
          },
          {
            id: "outillage-pince",
            label: "Gripple — Pince de tension métallique",
            article: "Gripple",
            reference: "Pince de tension métallique",
            prixUnitaireHTVA: 165.55,
            disponibilite: "En stock",
            details: {},
          },
        ],
      },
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
            id: "gond",
            label: "Quincailleries — Paire de gonds",
            article: "Quincailleries",
            reference: "Paire de gonds",
            prixUnitaireHTVA: 24.32,
            disponibilite: "En stock",
            details: {},
          },
        ],
      },
      {
        id: "cloture-equestre-bois-exotique-poteaux",
        title: "Poteaux carrés",
        parent: "cloture-equestre",
        parentTitle: "Clôture équestre",
        subParent: "bois-exotique",
        subParentTitle: "Bois exotique",
        format: "equestre",
        dualPricing: false,
        notes: [],
        products: [
          {
            id: "poteau-exotique",
            label: "Poteaux carrés — 200 cm",
            article: "Poteaux carrés",
            reference: "200 cm",
            prixUnitaireHTVA: 40,
            disponibilite: "En stock",
            details: {},
          },
        ],
      },
    ],
  };
}

describe("recherche admin du catalogue", () => {
  it("trouve la pince Gripple avec le mot tendeur", () => {
    const row = toAdminRows(searchCatalog()).find((item) => item.id === "outillage-pince");
    expect(row).toBeTruthy();
    expect(
      adminRowMatchesSearch(
        {
          label: row!.label,
          article: row!.article,
          reference: row!.reference,
          categoryTitle: row!.categoryTitle,
          parentTitle: row!.parentTitle,
          subParentTitle: row!.subParentTitle,
        },
        "tendeur",
      ),
    ).toBe(true);
    expect(
      adminRowMatchesSearch(
        {
          label: "Clameuse — Stockade ST315I",
          article: "Clameuse",
          reference: "Stockade ST315I",
          categoryTitle: "Outillage et accessoires clôtures",
        },
        "tendeur",
      ),
    ).toBe(false);
  });

  it("cherche aussi l'article, la famille parente et la sous-famille", () => {
    const rows = toAdminRows(searchCatalog());
    const gripple = rows.find((item) => item.id === "outillage-gripple")!;
    const gond = rows.find((item) => item.id === "gond")!;
    const poteau = rows.find((item) => item.id === "poteau-exotique")!;
    expect(adminRowMatchesSearch(gripple, "gripple")).toBe(true);
    expect(adminRowMatchesSearch(gond, "barrières galvanisées")).toBe(true);
    expect(adminRowMatchesSearch(poteau, "bois exotique")).toBe(true);
    expect(toAdminCategories(searchCatalog()).find((item) => item.id === poteau.categoryId)?.subParentTitle).toBe(
      "Bois exotique",
    );
  });

  it("reste sur la gamme trouvée après une recherche, puis après l'avoir vidée", () => {
    const afterSearch = resolveAdminCategoryId("piquets-en-robiniers-faux-acacia-ronds", [
      { categoryId: "outillage-et-accessoires-clotures" },
    ]);
    expect(afterSearch).toBe("outillage-et-accessoires-clotures");
    expect(
      resolveAdminCategoryId(afterSearch, [
        { categoryId: "piquets-en-robiniers-faux-acacia-ronds" },
        { categoryId: "outillage-et-accessoires-clotures" },
      ]),
    ).toBe("outillage-et-accessoires-clotures");
  });

  it("propose la famille visible plutôt que Clameuse pendant une recherche Gripple", () => {
    expect(suggestedAdminFamily(["Gripple"], ["Clameuse", "Gripple"])).toBe("Gripple");
    expect(suggestedAdminFamily([], ["Clameuse", "Gripple"])).toBe("Clameuse");
  });

  it("filtre les articles en attente avec le même matcher que le catalogue", () => {
    const category = {
      title: "Outillage et accessoires clôtures",
      parentTitle: null,
      subParentTitle: null,
    };
    expect(
      adminPendingMatchesSearch(
        { article: "Gripple", reference: "Pince de tension chantier", categoryTitle: category.title },
        category,
        "tendeur",
      ),
    ).toBe(true);
    expect(
      adminPendingMatchesSearch(
        { article: "Clameuse", reference: "Agrafeuse test", categoryTitle: category.title },
        category,
        "gripple",
      ),
    ).toBe(false);
    expect(adminSearchIsActive("  gripple ")).toBe(true);
    expect(adminSearchIsActive("   ")).toBe(false);
  });
});

describe("ordre outillage pendant une recherche", () => {
  const familyOf = (key: string) => (key === "outillage-gripple" || key === "outillage-pince" ? "Gripple" : "Clameuse");
  const fullOrder = ["outillage-clames", "outillage-gripple", "outillage-pince"];
  const filteredOrder = ["outillage-gripple", "outillage-pince"];

  it("ne reconstruit pas l'ordre complet à partir du sous-ensemble filtré", () => {
    const dropped = syncItemOrder(fullOrder, filteredOrder);
    expect(dropped).toEqual(filteredOrder);
    expect(syncItemOrder(dropped, fullOrder)[0]).toBe("outillage-gripple");

    const safe = dedicatedCategoryOrderKeys({
      order: fullOrder,
      pendingIds: [],
      rowIds: fullOrder,
    });
    expect(safe).toEqual(fullOrder);
    expect(moveFamilyOrder(safe, familyOf, "Gripple", -1)).toEqual([
      "outillage-gripple",
      "outillage-pince",
      "outillage-clames",
    ]);
    expect(moveItemInFamily(safe, familyOf, "outillage-pince", -1)).toEqual([
      "outillage-clames",
      "outillage-pince",
      "outillage-gripple",
    ]);
  });

  it("conserve le réordonnancement hors recherche", () => {
    const keys = dedicatedCategoryOrderKeys({
      order: fullOrder,
      pendingIds: [],
      rowIds: fullOrder,
    });
    expect(adminSearchIsActive("")).toBe(false);
    expect(moveFamilyOrder(keys, familyOf, "Gripple", -1)).toEqual([
      "outillage-gripple",
      "outillage-pince",
      "outillage-clames",
    ]);
  });

  it("bloque le changement d'ordre tant qu'une recherche est active", () => {
    expect(adminSearchIsActive("gripple")).toBe(true);
    expect(adminSearchIsActive("tendeur")).toBe(true);
  });
});
