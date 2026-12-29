import { describe, expect, it } from "vitest";

import { applyImageOrders } from "@/lib/admin/images";
import {
  galleryCanonicalSrcs,
  getCategoryImagesForSelection,
  listAdminGalleries,
  selectionForProductPhotos,
} from "@/lib/assets";
import { isAtelierGalleryId, MAX_ATELIER_GALLERY_PHOTOS } from "@/lib/atelier-gallery";
import { composeGallery, EMPTY_IMAGE_LIBRARY, orderImages, sameImageOrder, savedImageLibrary } from "@/lib/image-order";
import { equestreOptionGalleryId } from "@/lib/equestre-photos";
import { publishPricesSchema } from "@/lib/validation";

function adminPhotos(count: number, folder: string) {
  return Array.from({ length: count }, (_, index) => {
    const src = `/images/admin/${folder}/photo-${String(index + 1).padStart(2, "0")}.jpg`;
    return { src, alt: `Photo ${index + 1}` };
  });
}

describe("ordre des photos", () => {
  it("place la photo choisie en premier et garde les autres ensuite", () => {
    const images = [
      { src: "/a.webp", alt: "a" },
      { src: "/b.webp", alt: "b" },
      { src: "/c.webp", alt: "c" },
    ];
    expect(orderImages(images, ["/c.webp", "/a.webp"]).map((image) => image.src)).toEqual([
      "/c.webp",
      "/a.webp",
      "/b.webp",
    ]);
  });

  it("ignore un chemin inconnu", () => {
    expect(orderImages([{ src: "/a.webp" }, { src: "/b.webp" }], ["/inconnu.webp", "/b.webp"]).map((image) => image.src)).toEqual([
      "/b.webp",
      "/a.webp",
    ]);
  });

  it("accepte une permutation des photos de piquets et refuse une photo en trop", () => {
    const id = "piquets-en-robiniers-faux-acacia-ronds";
    const srcs = galleryCanonicalSrcs(id);
    expect(srcs).not.toBeNull();
    const reversed = [...(srcs ?? [])].reverse();
    expect(sameImageOrder(srcs ?? [], reversed)).toBe(false);
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id, srcs: reversed }]);
    expect(library.galleries[id]).toEqual(reversed);
    expect(() =>
      applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id, srcs: [...reversed, "/extra.webp"] }]),
    ).toThrow(/ajoutée/i);
  });

  it("retire une photo du code et ajoute une photo envoyée", () => {
    const id = "piquets-en-robiniers-faux-acacia-ronds";
    const srcs = galleryCanonicalSrcs(id) ?? [];
    const uploaded = "/images/admin/piquets/photo.jpg";
    const next = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      {
        id,
        srcs: [uploaded, ...srcs.slice(1)],
        added: [{ src: uploaded, alt: "Nouveau piquet" }],
      },
    ]);
    expect(next.removed[id]).toEqual([srcs[0]]);
    expect(next.added[id]).toEqual([{ src: uploaded, alt: "Nouveau piquet" }]);
    const visible = composeGallery(
      srcs.map((src) => ({ src, alt: src })),
      next,
      id,
    ).map((image) => image.src);
    expect(visible[0]).toBe(uploaded);
    expect(visible).not.toContain(srcs[0]);
  });

  it("retire toutes les photos d'une galerie du catalogue", () => {
    const id = "piquets-en-robiniers-faux-acacia-ronds";
    const srcs = galleryCanonicalSrcs(id) ?? [];
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id, srcs: [] }]);
    expect(library.removed[id]).toEqual(srcs);
    expect(
      composeGallery(
        srcs.map((src) => ({ src, alt: src })),
        library,
        id,
      ),
    ).toEqual([]);
  });

  it("remplace la légende d'une photo sans changer l'ordre", () => {
    const id = "piquets-en-robiniers-faux-acacia-ronds";
    const srcs = galleryCanonicalSrcs(id) ?? [];
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      { id, srcs, captions: [{ src: srcs[0], alt: "Piquets d'acacia" }] },
    ]);
    const visible = composeGallery(
      srcs.map((src) => ({ src, alt: "vue" })),
      library,
      id,
    );
    expect(visible[0].alt).toBe("Piquets d'acacia");
    expect(library.galleries[id]).toBeUndefined();
  });

  it("accepte une légende de 240 caractères", () => {
    const id = "piquets-en-robiniers-faux-acacia-ronds";
    const srcs = galleryCanonicalSrcs(id) ?? [];
    const alt = "A".repeat(240);
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      { id, srcs, captions: [{ src: srcs[0], alt }] },
    ]);
    expect(library.captions[id]?.[0]?.alt).toBe(alt);
    expect(() =>
      applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id, srcs, captions: [{ src: srcs[0], alt: "A".repeat(241) }] }]),
    ).toThrow(/invalide/i);
  });

  it("accepte la photo d'une tête de poteau équestre", () => {
    const id = equestreOptionGalleryId("tete", "acacia::post-and-rail-poteaux::Poteaux rectangulaires::Tête plate");
    expect(galleryCanonicalSrcs(id)).toEqual([]);
    const src = "/images/admin/equestre-tete-acacia/photo.jpg";
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      { id, srcs: [src], added: [{ src, alt: "Tête plate" }] },
    ]);
    expect(composeGallery<{ src: string | null; alt: string }>([], library, id)[0]).toEqual({
      src,
      alt: "Tête plate",
      hint: "",
    });
  });

  it.each([
    ["Clames Senco 33 mm", "Clames 33 mm", "/images/admin/outillage-et-accessoires-clotures-clames-33-mm/my17ailuizih.jpg"],
    ["Clames Senco 40 mm", "Clames 40 mm", "/images/admin/outillage-et-accessoires-clotures-clames-40-mm/my7cuf9ibmzs.jpg"],
    ["Cartouche de gaz pour Senco GT 40FS", "Cartouche de gaz", "/images/admin/outillage-et-accessoires-clotures-cartouche-de-gaz/my17e2wjwo6a.jpg"],
    [
      "Carton de 12 cartouches de gaz pour Senco GT 40 FS",
      "Carton de cartouches de gaz",
      "/images/admin/outillage-et-accessoires-clotures-carton-de-cartouches-de-ga/my17ehplssss.jpg",
    ],
  ])("retrouve la photo de %s grâce à la clé photo", (reference, photoKey, src) => {
    const categoryId = "outillage-et-accessoires-clotures";
    const renamed = getCategoryImagesForSelection(categoryId, { reference });
    expect(renamed[0]?.src).toBeNull();
    expect(renamed[0]?.src ?? "").not.toContain("/stockade/st-315i/");

    const linked = getCategoryImagesForSelection(
      categoryId,
      selectionForProductPhotos(categoryId, { reference }, { reference, photoKey }),
    );
    expect(linked).toHaveLength(1);
    expect(linked[0]?.src).toBe(src);
  });

  it("affiche le nom actuel de l'article sur la galerie admin", () => {
    const gallery = listAdminGalleries(savedImageLibrary(), [
      {
        categoryId: "outillage-et-accessoires-clotures",
        reference: "Clames Senco 33 mm",
        photoKey: "Clames 33 mm",
      },
    ]).find((item) => item.id === "outillage-et-accessoires-clotures::Clames 33 mm");
    expect(gallery?.label).toBe("Clames Senco 33 mm");
  });

  it("ne reprend pas la photo d'un autre article quand la galerie manque", () => {
    const demi = getCategoryImagesForSelection("barrieres-demi-grillagees-h-120-cm", { reference: "600 cm" });
    expect(demi[0]?.src).toBeNull();
    expect(demi.some((slot) => slot.src?.includes("barrieres-demi-grillagees-h-120-cm-120-cm"))).toBe(false);

    const kit = getCategoryImagesForSelection("ganivelles-en-robiniers-faux-acacia", {
      reference: "Kit quincailleries pour portillons",
    });
    expect(kit[0]?.src).toBeNull();
    expect(kit.some((slot) => slot.src?.includes("/ganivelles/"))).toBe(false);
  });

  it("garde une galerie admin vide pour un article sans photo d'origine", () => {
    const galleries = listAdminGalleries(savedImageLibrary());
    expect(galleries.some((gallery) => gallery.id === "barrieres-demi-grillagees-h-120-cm::600 cm")).toBe(true);
    expect(galleries.some((gallery) => gallery.id === "ganivelles-en-robiniers-faux-acacia::Kit quincailleries pour portillons")).toBe(
      true,
    );
    expect(galleryCanonicalSrcs("barrieres-demi-grillagees-h-120-cm::600 cm")).toEqual([]);
    expect(galleryCanonicalSrcs("ganivelles-en-robiniers-faux-acacia::Kit quincailleries pour portillons")).toEqual([]);
  });

  it("accepte une photo sur une fiche Ferronnerie ajoutée", () => {
    const id = "materiel::atelier-ferronnerie-portails";
    expect(galleryCanonicalSrcs(id)).toEqual([]);
    expect(galleryCanonicalSrcs("materiel::atelier-ferronnerie-a")).toBeNull();
    expect(listAdminGalleries(savedImageLibrary(), [], ["ferronnerie-portails"]).some((gallery) => gallery.id === id)).toBe(
      true,
    );
    const uploaded = "/images/admin/materiel-atelier-ferronnerie-portails/photo.jpg";
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      { id, srcs: [uploaded], added: [{ src: uploaded, alt: "Portail sur mesure" }] },
    ]);
    expect(library.added[id]).toEqual([{ src: uploaded, alt: "Portail sur mesure" }]);
  });

  it("accepte une photo ajoutée sur une galerie encore vide", () => {
    const id = "barrieres-demi-grillagees-h-120-cm::600 cm";
    const uploaded = "/images/admin/barrieres-demi-grillagees-h-120-cm-600-cm/photo.jpg";
    const library = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      { id, srcs: [uploaded], added: [{ src: uploaded, alt: "Demi-grillagée 600 cm" }] },
    ]);
    expect(library.added[id]).toEqual([{ src: uploaded, alt: "Demi-grillagée 600 cm" }]);
  });

  it("reconnaît les galeries de l'atelier et de la ferronnerie", () => {
    expect(isAtelierGalleryId("materiel::atelier")).toBe(true);
    expect(isAtelierGalleryId("materiel::atelier-bacs-corten")).toBe(true);
    expect(isAtelierGalleryId("materiel::atelier-ferronnerie-portails")).toBe(true);
    expect(isAtelierGalleryId("materiel::autoporteur")).toBe(false);
    expect(isAtelierGalleryId("materiel::materiel-broyeur")).toBe(false);
  });

  it("accepte 35 photos sur une galerie atelier ou ferronnerie", () => {
    const atelierId = "materiel::atelier";
    const canonical = galleryCanonicalSrcs(atelierId) ?? [];
    const extra = adminPhotos(MAX_ATELIER_GALLERY_PHOTOS - canonical.length, "materiel-atelier");
    const atelierSrcs = [...canonical, ...extra.map((photo) => photo.src)];
    const atelier = applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id: atelierId, srcs: atelierSrcs, added: extra }]);
    expect(atelier.added[atelierId]).toHaveLength(extra.length);
    expect(
      composeGallery(
        canonical.map((src) => ({ src, alt: src })),
        atelier,
        atelierId,
      ),
    ).toHaveLength(MAX_ATELIER_GALLERY_PHOTOS);

    const ferronnerieId = "materiel::atelier-ferronnerie-portails";
    const ferronneriePhotos = adminPhotos(MAX_ATELIER_GALLERY_PHOTOS, "materiel-atelier-ferronnerie-portails");
    const ferronnerie = applyImageOrders(EMPTY_IMAGE_LIBRARY, [
      { id: ferronnerieId, srcs: ferronneriePhotos.map((photo) => photo.src), added: ferronneriePhotos },
    ]);
    expect(ferronnerie.added[ferronnerieId]).toHaveLength(MAX_ATELIER_GALLERY_PHOTOS);
  });

  it("refuse plus de 35 photos sur une galerie atelier", () => {
    const id = "materiel::atelier-bacs-corten";
    const photos = adminPhotos(MAX_ATELIER_GALLERY_PHOTOS + 1, "materiel-atelier-bacs-corten");
    expect(() =>
      applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id, srcs: photos.map((photo) => photo.src), added: photos }]),
    ).toThrow(/35 photos/);
  });

  it("autorise 35 photos atelier à la publication et garde les plafonds des autres galeries", () => {
    const atelierPhotos = adminPhotos(MAX_ATELIER_GALLERY_PHOTOS, "materiel-atelier-ferronnerie-portails");
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        imageOrders: [
          {
            id: "materiel::atelier-ferronnerie-portails",
            srcs: atelierPhotos.map((photo) => photo.src),
            added: atelierPhotos,
            captions: atelierPhotos,
          },
        ],
      }).success,
    ).toBe(true);

    const tooMany = adminPhotos(MAX_ATELIER_GALLERY_PHOTOS + 1, "materiel-atelier");
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        imageOrders: [
          {
            id: "materiel::atelier",
            srcs: tooMany.map((photo) => photo.src),
            added: tooMany,
          },
        ],
      }).success,
    ).toBe(false);

    const otherPhotos = adminPhotos(21, "piquets");
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        imageOrders: [
          {
            id: "piquets-en-robiniers-faux-acacia-ronds",
            srcs: otherPhotos.map((photo) => photo.src),
            added: otherPhotos,
          },
        ],
      }).success,
    ).toBe(false);
  });
});
