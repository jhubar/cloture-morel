import { describe, expect, it } from "vitest";

import { applyImageOrders } from "@/lib/admin/images";
import { galleryCanonicalSrcs } from "@/lib/assets";
import { composeGallery, EMPTY_IMAGE_LIBRARY, orderImages, sameImageOrder } from "@/lib/image-order";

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
});
