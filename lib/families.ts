import {
  DoorClosed,
  DoorOpen,
  EyeOff,
  Fence,
  LayoutGrid,
  Tractor,
  TreePine,
  Warehouse,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { getCategoryTree, publicProducts } from "@/lib/catalog";
import type { CategoryNode } from "@/lib/types";

/**
 * Customer-facing "families" layer on top of the catalog tree.
 *
 * The catalog uses technical category titles ("Piquets en robiniers faux
 * acacia ronds", "Morel Wire", "Pin traités Nobifix") that don't speak to a
 * first-time homeowner. This module maps each navigation group (a CategoryNode
 * keyed by parent id, or a standalone category id) to a plain-language label,
 * a short real-world description and an icon, so the catalogue can open on a
 * friendly grid of choices instead of a wall of jargon. The technical title is
 * kept as a subtitle for people who already know what they want.
 *
 * Keys MUST match the ids returned by getCategoryTree() (catalog parent ids /
 * standalone category ids). When a new family appears in the catalog without an
 * entry here, getFamilies() falls back to the technical title + a generic icon.
 */
export interface FamilyMeta {
  /** Plain-language, customer-friendly name shown first. */
  label: string;
  /** Short helper sentence describing the real-world use. */
  description: string;
  icon: LucideIcon;
}

const FAMILY_META: Record<string, FamilyMeta> = {
  "piquets-en-robiniers-faux-acacia-ronds": {
    label: "Piquets bois",
    description:
      "Supports robustes en acacia pour clôtures, vignes, potagers et tuteurage.",
    icon: TreePine,
  },
  "morel-wire-grillages-barbeles-et-fils-galvanises": {
    label: "Grillages & fils",
    description:
      "Pour délimiter et clôturer un terrain : mailles, barbelés et fils galvanisés.",
    icon: LayoutGrid,
  },
  "barrieres-galvanisees": {
    label: "Barrières métal",
    description:
      "Barrières d'accès galvanisées pour champs et parcelles, avec poteaux et quincaillerie.",
    icon: DoorOpen,
  },
  "barrieres-anglaises": {
    label: "Barrières bois",
    description:
      "Barrières anglaises décoratives en bois exotique, poteaux et accessoires.",
    icon: DoorClosed,
  },
  "brandes-de-bruyere": {
    label: "Brise-vue naturel",
    description:
      "Brande de bruyère 100 % opaque pour s'isoler des regards en toute discrétion.",
    icon: EyeOff,
  },
  "outillage-et-accessoires-clotures": {
    label: "Outillage & accessoires",
    description:
      "Tout le nécessaire pour poser, tendre et entretenir vos clôtures.",
    icon: Wrench,
  },
  "materiel-electrique": {
    label: "Matériel électrique",
    description:
      "Équipements électriques pour vos clôtures et installations.",
    icon: Zap,
  },
  "abris-et-boxes": {
    label: "Abris et boxes",
    description:
      "Abris et boxes pour animaux et rangement.",
    icon: Warehouse,
  },
  "ganivelles-en-robiniers-faux-acacia": {
    label: "Ganivelles bois",
    description:
      "Clôture à lattes en acacia, idéale pour jardins, allées et bords de mer.",
    icon: Fence,
  },
  "cloture-equestre": {
    label: "Clôture équestre",
    description:
      "Solutions pour prairies et chevaux : post & rail acacia, pin traité Nobifix et bois exotique.",
    icon: Tractor,
  },
};

/** Ordre d'affichage des familles dans le catalogue (grille, navigation, accueil). */
const FAMILY_ORDER: string[] = [
  "piquets-en-robiniers-faux-acacia-ronds",
  "morel-wire-grillages-barbeles-et-fils-galvanises",
  "cloture-equestre",
  "barrieres-galvanisees",
  "barrieres-anglaises",
  "ganivelles-en-robiniers-faux-acacia",
  "brandes-de-bruyere",
  "outillage-et-accessoires-clotures",
  "materiel-electrique",
  "abris-et-boxes",
];

const FALLBACK_ICON: LucideIcon = Fence;

/**
 * Familles dont la phrase d'accroche publique suit la description éditée
 * dans l'admin (notes du catalogue), au lieu du texte figé de FAMILY_META.
 */
const CATALOG_DESCRIPTION_FAMILY_IDS = new Set([
  "materiel-electrique",
  "abris-et-boxes",
]);

/** A navigation family enriched with customer-friendly presentation data. */
export interface Family extends CategoryNode {
  /** Customer-friendly label (shown first). */
  label: string;
  /** Original technical title, shown as a subtitle. */
  techTitle: string;
  description: string;
  /**
   * Paragraphes issus de la description admin. Vide quand l'accroche
   * vient uniquement de FAMILY_META.
   */
  descriptionNotes: string[];
  icon: LucideIcon;
  /** Total products across all sub-categories of the family. */
  productCount: number;
}

function catalogFamilyNotes(node: CategoryNode): string[] {
  return node.categories.flatMap((category) =>
    category.notes.map((note) => note.trim()).filter(Boolean),
  );
}

function familyDescription(
  node: CategoryNode,
  fallback: string,
): { description: string; descriptionNotes: string[] } {
  if (!CATALOG_DESCRIPTION_FAMILY_IDS.has(node.id)) {
    return { description: fallback, descriptionNotes: [] };
  }
  const notes = catalogFamilyNotes(node);
  if (notes.length === 0) {
    return { description: fallback, descriptionNotes: [] };
  }
  return { description: notes[0] ?? fallback, descriptionNotes: notes };
}

/** Build the list of families from the catalog tree + presentation metadata. */
export function getFamilies(): Family[] {
  const families = getCategoryTree().map((node) => {
    const meta = FAMILY_META[node.id];
    const productCount = node.categories.reduce(
      (sum, category) => sum + publicProducts(category.products).length,
      0,
    );
    const copy = familyDescription(node, meta?.description ?? "");
    return {
      ...node,
      label: meta?.label ?? node.title,
      techTitle: node.title,
      description: copy.description,
      descriptionNotes: copy.descriptionNotes,
      icon: meta?.icon ?? FALLBACK_ICON,
      productCount,
    };
  });

  const orderIndex = new Map(FAMILY_ORDER.map((id, index) => [id, index]));

  return families.sort((a, b) => {
    const ia = orderIndex.get(a.id);
    const ib = orderIndex.get(b.id);
    if (ia !== undefined && ib !== undefined) return ia - ib;
    if (ia !== undefined) return -1;
    if (ib !== undefined) return 1;
    return a.label.localeCompare(b.label, "fr");
  });
}

export function getFamilyById(id: string): Family | undefined {
  return getFamilies().find((family) => family.id === id);
}

/** Resolve the family that contains a given (technical) category id. */
export function getFamilyForCategory(categoryId: string): Family | undefined {
  return getFamilies().find((family) =>
    family.categories.some((category) => category.id === categoryId),
  );
}
