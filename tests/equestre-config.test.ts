import { describe, expect, it } from "vitest";
import { buildEquestreAdmin, modelToFile } from "@/lib/admin/equestre-model";
import {
  EMPTY_EQUESTRE_FILE,
  applyPostOverrides,
  applyRailLengths,
  readEquestreFile,
  type EquestreFile,
} from "@/lib/equestre-config";
import { equestreModelError } from "@/lib/equestre-draft";
import {
  EQUESTRE_ESSENCES,
  getEquestreEssences,
  getPostOptions,
  getRailCounts,
  getRailOptions,
  getSelectableRailOptions,
  getTreatments,
} from "@/lib/equestre-builder";
import type { Product } from "@/lib/types";

const sample: Product = {
  id: "poteau-a",
  label: "Poteau — 10 x 10 cm — 200 cm",
  article: "Poteaux",
  reference: "10 x 10 cm",
  prixUnitaireHTVA: 12,
  disponibilite: "Sur commande",
  details: { tete: "Plate", section: "10 x 10 cm", dimension: "200 cm", mortaises: "Sans", info: "Avec pointes" },
};

describe("clôtures équestres", () => {
  it("laisse le configurateur actuel inchangé tant qu’aucun traitement n’est publié", () => {
    expect(readEquestreFile()).toEqual(EMPTY_EQUESTRE_FILE);
    expect(getEquestreEssences().map((essence) => essence.key)).toEqual(["acacia", "nobifix", "bois-exotique"]);
    expect(getTreatments("nobifix")).toEqual([]);
  });

  it("affiche le traitement seulement pour l’essence concernée", () => {
    const file: EquestreFile = {
      ...EMPTY_EQUESTRE_FILE,
      treatments: { nobifix: [{ id: "autoclave", label: "Autoclave classe IV" }] },
    };
    expect(getTreatments("nobifix", file).map((item) => item.label)).toEqual(["Autoclave classe IV"]);
    expect(getTreatments("acacia", file)).toEqual([]);
    expect(getEquestreEssences(file)).toHaveLength(3);
  });

  it("ajoute ou retire une essence et un type de poteau", () => {
    const file: EquestreFile = {
      ...EMPTY_EQUESTRE_FILE,
      hiddenEssenceKeys: ["bois-exotique"],
      extraEssences: [{ key: "chataignier", label: "Châtaignier" }],
      extraPosts: [
        {
          id: "chanfreine",
          essenceKey: "chataignier",
          label: "Poteaux chanfreinés",
          categoryId: "equestre-extra-chanfreine",
          tetes: ["Plate"],
          sections: ["10 x 10 cm"],
          hauteurs: ["200 cm", "250 cm"],
        },
      ],
    };
    expect(getEquestreEssences(file).map((essence) => essence.label)).toEqual([
      "Robinier faux acacia",
      "Pin traité Nobifix",
      "Châtaignier",
    ]);
    const posts = getPostOptions(getEquestreEssences(file)[2], file);
    expect(posts.map((post) => post.label)).toEqual(["Poteaux chanfreinés"]);
    expect(posts[0].group.variants.map((variant) => variant.details?.dimension)).toEqual(["200 cm", "250 cm"]);
  });

  it("retire une tête existante et ajoute une hauteur au prix à confirmer", () => {
    const acacia = EQUESTRE_ESSENCES[0];
    const square = getPostOptions(acacia, EMPTY_EQUESTRE_FILE)[0];
    const applied = applyPostOverrides(square.group.variants, square.headStyleRules, {
      tetes: ["Tête plate"],
      sections: ["10 x 10 cm"],
      hauteurs: ["200 cm", "240 cm"],
    });
    expect(applied.headStyles?.options.map((style) => style.label)).toEqual(["Tête plate"]);
    expect(applied.variants.some((variant) => variant.details?.tete === "30°")).toBe(false);
    const added = applied.variants.find((variant) => variant.details?.dimension === "240 cm");
    expect(added?.id.startsWith("equestre-axis-")).toBe(true);
    expect(added?.prixUnitaireHTVA).toBe(0);
  });

  it("publie un fichier qui reproduit les changements sans figer les poteaux inchangés", () => {
    const current = buildEquestreAdmin(EMPTY_EQUESTRE_FILE);
    expect(modelToFile(current)).toEqual(EMPTY_EQUESTRE_FILE);

    const next = {
      essences: current.essences.map((essence) =>
        essence.key === "nobifix"
          ? {
              ...essence,
              treatments: [{ id: "nobifix", label: "Nobifix" }],
              posts: essence.posts.map((post, index) =>
                index === 0 ? { ...post, hauteurs: [...post.hauteurs, "240 cm"] } : post,
              ),
            }
          : essence,
      ),
    };
    const file = modelToFile(next);
    expect(file.treatments.nobifix).toEqual([{ id: "nobifix", label: "Nobifix" }]);
    expect(Object.keys(file.postAxes)).toHaveLength(1);
    const published = buildEquestreAdmin(file);
    const post = published.essences.find((essence) => essence.key === "nobifix")?.posts[0];
    expect(post?.hauteurs).toContain("240 cm");
    expect(equestreModelError(next)).toBeNull();
    expect(equestreModelError({ essences: [] })).toBe("Gardez au moins une essence.");
  });

  it("retire une lisse, ajoute une longueur et change les rangs", () => {
    const acacia = EQUESTRE_ESSENCES[0];
    const rails = getRailOptions(acacia, EMPTY_EQUESTRE_FILE);
    const target = rails[0];
    const key = `${acacia.key}::${target.categoryId}::${target.group.article}`;
    const file: EquestreFile = {
      ...EMPTY_EQUESTRE_FILE,
      hiddenRailKeys: [key],
      railCounts: { acacia: [2, 3] },
    };
    expect(getRailOptions(acacia, file).some((rail) => rail.group.article === target.group.article)).toBe(false);
    expect(getRailCounts("acacia", file)).toEqual([2, 3]);
    expect(getRailCounts("nobifix", file)).toEqual([2, 3, 4, 5]);

    const remaining = getRailOptions(acacia, file)[0];
    const remainingKey = `${acacia.key}::${remaining.categoryId}::${remaining.group.article}`;
    const other = getRailOptions(acacia, file)[1];
    const otherKey = `${acacia.key}::${other.categoryId}::${other.group.article}`;
    const perRail: EquestreFile = {
      ...EMPTY_EQUESTRE_FILE,
      railCounts: { [remainingKey]: [2, 4] },
    };
    expect(getRailCounts("acacia", perRail, remainingKey)).toEqual([2, 4]);
    expect(getRailCounts("acacia", perRail, otherKey)).toEqual([2, 3, 4, 5]);
    const admin = buildEquestreAdmin(perRail);
    const acaciaAdmin = admin.essences.find((essence) => essence.key === "acacia");
    expect(acaciaAdmin?.rails.find((rail) => rail.key === remainingKey)?.railCounts).toEqual([2, 4]);
    expect(acaciaAdmin?.rails.find((rail) => rail.key === otherKey)?.railCounts).toEqual([2, 3, 4, 5]);
    expect(modelToFile(admin).railCounts).toEqual({ [remainingKey]: [2, 4] });

    const legacy: EquestreFile = {
      ...EMPTY_EQUESTRE_FILE,
      railCounts: { acacia: [2, 3] },
    };
    const migrated = modelToFile(buildEquestreAdmin(legacy));
    const acaciaRails = getRailOptions(acacia, EMPTY_EQUESTRE_FILE);
    expect(migrated.railCounts.acacia).toBeUndefined();
    for (const rail of acaciaRails) {
      const key = `${acacia.key}::${rail.categoryId}::${rail.group.article}`;
      expect(migrated.railCounts[key]).toEqual([2, 3]);
    }

    const withLength = applyRailLengths(target.group.variants, [
      ...new Set(target.group.variants.map((variant) => variant.details?.dimension ?? "")),
      "400 cm",
    ].filter(Boolean));
    expect(withLength.some((variant) => variant.details?.dimension === "400 cm" && variant.id.startsWith("equestre-"))).toBe(true);
  });

  it("renomme une lisse et en ajoute une nouvelle sous ce nom", () => {
    const current = buildEquestreAdmin(EMPTY_EQUESTRE_FILE);
    const next = {
      essences: current.essences.map((essence) =>
        essence.key === "acacia"
          ? {
              ...essence,
              rails: [
                ...essence.rails.map((rail) =>
                  rail.label === "Rails Nobifix" ? { ...rail, label: "Lisse haute" } : rail,
                ),
                {
                  key: "acacia::equestre-extra-rail-basse::Lisse basse",
                  label: "Lisse basse",
                  categoryId: "equestre-extra-rail-basse",
                  article: "Lisse basse",
                  builtin: false,
                  lengths: ["250 cm", "300 cm"],
                  railCounts: [2, 3, 4, 5],
                  galleryId: null,
                },
              ],
            }
          : essence,
      ),
    };
    const file = modelToFile(next);
    const essence = getEquestreEssences(file).find((item) => item.key === "acacia");
    expect(essence).toBeDefined();
    const options = getRailOptions(essence!, file);
    expect(options.map((rail) => rail.label)).toContain("Lisse haute");
    expect(options.map((rail) => rail.label)).toContain("Lisse basse");
    const offered = getSelectableRailOptions(essence!, options, { isMortise: false });
    expect(offered.map((rail) => rail.label)).toEqual(expect.arrayContaining(["Lisse haute", "Lisse basse"]));
  });

  it("garde les rangs d’une lisse ajoutée après un renommage", () => {
    const current = buildEquestreAdmin(EMPTY_EQUESTRE_FILE);
    const extraKey = "acacia::equestre-extra-rail-basse::Lisse basse";
    const added = {
      essences: current.essences.map((essence) =>
        essence.key === "acacia"
          ? {
              ...essence,
              rails: [
                ...essence.rails,
                {
                  key: extraKey,
                  label: "Lisse basse",
                  categoryId: "equestre-extra-rail-basse",
                  article: "Lisse basse",
                  builtin: false,
                  lengths: ["250 cm", "300 cm"],
                  railCounts: [2, 4],
                  galleryId: null,
                },
              ],
            }
          : essence,
      ),
    };
    const renamed = {
      essences: added.essences.map((essence) =>
        essence.key === "acacia"
          ? {
              ...essence,
              rails: essence.rails.map((rail) =>
                rail.key === extraKey ? { ...rail, label: "Lisse d’entrée" } : rail,
              ),
            }
          : essence,
      ),
    };
    const file = modelToFile(renamed);
    expect(file.extraRails[0]?.article).toBe("Lisse basse");
    expect(file.railCounts[extraKey]).toEqual([2, 4]);
    const reloaded = buildEquestreAdmin(file).essences.find((essence) => essence.key === "acacia");
    const extra = reloaded?.rails.find((rail) => rail.categoryId === "equestre-extra-rail-basse");
    expect(extra?.label).toBe("Lisse d’entrée");
    expect(extra?.key).toBe(extraKey);
    expect(extra?.railCounts).toEqual([2, 4]);
    expect(getRailCounts("acacia", file, extraKey)).toEqual([2, 4]);
  });

  it("ignore une valeur d’axe qui existe déjà", () => {
    const kept = applyPostOverrides([sample], undefined, {
      tetes: ["Plate"],
      sections: ["10 x 10 cm"],
      hauteurs: ["200 cm"],
    });
    expect(kept.variants).toHaveLength(1);
    expect(kept.variants[0].id).toBe("poteau-a");
  });
});
