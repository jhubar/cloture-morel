import { describe, expect, it } from "vitest";

import { assertJpegPhoto } from "@/lib/admin/jpeg";
import { applyImageOrders } from "@/lib/admin/images";
import { EMPTY_IMAGE_LIBRARY } from "@/lib/image-order";

function jpeg(width: number, height: number): string {
  const bytes = Buffer.from([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08,
    (height >> 8) & 0xff, height & 0xff,
    (width >> 8) & 0xff, width & 0xff,
    0x01, 0x01, 0x11, 0x00, 0xff, 0xd9,
  ]);
  return Buffer.concat([bytes, Buffer.alloc(20)]).toString("base64");
}

describe("photos JPEG", () => {
  it("accepte un JPEG réduit et refuse un autre fichier ou une photo trop grande", () => {
    expect(() => assertJpegPhoto(jpeg(1400, 900))).not.toThrow();
    expect(() => assertJpegPhoto(Buffer.from("89504e470d0a1a0a".padEnd(64, "0"), "hex").toString("base64"))).toThrow(
      /JPEG/,
    );
    expect(() => assertJpegPhoto(jpeg(2000, 100))).toThrow(/réduite/);
  });

  it("autorise une fiche matériel neuve sans photo, puis avec une photo", () => {
    const id = "materiel::materiel-broyeur";
    expect(applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id, srcs: [] }]).added[id]).toBeUndefined();
    const src = "/images/admin/materiel-broyeur/photo.jpg";
    const next = applyImageOrders(EMPTY_IMAGE_LIBRARY, [{ id, srcs: [src], added: [{ src, alt: "Broyeur" }] }]);
    expect(next.added[id]).toEqual([{ src, alt: "Broyeur" }]);
  });
});
