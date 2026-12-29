import { describe, expect, it } from "vitest";

import { FENCE_TYPES } from "@/lib/fence-types";
import {
  MATERIEL_GROUPS,
  MATERIEL_ITEMS,
  nextMaterielSubsectionId,
  MATERIEL_MACHINES,
  MATERIEL_PAGE,
  POSE_PAGE,
  POSE_PROJECTS,
  pageCopyModel,
  parsePageCopy,
  readPageCopy,
  toPageCopyFile,
  type CopyItem,
} from "@/lib/page-copy";
import { publishPricesSchema } from "@/lib/validation";

const fences: CopyItem[] = FENCE_TYPES.map((type) => ({
  id: type.id,
  title: type.label,
  text: type.helper,
}));

describe("textes Pose et Matériel", () => {
  it("ignore un identifiant inconnu et reprend le texte d'origine", () => {
    const model = pageCopyModel(
      parsePageCopy({
        poseProjects: { inconnu: { title: "Non" }, grillage: { title: "Grillage noué" } },
        materiel: { atelier: { text: "Réparations sur place." } },
      }),
      fences,
    );
    expect(model.poseProjects.find((item) => item.id === "grillage")?.title).toBe("Grillage noué");
    expect(model.poseProjects.some((item) => item.id === "inconnu")).toBe(false);
    expect(model.materiel.find((item) => item.id === "atelier")?.text).toBe("Réparations sur place.");
    expect(model.materiel.find((item) => item.id === "atelier")?.title).toBe(
      MATERIEL_MACHINES.find((item) => item.id === "atelier")?.title,
    );
    expect(model.materiel.find((item) => item.id === "atelier")?.items).toEqual(MATERIEL_ITEMS.atelier);
  });

  it("n'enregistre que le texte modifié", () => {
    const model = pageCopyModel({}, fences);
    const next = {
      ...model,
      poseProjects: model.poseProjects.map((item) =>
        item.id === "grillage" ? { ...item, title: "Grillage noué" } : item,
      ),
    };
    expect(toPageCopyFile(next, fences)).toEqual({
      poseProjects: { grillage: { title: "Grillage noué" } },
    });
    expect(toPageCopyFile(model, fences)).toEqual({});
    expect(POSE_PROJECTS[0]?.title).toBe("Grillage agricole & forestier");
  });

  it("retire un matériel d'origine, ajoute une fiche et un prix", () => {
    const model = pageCopyModel({}, fences);
    const atelier = model.materiel.find((item) => item.id === "atelier");
    expect(atelier).toBeTruthy();
    const next = {
      ...model,
      materiel: [
        ...model.materiel.filter((item) => item.id !== "atelier"),
        {
          id: "materiel-broyeur",
          title: "Broyeur forestier",
          text: "Broyage des branches sur le chantier.",
          price: "180",
          items: [{ name: "Broyage", detail: "Branches et souches" }],
          builtin: false,
        },
      ],
      materielHidden: atelier ? [atelier] : [],
    };
    expect(toPageCopyFile(next, fences)).toEqual({
      materielHidden: ["atelier"],
      materielExtra: [
        {
          id: "materiel-broyeur",
          title: "Broyeur forestier",
          text: "Broyage des branches sur le chantier.",
          price: "180.00",
          items: [{ name: "Broyage", detail: "Branches et souches" }],
        },
      ],
    });
  });

  it("enregistre les points d'une fiche Matériel", () => {
    const model = pageCopyModel({}, fences);
    const autoporteur = model.materiel.find((item) => item.id === "autoporteur");
    expect(autoporteur?.items).toEqual(MATERIEL_ITEMS.autoporteur);
    const next = {
      ...model,
      materiel: model.materiel.map((machine) =>
        machine.id === "autoporteur"
          ? {
              ...machine,
              items: [
                { name: "Autoporteur Protech Evo 220 B", detail: "Machine télécommandée à chenilles" },
                { name: "Accessoires", detail: "Tarière, poste à souder, rock spike" },
              ],
            }
          : machine,
      ),
    };
    const saved = toPageCopyFile(next, fences);
    expect(saved.materiel?.autoporteur?.items).toEqual([
      { name: "Autoporteur Protech Evo 220 B", detail: "Machine télécommandée à chenilles" },
      { name: "Accessoires", detail: "Tarière, poste à souder, rock spike" },
    ]);
    const restored = pageCopyModel(parsePageCopy(saved), fences);
    expect(restored.materiel.find((item) => item.id === "autoporteur")?.items).toEqual(
      saved.materiel?.autoporteur?.items,
    );
  });

  it("accepte une publication qui ne change que les points Matériel", () => {
    const parsed = publishPricesSchema.safeParse({
      baseSha: "abc",
      changes: [],
      pages: {
        materiel: {
          stockade: {
            items: [{ name: "Stockade ST 315I", detail: "Clamage automatique du grillage" }],
          },
        },
      },
      pagesSha: "",
    });
    expect(parsed.success).toBe(true);
    expect(parsePageCopy(parsed.success ? parsed.data.pages : {}).materiel?.stockade?.items).toEqual([
      { name: "Stockade ST 315I", detail: "Clamage automatique du grillage" },
    ]);
  });

  it("enregistre l'ordre des cartes Pose", () => {
    const model = pageCopyModel({}, fences);
    const [firstProject, secondProject, ...restProjects] = model.poseProjects;
    const [firstActivity, secondActivity, ...restActivities] = model.poseActivities;
    expect(firstProject && secondProject && firstActivity && secondActivity).toBeTruthy();
    const next = {
      ...model,
      poseProjects: [secondProject!, firstProject!, ...restProjects],
      poseActivities: [secondActivity!, firstActivity!, ...restActivities],
    };
    const saved = toPageCopyFile(next, fences);
    expect(saved.poseProjectsOrder?.[0]).toBe(secondProject!.id);
    expect(saved.poseActivitiesOrder?.[0]).toBe(secondActivity!.id);
    const restored = pageCopyModel(parsePageCopy(saved), fences);
    expect(restored.poseProjects.map((item) => item.id)).toEqual(next.poseProjects.map((item) => item.id));
    expect(restored.poseActivities.map((item) => item.id)).toEqual(next.poseActivities.map((item) => item.id));
  });

  it("enregistre un ordre différent de celui d'origine", () => {
    const model = pageCopyModel({}, fences);
    const [first, second, ...rest] = model.materiel;
    expect(first && second).toBeTruthy();
    const next = { ...model, materiel: [second!, first!, ...rest] };
    expect(toPageCopyFile(next, fences).materielOrder?.[0]).toBe(second!.id);
    expect(toPageCopyFile(next, fences).materielOrder?.[1]).toBe(first!.id);
    const restored = pageCopyModel(toPageCopyFile(next, fences), fences);
    expect(restored.materiel.map((machine) => machine.id)).toEqual(next.materiel.map((machine) => machine.id));
  });

  it("accepte une publication qui ne touche que les pages", () => {
    const parsed = publishPricesSchema.safeParse({
      baseSha: "abc",
      changes: [],
      pages: { materiel: { atelier: { title: "Atelier mobile" } } },
      pagesSha: "",
    });
    expect(parsed.success).toBe(true);
  });

  it("accepte l'ordre des cartes Pose à la publication", () => {
    const parsed = publishPricesSchema.safeParse({
      baseSha: "abc",
      changes: [],
      pages: {
        poseProjectsOrder: ["anti-gibier", "grillage"],
        poseActivitiesOrder: ["broyage", "ferronnerie"],
        poseJourney: { goalOrder: ["gibier", "animaux"] },
      },
      pagesSha: "",
    });
    expect(parsed.success).toBe(true);
    expect(parsePageCopy(parsed.success ? parsed.data.pages : {}).poseProjectsOrder).toEqual(["anti-gibier", "grillage"]);
  });

  it("reprend les points d'origine du fichier pages actuel", () => {
    const file = readPageCopy();
    const model = pageCopyModel(file, fences);
    expect(model.materiel.find((item) => item.id === "autoporteur")?.items).toEqual(
      file.materiel?.autoporteur?.items ?? MATERIEL_ITEMS.autoporteur,
    );
    expect(model.materielPage).toEqual({ ...MATERIEL_PAGE, ...file.materielPage });
    expect(model.posePage).toEqual({ ...POSE_PAGE, ...file.posePage });
    expect(model.materielGroups[0]?.subsections.map((item) => item.id)).toEqual(
      file.materielGroups?.ferronnerie?.subsectionsOrder ?? MATERIEL_GROUPS[0]?.subsections.map((item) => item.id),
    );
  });

  it("enregistre une liste de points vide et la distingue des points d'origine", () => {
    const model = pageCopyModel({}, fences);
    const next = {
      ...model,
      materiel: model.materiel.map((machine) => (machine.id === "derouleuses" ? { ...machine, items: [] } : machine)),
    };
    const saved = toPageCopyFile(next, fences);
    expect(saved.materiel?.derouleuses?.items).toEqual([]);
    const restored = pageCopyModel(parsePageCopy(saved), fences);
    expect(restored.materiel.find((item) => item.id === "derouleuses")?.items).toEqual([]);
    expect(publishPricesSchema.safeParse({ baseSha: "abc", changes: [], pages: saved, pagesSha: "" }).success).toBe(true);
  });

  it("conserve les points d'une fiche masquée", () => {
    const model = pageCopyModel({}, fences);
    const atelier = model.materiel.find((item) => item.id === "atelier");
    expect(atelier).toBeTruthy();
    const hidden = {
      ...atelier!,
      items: [{ name: "Ferronnerie corten", detail: "Bacs et couvre-murs" }],
    };
    const next = {
      ...model,
      materiel: model.materiel.filter((item) => item.id !== "atelier"),
      materielHidden: [hidden],
    };
    const saved = toPageCopyFile(next, fences);
    expect(saved.materiel?.atelier?.items).toEqual(hidden.items);
    const restored = pageCopyModel(parsePageCopy(saved), fences);
    expect(restored.materielHidden.find((item) => item.id === "atelier")?.items).toEqual(hidden.items);
  });

  it("réécrit les points déjà personnalisés si seul le titre change", () => {
    const custom = [{ name: "Stockade ST 315I", detail: "Clamage automatique du grillage" }];
    const model = pageCopyModel(parsePageCopy({ materiel: { stockade: { items: custom } } }), fences);
    const next = {
      ...model,
      materiel: model.materiel.map((machine) =>
        machine.id === "stockade" ? { ...machine, title: "Clameuse Stockade" } : machine,
      ),
    };
    const saved = toPageCopyFile(next, fences);
    expect(saved.materiel?.stockade?.items).toEqual(custom);
    expect(saved.materiel?.stockade?.title).toBe("Clameuse Stockade");
  });

  it("ignore des points tous invalides et reprend ceux d'origine", () => {
    const model = pageCopyModel(parsePageCopy({ materiel: { stockade: { items: [{ name: "", detail: "x" }] } } }), fences);
    expect(model.materiel.find((item) => item.id === "stockade")?.items).toEqual(MATERIEL_ITEMS.stockade);
  });

  it("enregistre l'intro Matériel et une sous-fiche Ferronnerie", () => {
    const model = pageCopyModel({}, fences);
    const next = {
      ...model,
      materielPage: { ...model.materielPage, introTitle: "Nos machines de chantier" },
      materielGroups: model.materielGroups.map((group) => ({
        ...group,
        subsections: group.subsections.map((subsection) =>
          subsection.id === "equilibrage-rotors" ? { ...subsection, text: "Équilibrage en atelier." } : subsection,
        ),
      })),
      posePage: { ...model.posePage, galleryTitle: "Nos chantiers" },
    };
    const saved = toPageCopyFile(next, fences);
    expect(saved.materielPage?.introTitle).toBe("Nos machines de chantier");
    expect(saved.materielGroups?.ferronnerie?.subsections?.["equilibrage-rotors"]?.text).toBe("Équilibrage en atelier.");
    expect(saved.posePage?.galleryTitle).toBe("Nos chantiers");
  });

  it("ajoute, retire et réordonne les fiches Ferronnerie", () => {
    const model = pageCopyModel({}, fences);
    const group = model.materielGroups[0];
    expect(group).toBeTruthy();
    const [first, second, third] = group!.subsections;
    expect(first && second && third).toBeTruthy();
    const next = {
      ...model,
      materielGroups: [
        {
          ...group!,
          subsections: [
            third!,
            first!,
            { id: "ferronnerie-portails", title: "Portails sur mesure", text: "Fabrication de portails en atelier." },
          ],
          hiddenSubsections: [second!],
        },
      ],
    };
    const saved = toPageCopyFile(next, fences);
    expect(saved.materielGroups?.ferronnerie?.subsectionsHidden).toEqual(["couvre-mur-corten"]);
    expect(saved.materielGroups?.ferronnerie?.subsectionsExtra).toEqual([
      { id: "ferronnerie-portails", title: "Portails sur mesure", text: "Fabrication de portails en atelier." },
    ]);
    expect(saved.materielGroups?.ferronnerie?.subsectionsOrder).toEqual([
      "equilibrage-rotors",
      "bacs-corten",
      "ferronnerie-portails",
    ]);
    const restored = pageCopyModel(parsePageCopy(saved), fences);
    expect(restored.materielGroups[0]?.subsections.map((item) => item.id)).toEqual([
      "equilibrage-rotors",
      "bacs-corten",
      "ferronnerie-portails",
    ]);
    expect(restored.materielGroups[0]?.hiddenSubsections.map((item) => item.id)).toEqual(["couvre-mur-corten"]);
    expect(publishPricesSchema.safeParse({ baseSha: "abc", changes: [], pages: saved, pagesSha: "" }).success).toBe(true);
  });

  it("enregistre les points orange d'une fiche Ferronnerie", () => {
    const model = pageCopyModel({}, fences);
    const group = model.materielGroups[0]!;
    const points = [{ name: "Bacs sur mesure", detail: "Dimensions adaptées au projet" }];
    const extra = {
      id: "ferronnerie-portails",
      title: "Portails sur mesure",
      text: "Fabrication de portails en atelier.",
      items: [{ name: "Portail battant", detail: "Acier ou corten" }],
    };
    const next = {
      ...model,
      materielGroups: [
        {
          ...group,
          subsections: [
            ...group.subsections.map((subsection) =>
              subsection.id === "bacs-corten" ? { ...subsection, items: points } : subsection,
            ),
            extra,
          ],
        },
      ],
    };
    const saved = toPageCopyFile(next, fences);
    expect(saved.materielGroups?.ferronnerie?.subsections?.["bacs-corten"]?.items).toEqual(points);
    expect(saved.materielGroups?.ferronnerie?.subsectionsExtra).toEqual([extra]);
    const restored = pageCopyModel(parsePageCopy(saved), fences);
    expect(restored.materielGroups[0]?.subsections.find((item) => item.id === "bacs-corten")?.items).toEqual(points);
    expect(restored.materielGroups[0]?.subsections.find((item) => item.id === "ferronnerie-portails")?.items).toEqual(
      extra.items,
    );
    expect(publishPricesSchema.safeParse({ baseSha: "abc", changes: [], pages: saved, pagesSha: "" }).success).toBe(true);
  });

  it("refuse un point Ferronnerie sans intitulé", () => {
    const model = pageCopyModel({}, fences);
    const group = model.materielGroups[0]!;
    const next = {
      ...model,
      materielGroups: [
        {
          ...group,
          subsections: group.subsections.map((subsection) =>
            subsection.id === "bacs-corten" ? { ...subsection, items: [{ name: "", detail: "Sans titre" }] } : subsection,
          ),
        },
      ],
    };
    expect(() => toPageCopyFile(next, fences)).toThrow("Chaque point de la fiche doit avoir un intitulé.");
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        pages: {
          materielGroups: {
            ferronnerie: {
              subsections: { "bacs-corten": { items: [{ name: "", detail: "Sans titre" }] } },
            },
          },
        },
        pagesSha: "",
      }).success,
    ).toBe(false);
  });

  it("efface les points d'une fiche Ferronnerie", () => {
    const model = pageCopyModel({}, fences);
    const group = model.materielGroups[0]!;
    const withPoints = {
      ...model,
      materielGroups: [
        {
          ...group,
          subsections: group.subsections.map((subsection) =>
            subsection.id === "bacs-corten"
              ? { ...subsection, items: [{ name: "Bacs sur mesure", detail: "Dimensions adaptées au projet" }] }
              : subsection,
          ),
        },
      ],
    };
    const cleared = {
      ...withPoints,
      materielGroups: [
        {
          ...withPoints.materielGroups[0]!,
          subsections: withPoints.materielGroups[0]!.subsections.map((subsection) =>
            subsection.id === "bacs-corten" ? { ...subsection, items: [] } : subsection,
          ),
        },
      ],
    };
    const saved = toPageCopyFile(cleared, fences);
    expect(saved.materielGroups?.ferronnerie?.subsections?.["bacs-corten"]?.items).toBeUndefined();
    const restored = pageCopyModel(parsePageCopy(saved), fences);
    expect(restored.materielGroups[0]?.subsections.find((item) => item.id === "bacs-corten")?.items).toEqual([]);
  });

  it("génère un identifiant publiable même pour un titre très court", () => {
    expect(nextMaterielSubsectionId("A.", new Set())).toBe("ferronnerie-fiche");
    expect(nextMaterielSubsectionId("N°", new Set(["ferronnerie-fiche"]))).toBe("ferronnerie-fiche-2");
    expect(nextMaterielSubsectionId("OK", new Set())).toBe("ferronnerie-ok");
  });

  it("conserve une fiche Ferronnerie ajoutée puis retirée", () => {
    const model = pageCopyModel({}, fences);
    const group = model.materielGroups[0];
    expect(group).toBeTruthy();
    const extra = { id: "ferronnerie-portails", title: "Portails sur mesure", text: "Fabrication de portails en atelier." };
    const next = {
      ...model,
      materielGroups: [
        {
          ...group!,
          subsections: group!.subsections,
          hiddenSubsections: [extra],
        },
      ],
    };
    const saved = toPageCopyFile(next, fences);
    expect(saved.materielGroups?.ferronnerie?.subsectionsExtra).toEqual([extra]);
    expect(saved.materielGroups?.ferronnerie?.subsectionsHidden).toEqual(["ferronnerie-portails"]);
    const restored = pageCopyModel(parsePageCopy(saved), fences);
    expect(restored.materielGroups[0]?.hiddenSubsections).toEqual([{ ...extra, items: [] }]);
    expect(restored.materielGroups[0]?.subsections.map((item) => item.id)).toEqual(
      MATERIEL_GROUPS[0]?.subsections.map((item) => item.id),
    );
  });

  it("refuse plus de 12 fiches Ferronnerie visibles", () => {
    const model = pageCopyModel({}, fences);
    const group = model.materielGroups[0]!;
    const extras = Array.from({ length: 10 }, (_, index) => ({
      id: `ferronnerie-fiche-${index + 1}`,
      title: `Fiche ${index + 1}`,
      text: "Description de la fiche.",
    }));
    expect(() =>
      toPageCopyFile(
        {
          ...model,
          materielGroups: [{ ...group, subsections: [...group.subsections, ...extras] }],
        },
        fences,
      ),
    ).toThrow("Il y a trop de fiches Ferronnerie.");
  });

  it("masque une carte Pose sans l'effacer", () => {
    const model = pageCopyModel({}, fences);
    const hidden = model.poseProjects.find((item) => item.id === "abris");
    expect(hidden).toBeTruthy();
    const next = {
      ...model,
      poseProjects: model.poseProjects.filter((item) => item.id !== "abris"),
      poseProjectsHidden: hidden ? [hidden] : [],
    };
    const saved = toPageCopyFile(next, fences);
    expect(saved.poseProjectsHidden).toEqual(["abris"]);
    const restored = pageCopyModel(parsePageCopy(saved), fences);
    expect(restored.poseProjects.some((item) => item.id === "abris")).toBe(false);
    expect(restored.poseProjectsHidden.map((item) => item.id)).toEqual(["abris"]);
    expect(publishPricesSchema.safeParse({ baseSha: "abc", changes: [], pages: saved, pagesSha: "" }).success).toBe(true);
  });

  it("masque un matériel ajouté sans le supprimer", () => {
    const model = pageCopyModel({}, fences);
    const extra = {
      id: "materiel-broyeur",
      title: "Broyeur forestier",
      text: "Broyage des branches sur le chantier.",
      price: "",
      items: [],
      builtin: false,
    };
    const next = {
      ...model,
      materiel: [...model.materiel, extra],
      materielHidden: [extra],
    };
    const saved = toPageCopyFile(
      { ...next, materiel: next.materiel.filter((machine) => machine.id !== extra.id) },
      fences,
    );
    expect(saved.materielExtra?.some((machine) => machine.id === extra.id)).toBe(true);
    expect(saved.materielHidden).toEqual([extra.id]);
    const restored = pageCopyModel(parsePageCopy(saved), fences);
    expect(restored.materiel.some((machine) => machine.id === extra.id)).toBe(false);
    expect(restored.materielHidden.some((machine) => machine.id === extra.id)).toBe(true);
  });

  it("accepte plus de 12 fiches Ferronnerie si certaines sont masquées", () => {
    const model = pageCopyModel({}, fences);
    const group = model.materielGroups[0]!;
    const extras = Array.from({ length: 10 }, (_, index) => ({
      id: `ferronnerie-fiche-${index + 1}`,
      title: `Fiche ${index + 1}`,
      text: "Description de la fiche.",
    }));
    const next = {
      ...model,
      materielGroups: [
        {
          ...group,
          subsections: extras,
          hiddenSubsections: group.subsections,
        },
      ],
    };
    const saved = toPageCopyFile(next, fences);
    expect(saved.materielGroups?.ferronnerie?.subsectionsHidden).toHaveLength(3);
    expect(saved.materielGroups?.ferronnerie?.subsectionsExtra).toHaveLength(10);
    expect(publishPricesSchema.safeParse({ baseSha: "abc", changes: [], pages: saved, pagesSha: "" }).success).toBe(true);
  });

  it("refuse de masquer toutes les cartes Pose", () => {
    const model = pageCopyModel({}, fences);
    expect(() =>
      toPageCopyFile(
        {
          ...model,
          poseProjects: [],
          poseProjectsHidden: model.poseProjects,
        },
        fences,
      ),
    ).toThrow("Il doit rester au moins une carte Pose visible.");
  });
});
