import { describe, expect, it } from "vitest";

import { applyImageOrders } from "@/lib/admin/images";
import { galleryCanonicalSrcs, listAdminGalleries, resolvePoseFenceImages, storedPoseFenceImages } from "@/lib/assets";
import { composeGallery, EMPTY_IMAGE_LIBRARY } from "@/lib/image-order";
import { pdfDocumentsModel, toPdfDocumentsFile, visibleFields } from "@/lib/pdf-documents";
import { parsePoseJourney, poseFenceGalleryId, poseJourneyModel, toPoseJourneyFile } from "@/lib/pose-journey";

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

  it("enregistre l'ordre des questions, animaux, propositions et réponses", () => {
    const model = poseJourneyModel();
    const [firstGoal, secondGoal, ...restGoals] = model.goals;
    const [firstAnimal, secondAnimal, ...restAnimals] = model.animals;
    const [firstFence, secondFence, ...restFences] = model.fences;
    const [firstQuestion, secondQuestion, ...restQuestions] = model.questions;
    expect(firstGoal && secondGoal && firstAnimal && secondAnimal && firstFence && secondFence && firstQuestion && secondQuestion).toBeTruthy();
    const question = firstQuestion!;
    const [firstOption, secondOption, ...restOptions] = question.options;
    expect(firstOption && secondOption).toBeTruthy();
    const next = {
      ...model,
      goals: [secondGoal!, firstGoal!, ...restGoals],
      animals: [secondAnimal!, firstAnimal!, ...restAnimals],
      fences: [secondFence!, firstFence!, ...restFences],
      questions: [
        secondQuestion!,
        { ...question, options: [secondOption!, firstOption!, ...restOptions] },
        ...restQuestions,
      ],
    };
    const saved = poseJourneyModel(parsePoseJourney(toPoseJourneyFile(next)));
    expect(saved.goals.map((item) => item.id)).toEqual(next.goals.map((item) => item.id));
    expect(saved.animals.map((item) => item.id)).toEqual(next.animals.map((item) => item.id));
    expect(saved.fences.map((item) => item.id)).toEqual(next.fences.map((item) => item.id));
    expect(saved.questions.map((item) => item.id)).toEqual(next.questions.map((item) => item.id));
    expect(saved.questions[1]?.options.map((item) => item.value)).toEqual(next.questions[1]?.options.map((item) => item.value));
    expect(toPoseJourneyFile(next).questionOrder?.[0]).toBe(secondQuestion!.id);
  });

  it("relit un ordre de questions dont l'identifiant contient une majuscule", () => {
    const saved = poseJourneyModel(parsePoseJourney({
      questionOrder: ["siteAccess", "hasBarriers", "terrainCleared", "slope"],
    }));
    expect(saved.questions.map((question) => question.id)).toEqual([
      "siteAccess",
      "hasBarriers",
      "terrainCleared",
      "slope",
    ]);
  });

  it("retrouve les propositions liées à une question", () => {
    const model = poseJourneyModel();
    const goal = model.goals.find((item) => item.id === "gibier");
    expect(goal).toBeTruthy();
    goal!.fenceTypeIds = ["grillage"];
    const saved = poseJourneyModel(toPoseJourneyFile(model));
    expect(saved.goals.find((item) => item.id === "gibier")?.fenceTypeIds).toEqual(["grillage"]);
  });

  it("retire la photo d'une proposition de clôture", () => {
    const id = poseFenceGalleryId("anti-gibier");
    const canonical = galleryCanonicalSrcs(id) ?? [];
    expect(canonical.length).toBeGreaterThan(0);
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id, srcs: [] }]);
    expect(library.removed[id]).toEqual(canonical);
    expect(
      composeGallery(
        canonical.map((src) => ({ src, alt: src })),
        library,
        id,
      ),
    ).toEqual([]);
  });

  it("reprend la photo actuelle du catalogue si l'ancienne photo Pose n'y figure plus", () => {
    const catalogueId = "grillage-a-mailles-progressives::8/80/15";
    const catalogueSrcs = galleryCanonicalSrcs(catalogueId) ?? [];
    const remaining = catalogueSrcs.slice(1);
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id: catalogueId, srcs: remaining }]);
    const images = resolvePoseFenceImages("anti-gibier", "Anti-gibier", library);
    expect(images[0]?.src).toBe(remaining[0]);
    expect(images[0]?.src).not.toBe(catalogueSrcs[0]);
  });

  it("enregistre seulement le catalogue si la photo Pose liée n'y figure plus", () => {
    const poseId = poseFenceGalleryId("anti-gibier");
    const catalogueId = "grillage-a-mailles-progressives::8/80/15";
    const remaining = (galleryCanonicalSrcs(catalogueId) ?? []).slice(1);
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id: catalogueId, srcs: remaining }]);
    expect(storedPoseFenceImages("anti-gibier", "Anti-gibier", library)[0]?.src).toBe(
      "/images/site/photos-materiaux/grillage-et-barbele/grillage-a-mailles-progressives/produit/1.webp",
    );
    expect(resolvePoseFenceImages("anti-gibier", "Anti-gibier", library)[0]?.src).toBe(remaining[0]);
    expect(() => applyImageOrders(library, [{ id: poseId, srcs: [remaining[0]!] }])).toThrow(/ajoutée/i);
  });

  it("laisse une galerie Pose vide même si le catalogue a encore des photos", () => {
    const poseId = poseFenceGalleryId("anti-gibier");
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id: poseId, srcs: [] }]);
    expect(resolvePoseFenceImages("anti-gibier", "Anti-gibier", library)).toEqual([]);
  });

  it("garde une photo Pose ajoutée même si le catalogue change", () => {
    const poseId = poseFenceGalleryId("anti-gibier");
    const catalogueId = "grillage-a-mailles-progressives::8/80/15";
    const uploaded = "/images/admin/pose-fence-anti-gibier/photo.jpg";
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      { id: poseId, srcs: [uploaded], added: [{ src: uploaded, alt: "Anti-gibier" }] },
      { id: catalogueId, srcs: (galleryCanonicalSrcs(catalogueId) ?? []).slice(1) },
    ]);
    expect(resolvePoseFenceImages("anti-gibier", "Anti-gibier", library)[0]?.src).toBe(uploaded);
  });

  it("affiche la photo Pose anti-gibier dans l'admin", () => {
    const gallery = listAdminGalleries().find((item) => item.id === "pose-fence-anti-gibier");
    expect(gallery?.images[0]?.src).toBe(
      "/images/site/photos-materiaux/grillage-et-barbele/grillage-a-mailles-progressives/produit/1.webp",
    );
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
