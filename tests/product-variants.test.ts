import { describe, expect, it } from "vitest";

import { getAxisOptions, getVariantAxesForGroup, parsePiquetReference } from "@/lib/product-variants";
import type { Product } from "@/lib/types";

function piquet(longueur: string, diametre: string): Product {
  return {
    id: `${longueur}-${diametre}`,
    label: `Piquet — ${longueur} ${diametre}`,
    article: "Piquet",
    reference: `${longueur} diamètre ${diametre}`,
    prixUnitaireHTVA: 1,
    disponibilite: "En stock",
  };
}

describe("référence de piquet", () => {
  it("ignore une référence absente", () => {
    expect(parsePiquetReference(null)).toBeNull();
    expect(parsePiquetReference("")).toBeNull();
  });
});

describe("options des piquets", () => {
  const variants = [
    piquet("160 cm", "8/10 cm"),
    piquet("250 cm", "10/12 cm"),
    piquet("450 cm", "12/14 cm"),
  ];
  const axes = getVariantAxesForGroup(variants, "palette");

  it("affiche 450 cm même quand le diamètre courant est 8/10", () => {
    expect(
      getAxisOptions(
        variants,
        axes,
        "longueur",
        { longueur: "160 cm", diametre: "8/10 cm" },
        "palette",
      ),
    ).toEqual(["160 cm", "250 cm", "450 cm"]);
  });

  it("ne propose que le diamètre compatible avec la longueur choisie", () => {
    expect(
      getAxisOptions(
        variants,
        axes,
        "diametre",
        { longueur: "450 cm", diametre: "8/10 cm" },
        "palette",
      ),
    ).toEqual(["12/14 cm"]);
  });
});
