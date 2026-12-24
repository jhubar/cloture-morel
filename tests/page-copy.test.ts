import { describe, expect, it } from "vitest";

import { FENCE_TYPES } from "@/lib/fence-types";
import {
  MATERIEL_MACHINES,
  POSE_PROJECTS,
  pageCopyModel,
  parsePageCopy,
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
        },
      ],
    });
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
});
