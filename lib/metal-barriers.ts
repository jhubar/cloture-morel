export const METAL_BARRIER_CATEGORY_IDS = [
  "barrieres-fixes-en-7-tubes-h-120-cm",
  "barrieres-extensibles-en-5-tubes-h-120-cm",
  "barrieres-demi-grillagees-h-120-cm",
  "barrieres-entierement-grillagees-h-150-cm-et-h-180-cm",
  "poteaux-galvanises-pour-barrieres",
  "quincailleries-pour-barrieres-galvanisees",
  "passage-canadien",
  "fabrication-sur-mesure-barrieres-galvanisees",
] as const;

export function isMetalBarrierCategoryId(categoryId: string | null | undefined): boolean {
  return (
    categoryId === "barrieres-fixes-en-7-tubes-h-120-cm" ||
    categoryId === "barrieres-extensibles-en-5-tubes-h-120-cm" ||
    categoryId === "barrieres-demi-grillagees-h-120-cm" ||
    categoryId === "barrieres-entierement-grillagees-h-150-cm-et-h-180-cm" ||
    categoryId === "poteaux-galvanises-pour-barrieres" ||
    categoryId === "quincailleries-pour-barrieres-galvanisees" ||
    categoryId === "passage-canadien" ||
    categoryId === "fabrication-sur-mesure-barrieres-galvanisees"
  );
}

export function poteauModeleFromReference(reference: string): "Support" | "Récepteur" | null {
  const value = reference.trim();
  if (/^support\b/i.test(value)) return "Support";
  if (/^r[ée]cepteur\b/i.test(value)) return "Récepteur";
  return null;
}

/** Référence catalogue, ou taille quand la référence est vide (passage canadien). */
export function catalogProductReference(product: {
  reference?: string | null;
  details?: { taille?: string } | null;
}): string {
  return (product.reference ?? "").trim() || product.details?.taille?.trim() || "";
}
