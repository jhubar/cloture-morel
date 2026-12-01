import { describe, expect, it } from "vitest";

import { applyImageOrders } from "@/lib/admin/images";
import { galleryCanonicalSrcs } from "@/lib/assets";
import { orderImages, sameImageOrder } from "@/lib/image-order";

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
    expect(applyImageOrders({}, [{ id, srcs: reversed }])[id]).toEqual(reversed);
    expect(() => applyImageOrders({}, [{ id, srcs: [...reversed, "/extra.webp"] }])).toThrow(/invalide/i);
  });
});
