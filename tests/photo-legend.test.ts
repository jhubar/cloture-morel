import { describe, expect, it } from "vitest";

import { legendLooksLikeFilename } from "@/lib/admin/photo-legend";

describe("légendes photo", () => {
  it("repère les légendes qui ressemblent à un nom de fichier ou à un dump d'appareil", () => {
    expect(legendLooksLikeFilename("10")).toBe(true);
    expect(legendLooksLikeFilename("IMG 8969")).toBe(true);
    expect(legendLooksLikeFilename("PHOTO 2026 06 23 21 10 05")).toBe(true);
    expect(legendLooksLikeFilename("IMG 8967 1")).toBe(true);
    expect(legendLooksLikeFilename("20210428 115200")).toBe(true);
    expect(legendLooksLikeFilename("IMG_8969.jpg")).toBe(true);
    expect(legendLooksLikeFilename("DSC 1234")).toBe(true);
  });

  it("laisse les légendes rédigées sans alerte", () => {
    expect(legendLooksLikeFilename("Verrous de sol en option")).toBe(false);
    expect(legendLooksLikeFilename("12 cartouches de gaz pour clameuse Senco GT 40 FS")).toBe(false);
    expect(legendLooksLikeFilename("150 mm intérieur")).toBe(false);
    expect(legendLooksLikeFilename("Gripple T-clip")).toBe(false);
    expect(legendLooksLikeFilename("Image d'une barrière galvanisée demi-grillagée fixée sur poteaux galvanisés")).toBe(
      false,
    );
    expect(legendLooksLikeFilename("Photo de la clôture posée")).toBe(false);
    expect(legendLooksLikeFilename("")).toBe(false);
  });
});
