import { galleryCanonicalSrcs } from "@/lib/assets";
import { PricePatchError } from "@/lib/admin/prices";
import { sameImageOrder } from "@/lib/image-order";

export interface ImageOrderChange {
  id: string;
  srcs: string[];
}

/** Enregistre l'ordre demandé. Un ordre identique au code retire la surcharge. */
export function applyImageOrders(
  current: Record<string, string[]>,
  changes: ImageOrderChange[],
): Record<string, string[]> {
  const next = { ...current };
  const seen = new Set<string>();
  for (const change of changes) {
    if (seen.has(change.id)) throw new PricePatchError("La même galerie est modifiée deux fois.");
    seen.add(change.id);
    const canonical = galleryCanonicalSrcs(change.id);
    if (!canonical || canonical.length < 2) throw new PricePatchError("Galerie inconnue.");
    const unique = new Set(change.srcs);
    const allowed = new Set(canonical);
    const samePhotos =
      unique.size === canonical.length &&
      change.srcs.length === canonical.length &&
      change.srcs.every((src) => allowed.has(src));
    if (!samePhotos) throw new PricePatchError("L'ordre des photos est invalide.");
    if (sameImageOrder(canonical, change.srcs)) delete next[change.id];
    else next[change.id] = change.srcs;
  }
  return next;
}
