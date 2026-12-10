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

  it("accepte une publication qui ne touche que les pages", () => {
    const parsed = publishPricesSchema.safeParse({
      baseSha: "abc",
      changes: [],
      pages: { materiel: { atelier: { title: "Atelier mobile" } } },
      pagesSha: "",
    });
    expect(parsed.success).toBe(true);
  });
});
