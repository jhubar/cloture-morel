import { describe, expect, it } from "vitest";

import { applyImageOrders } from "@/lib/admin/images";
import { galleryCanonicalSrcs } from "@/lib/assets";
import { composeGallery, EMPTY_IMAGE_LIBRARY } from "@/lib/image-order";
import { pdfDocumentsModel, toPdfDocumentsFile, visibleFields } from "@/lib/pdf-documents";
import { poseFenceGalleryId, poseJourneyModel, toPoseJourneyFile } from "@/lib/pose-journey";

describe("parcours pose", () => {
  it("n'enregistre rien quand le parcours n'a pas changé", () => {
    expect(toPoseJourneyFile(poseJourneyModel())).toEqual({});
  });

  it("demande la hauteur du grillage et peut la retirer", () => {
    const model = poseJourneyModel();
    expect(model.fences.find((fence) => fence.id === "grillage")?.asksHeight).toBe(true);
    expect(model.fences.find((fence) => fence.id === "anti-gibier")?.asksHeight).toBe(true);
    expect(toPoseJourneyFile(model)).toEqual({});
    const grillage = model.fences.find((fence) => fence.id === "grillage");
    expect(grillage).toBeTruthy();
    grillage!.asksHeight = false;
    const saved = poseJourneyModel(toPoseJourneyFile(model));
    expect(saved.fences.find((fence) => fence.id === "grillage")?.asksHeight).toBe(false);
  });

  it("retrouve les propositions liées à une question", () => {
    const model = poseJourneyModel();
    const goal = model.goals.find((item) => item.id === "gibier");
    expect(goal).toBeTruthy();
    goal!.fenceTypeIds = ["grillage"];
    const saved = poseJourneyModel(toPoseJourneyFile(model));
    expect(saved.goals.find((item) => item.id === "gibier")?.fenceTypeIds).toEqual(["grillage"]);
  });

  it("accepte la photo d'une proposition de clôture", () => {
    const id = poseFenceGalleryId("grillage");
    expect(galleryCanonicalSrcs(id)?.length).toBeGreaterThan(0);
    const src = "/images/admin/pose-fence-grillage/photo.jpg";
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      { id, srcs: [src], added: [{ src, alt: "Grillage" }] },
    ]);
    expect(composeGallery<{ src: string | null; alt: string }>([], library, id)[0]).toEqual({
      src,
      alt: "Grillage",
      hint: "",
    });
  });
});

describe("mise en page des PDF", () => {
  it("retire une colonne du devis matériaux et la retrouve", () => {
    const model = pdfDocumentsModel();
    expect(toPdfDocumentsFile(model)).toEqual({});
    const gamme = model.catalogue.find((zone) => zone.id === "lignes")?.fields.find((field) => field.id === "gamme");
    expect(gamme).toBeTruthy();
    gamme!.enabled = false;
    const saved = pdfDocumentsModel(toPdfDocumentsFile(model));
    expect(visibleFields(saved.catalogue, "lignes").some((field) => field.id === "gamme")).toBe(false);
  });
});
