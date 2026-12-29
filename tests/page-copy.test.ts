import { describe, expect, it } from "vitest";

import { FENCE_TYPES } from "@/lib/fence-types";
import {
  MATERIEL_GROUPS,
  MATERIEL_ITEMS,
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
    const model = pageCopyModel(readPageCopy(), fences);
    expect(model.materiel.find((item) => item.id === "autoporteur")?.items).toEqual(MATERIEL_ITEMS.autoporteur);
    expect(model.materielPage).toEqual(MATERIEL_PAGE);
    expect(model.posePage).toEqual(POSE_PAGE);
    expect(model.materielGroups[0]?.subsections.map((item) => item.id)).toEqual(
      MATERIEL_GROUPS[0]?.subsections.map((item) => item.id),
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
});
