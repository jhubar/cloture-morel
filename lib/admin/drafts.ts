import { readOutillagePackaging } from "@/lib/admin/outillage";
import { formatBelgianAmount, isPriceLabel, type PriceDraft } from "@/lib/admin/prices";
import type { AdminRow } from "@/lib/admin/rows";

export function initialDraft(row: AdminRow): PriceDraft {
  const truck =
    row.prixCamionCompletHTVA != null ? formatBelgianAmount(row.prixCamionCompletHTVA) : "";
  const packaging =
    row.format === "outillage"
      ? readOutillagePackaging({
          quantite_pack: row.quantitePack ?? undefined,
          quantite_carton: row.quantiteCarton ?? undefined,
          conditionnement: row.conditionnement ?? undefined,
        })
      : null;
  const identity = {
    label: row.label,
    dimension: row.reference,
    quantity:
      packaging?.mode === "pack"
        ? packaging.piecesParSachet
        : (row.piecesPerPalette != null && /^\d+$/.test(row.piecesPerPalette.trim())
            ? row.piecesPerPalette
            : undefined) ??
          (row.quantitePack != null && /^\d+$/.test(row.quantitePack.trim()) ? row.quantitePack : undefined),
    carton: packaging?.mode === "pack" ? packaging.piecesParCarton : row.quantiteCarton ?? undefined,
    availability: row.disponibilite ?? "",
    ...(packaging
      ? {
          packagingMode: packaging.mode,
          conditionnement: packaging.conditionnement,
          contenu: packaging.contenu,
          note: row.note ?? "",
        }
      : {}),
  };
  if (typeof row.prixUnitaireHTVA === "string" && isPriceLabel(row.prixUnitaireHTVA)) {
    return { ...identity, mode: row.prixUnitaireHTVA, amount: "", truck };
  }
  return {
    ...identity,
    mode: "amount",
    amount: typeof row.prixUnitaireHTVA === "number" ? formatBelgianAmount(row.prixUnitaireHTVA) : "",
    truck,
  };
}
