import { getCategoryById, publicProducts } from "@/lib/catalog";
import { parsePiquetReference } from "@/lib/product-variants";
import type { Product } from "@/lib/types";

/**
 * Secours si le catalogue n'a pas encore la gamme piquets.
 * La liste utilisée est celle du catalogue, pour suivre les longueurs publiées.
 */
export const PIQUET_ROUND_COMBINATIONS: ReadonlyArray<{
  dimension: string;
  section: string;
}> = [
  { dimension: "160 cm", section: "8/10 cm" },
  { dimension: "160 cm", section: "10/12 cm" },
  { dimension: "180 cm", section: "8/10 cm" },
  { dimension: "180 cm", section: "10/12 cm" },
  { dimension: "200 cm", section: "8/10 cm" },
  { dimension: "200 cm", section: "10/12 cm" },
  { dimension: "250 cm", section: "8/10 cm" },
  { dimension: "250 cm", section: "10/12 cm" },
  { dimension: "300 cm", section: "10/12 cm" },
  { dimension: "350 cm", section: "10/12 cm" },
  { dimension: "350 cm", section: "12/14 cm" },
  { dimension: "450 cm", section: "12/14 cm" },
] as const;

/** Couples longueur × diamètre des piquets robinier publiés dans le catalogue. */
export function listPiquetRoundCombinations(): ReadonlyArray<{
  dimension: string;
  section: string;
}> {
  const products = getCategoryById("piquets-en-robiniers-faux-acacia-ronds")?.products ?? [];
  if (products.length === 0) return PIQUET_ROUND_COMBINATIONS;
  const fromCatalog = publicProducts(products).flatMap((product) => {
    const parsed = parsePiquetReference(product.reference ?? "");
    return parsed ? [{ dimension: parsed.longueur, section: parsed.diametre }] : [];
  });
  return fromCatalog;
}

function piquetComboKeys(): Set<string> {
  return new Set(
    listPiquetRoundCombinations().map(({ dimension, section }) => `${section}|${dimension}`),
  );
}

/** True when the variant uses a piquet longueur × diamètre pair. */
export function isPiquetRoundVariant(product: Product): boolean {
  const section = product.details?.section?.trim();
  const dimension = product.details?.dimension?.trim();
  if (!section || !dimension) return false;
  return piquetComboKeys().has(`${section}|${dimension}`);
}

export interface RoundPostVariantOptions {
  article: string;
  tete?: string;
  mortaises?: string;
  info?: string;
}

/** Build equestre-format variants for round posts (sans mortaise). */
export function buildPiquetRoundSansMortaiseVariants({
  article,
  tete = "Plate",
  info = "Avec pointes",
}: RoundPostVariantOptions): Product[] {
  return listPiquetRoundCombinations().map(({ dimension, section }) => ({
    id: `validation-${article}-${section}-${dimension}-Sans-${info}`,
    label: `${article} — ${section} — ${dimension}`,
    article,
    reference: section,
    prixUnitaireHTVA: 0,
    disponibilite: "Sur commande" as const,
    details: { section, dimension, tete, mortaises: "Sans", info },
  }));
}

/** Mortised round posts: diamètre 12/14 cm, hauteur selon le nombre de mortaises. */
export function buildPiquetRoundMortisedVariants({
  article,
  tete = "Plate",
  info = "Avec pointes",
}: RoundPostVariantOptions): Product[] {
  return [
    { dimension: "200 cm", mortaises: "2" },
    { dimension: "225 cm", mortaises: "3" },
  ].map(({ dimension, mortaises }) => ({
    id: `validation-${article}-12/14 cm-${dimension}-${mortaises}-${info}`,
    label: `${article} — 12/14 cm — ${dimension}`,
    article,
    reference: "12/14 cm",
    prixUnitaireHTVA: 0,
    disponibilite: "Sur commande" as const,
    details: {
      section: "12/14 cm",
      dimension,
      tete,
      mortaises,
      info,
    },
  }));
}
