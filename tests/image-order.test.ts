import { describe, expect, it } from "vitest";

import { applyImageOrders } from "@/lib/admin/images";
import { galleryCanonicalSrcs } from "@/lib/assets";
import { composeGallery, EMPTY_IMAGE_LIBRARY, orderImages, sameImageOrder } from "@/lib/image-order";
import { equestreOptionGalleryId } from "@/lib/equestre-photos";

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
});
