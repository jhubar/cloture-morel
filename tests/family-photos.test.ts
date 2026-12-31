import { describe, expect, it } from "vitest";

import { applyImageOrders, removedAdminUploads, removedCarouselUploads } from "@/lib/admin/images";
import { publishPricesSchema } from "@/lib/validation";
import {
  familyGalleryId,
  familyPhotoChoices,
  galleryCanonicalSrcs,
  getFamilyImage,
  listAdminGalleries,
  productFamilyImages,
} from "@/lib/assets";
import {
  composeGallery,
  EMPTY_IMAGE_LIBRARY,
  parseImageLibrary,
  serializeImageLibrary,
} from "@/lib/image-order";

const PIQUETS = "piquets-en-robiniers-faux-acacia-ronds";
const ELECTRIQUE = "materiel-electrique";
const PIQUETS_GALLERY = familyGalleryId(PIQUETS);
const ELECTRIQUE_GALLERY = familyGalleryId(ELECTRIQUE);
const PIQUETS_DEFAULT = productFamilyImages[PIQUETS]?.src ?? "";
const PIQUETS_OTHER = "/images/site/photos-materiaux/piquets-en-robiniers-faux-acacia/2.webp";
const UNRELATED = "/images/site/photos-materiaux/barrieres-en-bois/barrieres-anglaises/1.webp";

describe("photos de famille", () => {
  it("garde la photo d'origine de la famille", () => {
    expect(galleryCanonicalSrcs(PIQUETS_GALLERY)).toEqual([PIQUETS_DEFAULT]);
    expect(getFamilyImage(PIQUETS, "Piquets bois", EMPTY_IMAGE_LIBRARY).src).toBe(PIQUETS_DEFAULT);
  });

  it("affiche les 10 familles dans l'admin, y compris celles sans photo", () => {
    const galleries = listAdminGalleries(EMPTY_IMAGE_LIBRARY);
    const familyGalleries = galleries.filter((gallery) => gallery.categoryId === "page-catalogue");
    expect(familyGalleries).toHaveLength(10);
    expect(familyGalleries.some((gallery) => gallery.id === ELECTRIQUE_GALLERY && gallery.images.length === 0)).toBe(
      true,
    );
    expect(galleryCanonicalSrcs(ELECTRIQUE_GALLERY)).toEqual([]);
    expect(galleryCanonicalSrcs("famille::inconnue")).toBeNull();
  });

  it("remplace la couverture par une autre photo de la famille", () => {
    const choices = familyPhotoChoices(PIQUETS, EMPTY_IMAGE_LIBRARY);
    expect(choices.some((photo) => photo.src === PIQUETS_OTHER)).toBe(true);
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      { id: PIQUETS_GALLERY, srcs: [PIQUETS_OTHER], captions: [{ src: PIQUETS_OTHER, alt: "Piquet en situation" }] },
    ]);
    expect(library.galleries[PIQUETS_GALLERY]).toEqual([PIQUETS_OTHER]);
    expect(library.added[PIQUETS_GALLERY]).toBeUndefined();
    expect(library.removed[PIQUETS_GALLERY]).toEqual([PIQUETS_DEFAULT]);
    expect(getFamilyImage(PIQUETS, "Piquets bois", library).src).toBe(PIQUETS_OTHER);
    expect(getFamilyImage(PIQUETS, "Piquets bois", library).alt).toBe("Piquet en situation");

    const restored = parseImageLibrary(serializeImageLibrary(library));
    expect(getFamilyImage(PIQUETS, "Piquets bois", restored).src).toBe(PIQUETS_OTHER);
  });

  it("accepte une photo envoyée pour une famille encore vide", () => {
    const uploaded = "/images/admin/famille-materiel-electrique/photo.jpg";
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      { id: ELECTRIQUE_GALLERY, srcs: [uploaded], added: [{ src: uploaded, alt: "Poste de clôture" }] },
    ]);
    expect(getFamilyImage(ELECTRIQUE, "Matériel électrique", library)).toEqual({
      src: uploaded,
      alt: "Poste de clôture",
      hint: uploaded,
    });
  });

  it("laisse le placeholder si la famille n'a pas de photo", () => {
    expect(getFamilyImage(ELECTRIQUE, "Matériel électrique", EMPTY_IMAGE_LIBRARY)).toEqual({
      src: null,
      alt: "Matériel électrique",
      hint: "public/images/families/materiel-electrique.jpg",
    });
    const cleared = applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id: PIQUETS_GALLERY, srcs: [] }]);
    expect(getFamilyImage(PIQUETS, "Piquets bois", cleared).src).toBeNull();
  });

  it("ne change pas la couverture quand la galerie d'articles change", () => {
    const articleSrcs = galleryCanonicalSrcs(PIQUETS) ?? [];
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id: PIQUETS, srcs: [...articleSrcs].reverse() }]);
    expect(getFamilyImage(PIQUETS, "Piquets bois", library).src).toBe(PIQUETS_DEFAULT);
    const withoutFirst = applyImageOrders(library, [{ id: PIQUETS, srcs: articleSrcs.slice(1) }]);
    expect(getFamilyImage(PIQUETS, "Piquets bois", withoutFirst).src).toBe(PIQUETS_DEFAULT);
  });

  it("accepte une photo de famille déjà en ligne et refuse une photo étrangère sur une galerie d'articles", () => {
    expect(() =>
      applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id: PIQUETS_GALLERY, srcs: [PIQUETS_OTHER] }]),
    ).not.toThrow();
    expect(() =>
      applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id: PIQUETS, srcs: [UNRELATED] }]),
    ).toThrow(/ajoutée/i);
    expect(() =>
      applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id: PIQUETS_GALLERY, srcs: [UNRELATED] }]),
    ).toThrow(/ajoutée/i);
    expect(() =>
      applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id: PIQUETS_GALLERY, srcs: [PIQUETS_DEFAULT, PIQUETS_OTHER] }]),
    ).toThrow(/une photo/i);
  });

  it("compose une seule photo de famille après réutilisation", () => {
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id: PIQUETS_GALLERY, srcs: [PIQUETS_OTHER] }]);
    const visible = composeGallery(
      [{ src: PIQUETS_DEFAULT, alt: "origine" }],
      library,
      PIQUETS_GALLERY,
    );
    expect(visible).toHaveLength(1);
    expect(visible[0]?.src).toBe(PIQUETS_OTHER);
  });

  it("accepte une galerie de famille à la publication, sans photo site dans added", () => {
    const uploaded = "/images/admin/famille-materiel-electrique/photo.jpg";
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        imageOrders: [
          {
            id: PIQUETS_GALLERY,
            srcs: [PIQUETS_OTHER],
            captions: [{ src: PIQUETS_OTHER, alt: "Piquet en situation" }],
          },
        ],
      }).success,
    ).toBe(true);
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        imageOrders: [
          {
            id: ELECTRIQUE_GALLERY,
            srcs: [uploaded],
            added: [{ src: uploaded, alt: "Poste de clôture" }],
            captions: [{ src: uploaded, alt: "Poste de clôture" }],
          },
        ],
        uploads: [{ src: uploaded, content: "a".repeat(32) }],
      }).success,
    ).toBe(true);
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        imageOrders: [{ id: PIQUETS_GALLERY, srcs: [PIQUETS_DEFAULT, PIQUETS_OTHER] }],
      }).success,
    ).toBe(false);
  });

  it("n'offre pas les dessins techniques parmi les photos de famille", () => {
    const choices = familyPhotoChoices("morel-wire-grillages-barbeles-et-fils-galvanises", EMPTY_IMAGE_LIBRARY);
    expect(choices.length).toBeGreaterThan(0);
    expect(choices.every((photo) => !photo.src.includes("/recap"))).toBe(true);
    expect(choices.some((photo) => photo.alt.toLocaleLowerCase("fr").includes("dessin technique"))).toBe(false);
    expect(choices.some((photo) => photo.src.includes("/produit/"))).toBe(true);
  });

  it("ne supprime un JPEG admin du carrousel que s'il n'est plus utilisé", () => {
    const carousel = "/images/admin/home-carousel/hero.jpg";
    const family = "/images/admin/famille-materiel-electrique/photo.jpg";
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      { id: ELECTRIQUE_GALLERY, srcs: [family], added: [{ src: family, alt: "Poste" }] },
    ]);
    expect(removedCarouselUploads([carousel, family], [family], [])).toEqual([carousel]);
    expect(removedCarouselUploads([carousel], [], [family])).toEqual([carousel]);
    expect(removedCarouselUploads([carousel], [carousel], [])).toEqual([]);
    expect(removedAdminUploads(library, EMPTY_IMAGE_LIBRARY, [family])).toEqual([]);
    expect(removedAdminUploads(library, EMPTY_IMAGE_LIBRARY, [])).toEqual([family]);
  });
});
