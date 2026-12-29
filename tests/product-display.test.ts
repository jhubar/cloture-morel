import { describe, expect, it } from "vitest";

import {
  getProductDetailRows,
  getProductNote,
} from "@/lib/product-display";
import type { Product } from "@/lib/types";

function product(details?: Product["details"]): Product {
  return {
    id: "outillage-note",
    label: "Enfonce pieux hydraulique / brise roche — VHD 90S",
    article: "Enfonce pieux hydraulique / brise roche",
    reference: "VHD 90S",
    prixUnitaireHTVA: 3350,
    disponibilite: "Sur commande",
    details,
  };
}

describe("notes produit", () => {
  it("lit la note saisie dans l’admin", () => {
    expect(
      getProductNote(
        product({
          note: "Enfonce pieux / brise roche pour pelle de 0,75 - 2 tonnes.",
        }),
      ),
    ).toBe("Enfonce pieux / brise roche pour pelle de 0,75 - 2 tonnes.");
  });

  it("ignore une note vide", () => {
    expect(getProductNote(product({ note: "   " }))).toBeNull();
    expect(getProductNote(product())).toBeNull();
  });

  it("n’inclut pas la note dans les caractéristiques", () => {
    expect(
      getProductDetailRows(
        product({
          note: "Pack complet",
          conditionnement: "1 seau de 2700 clames",
          nombre_par_palette: "100",
        }),
      ),
    ).toEqual([{ label: "Pièces par palette", value: "100" }]);
  });
});
