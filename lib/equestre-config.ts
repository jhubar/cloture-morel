import equestreData from "@/data/equestre.json";
import type { Product } from "@/lib/types";

export class EquestreConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EquestreConfigError";
  }
}

export interface EquestreTreatment {
  id: string;
  label: string;
}

export interface EquestreAxisLists {
  tetes: string[];
  sections: string[];
  hauteurs: string[];
}

export interface EquestreHeadStyle {
  id: string;
  label: string;
  tete: string;
  requiresMortises?: boolean;
  sansMortaiseOnly?: boolean;
  mortaiseCountOptions?: string[];
  mortisedConstraints?: { tete?: string; section?: string };
  dimensionByMortiseCount?: Record<string, string>;
}

export interface EquestreExtraEssence {
  key: string;
  label: string;
}

export interface EquestreExtraPost {
  id: string;
  essenceKey: string;
  label: string;
  categoryId: string;
  tetes: string[];
  sections: string[];
  hauteurs: string[];
}

export interface EquestreExtraRail {
  id: string;
  essenceKey: string;
  label: string;
  /** Identifiant stable : le nom affiché peut changer sans casser les réglages. */
  article: string;
  categoryId: string;
  lengths: string[];
  sections: string[];
}

export interface EquestreFile {
  hiddenEssenceKeys: string[];
  extraEssences: EquestreExtraEssence[];
  essenceLabels: Record<string, string>;
  treatments: Record<string, EquestreTreatment[]>;
  hiddenPostKeys: string[];
  postLabels: Record<string, string>;
  postAxes: Record<string, EquestreAxisLists>;
  extraPosts: EquestreExtraPost[];
  hiddenRailKeys: string[];
  railLabels: Record<string, string>;
  railLengths: Record<string, string[]>;
  extraRails: EquestreExtraRail[];
  railCounts: Record<string, number[]>;
}

export const EMPTY_EQUESTRE_FILE: EquestreFile = {
  hiddenEssenceKeys: [],
  extraEssences: [],
  essenceLabels: {},
  treatments: {},
  hiddenPostKeys: [],
  postLabels: {},
  postAxes: {},
  extraPosts: [],
  hiddenRailKeys: [],
  railLabels: {},
  railLengths: {},
  extraRails: [],
  railCounts: {},
};

export function equestrePostKey(essenceKey: string, categoryId: string, article: string): string {
  return `${essenceKey}::${categoryId}::${article}`;
}

export function equestreRailKey(essenceKey: string, categoryId: string, article: string): string {
  return equestrePostKey(essenceKey, categoryId, article);
}

export function normalizeRailLength(value: string): string | null {
  const match = value.trim().toLowerCase().replace(",", ".").match(/^(\d+(?:\.\d+)?)\s*(cm|m)?$/);
  if (!match) return null;
  let cm = Number(match[1]);
  if (match[2] === "m" || (!match[2] && cm < 20)) cm *= 100;
  if (!Number.isFinite(cm) || cm < 50 || cm > 1200) return null;
  return `${Math.round(cm)} cm`;
}

export function normalizeRailCount(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const count = Number.parseInt(value.trim(), 10);
  if (count < 1 || count > 8) return null;
  return count;
}

export function slugValue(value: string): string {
  const slug = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.slice(0, 40) || "element";
}

export function readEquestreFile(): EquestreFile {
  return parseEquestreFile(equestreData);
}

export function parseEquestreFile(input: unknown): EquestreFile {
  const source = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  return {
    hiddenEssenceKeys: stringList(source.hiddenEssenceKeys),
    extraEssences: extraEssences(source.extraEssences),
    essenceLabels: stringRecord(source.essenceLabels),
    treatments: treatments(source.treatments),
    hiddenPostKeys: stringList(source.hiddenPostKeys),
    postLabels: stringRecord(source.postLabels),
    postAxes: postAxes(source.postAxes),
    extraPosts: extraPosts(source.extraPosts),
    hiddenRailKeys: stringList(source.hiddenRailKeys),
    railLabels: stringRecord(source.railLabels),
    railLengths: railLengths(source.railLengths),
    extraRails: extraRails(source.extraRails),
    railCounts: railCounts(source.railCounts),
  };
}

export function serializeEquestreFile(file: EquestreFile): string {
  const ordered = {
    hiddenEssenceKeys: [...file.hiddenEssenceKeys].sort(),
    extraEssences: [...file.extraEssences].sort((a, b) => a.key.localeCompare(b.key)),
    essenceLabels: sortRecord(file.essenceLabels),
    treatments: sortRecord(file.treatments),
    hiddenPostKeys: [...file.hiddenPostKeys].sort(),
    postLabels: sortRecord(file.postLabels),
    postAxes: sortRecord(file.postAxes),
    extraPosts: [...file.extraPosts].sort((a, b) => a.id.localeCompare(b.id)),
    hiddenRailKeys: [...file.hiddenRailKeys].sort(),
    railLabels: sortRecord(file.railLabels),
    railLengths: sortRecord(file.railLengths),
    extraRails: [...file.extraRails].sort((a, b) => a.id.localeCompare(b.id)),
    railCounts: sortRecord(file.railCounts),
  };
  return `${JSON.stringify(ordered, null, 2)}\n`;
}

export function sameAxisLists(left: EquestreAxisLists, right: EquestreAxisLists): boolean {
  return sameSet(left.tetes, right.tetes) && sameSet(left.sections, right.sections) && sameSet(left.hauteurs, right.hauteurs);
}

export function applyPostOverrides(
  variants: Product[],
  headStyles: { options: EquestreHeadStyle[] } | undefined,
  axes: EquestreAxisLists,
): { variants: Product[]; headStyles?: { options: EquestreHeadStyle[] } } {
  let next = variants;
  let styles = headStyles;

  if (styles && styles.options.length > 0) {
    const original = styles.options;
    if (!sameSet(original.map((style) => style.label), axes.tetes)) {
      const kept = original.filter((style) => axes.tetes.includes(style.label));
      const added = axes.tetes.filter((label) => !original.some((style) => style.label === label));
      const allowed = new Set(kept.map((style) => style.tete));
      next = next.filter((variant) => {
        const tete = variant.details?.tete ?? "";
        return tete === "" || allowed.has(tete);
      });
      for (const label of added) {
        const seed = next.length > 0 ? next : variants;
        next = next.concat(withAxis(seed, "tete", label));
      }
      const used = new Set(original.map((style) => style.id));
      styles = {
        options: [
          ...kept,
          ...added.map((label) => ({
            id: uniqueSlug(slugValue(label), used),
            label,
            tete: label,
            sansMortaiseOnly: true,
          })),
        ],
      };
    }
  } else {
    next = adjustAxis(next, "tete", axes.tetes);
  }

  next = adjustAxis(next, "section", axes.sections);
  next = adjustAxis(next, "dimension", axes.hauteurs);
  return { variants: next, headStyles: styles };
}

export function buildExtraPostVariants(post: EquestreExtraPost): Product[] {
  const tetes = post.tetes.length > 0 ? post.tetes : ["Plate"];
  const sections = post.sections.length > 0 ? post.sections : ["10 x 10 cm"];
  const hauteurs = post.hauteurs.length > 0 ? post.hauteurs : ["200 cm"];
  const variants: Product[] = [];
  for (const tete of tetes) {
    for (const section of sections) {
      for (const dimension of hauteurs) {
        variants.push({
          id: `equestre-extra-${post.id}-${slugValue(tete)}-${slugValue(section)}-${slugValue(dimension)}`,
          label: `${post.label} — ${section} — ${dimension}`,
          article: post.label,
          reference: section,
          prixUnitaireHTVA: 0,
          disponibilite: "Sur commande",
          details: { tete, section, dimension, mortaises: "Sans", info: "Avec pointes" },
        });
      }
    }
  }
  return variants;
}

export function applyRailLengths(variants: Product[], lengths: string[]): Product[] {
  return adjustAxis(variants, "dimension", lengths);
}

export function buildExtraRailVariants(rail: EquestreExtraRail): Product[] {
  const sections = rail.sections.length > 0 ? rail.sections : ["4 x 12 cm"];
  const lengths = rail.lengths.length > 0 ? rail.lengths : ["250 cm"];
  const variants: Product[] = [];
  for (const section of sections) {
    for (const dimension of lengths) {
      variants.push({
        id: `equestre-extra-rail-${rail.id}-${slugValue(section)}-${slugValue(dimension)}`,
        label: `${rail.label} — ${section} — ${dimension}`,
        article: rail.article,
        reference: section,
        prixUnitaireHTVA: 0,
        disponibilite: "Sur commande",
        details: { section, dimension },
      });
    }
  }
  return variants;
}

function adjustAxis(
  variants: Product[],
  field: "tete" | "section" | "dimension",
  desired: string[],
): Product[] {
  const current = unique(variants.map((variant) => variant.details?.[field] ?? ""));
  if (sameSet(current, desired)) return variants;
  const allowed = new Set(desired);
  const kept = variants.filter((variant) => {
    const value = variant.details?.[field] ?? "";
    return value === "" || allowed.has(value);
  });
  const novel = desired.filter((value) => !current.includes(value));
  let next = kept;
  for (const value of novel) {
    const seed = next.length > 0 ? next : variants;
    next = next.concat(withAxis(seed, field, value));
  }
  return next;
}

function withAxis(variants: Product[], field: "tete" | "section" | "dimension", value: string): Product[] {
  return variants.map((variant, index) => ({
    ...variant,
    id: `equestre-axis-${field}-${slugValue(value)}-${slugValue(variant.id).slice(0, 36)}-${index}`,
    prixUnitaireHTVA: 0,
    details: { ...variant.details, [field]: value },
  }));
}

function extraEssences(value: unknown): EquestreExtraEssence[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new EquestreConfigError("Essences ajoutées illisibles.");
  return value.map((item) => {
    if (!item || typeof item !== "object") throw new EquestreConfigError("Essence ajoutée illisible.");
    const record = item as Record<string, unknown>;
    return { key: requiredText(record.key, "Clé d’essence"), label: requiredText(record.label, "Nom d’essence") };
  });
}

function treatments(value: unknown): Record<string, EquestreTreatment[]> {
  if (value == null) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new EquestreConfigError("Traitements illisibles.");
  }
  const result: Record<string, EquestreTreatment[]> = {};
  for (const [key, list] of Object.entries(value)) {
    if (!Array.isArray(list)) throw new EquestreConfigError("Traitements illisibles.");
    result[key] = list.map((item) => {
      if (!item || typeof item !== "object") throw new EquestreConfigError("Traitement illisible.");
      const record = item as Record<string, unknown>;
      return { id: requiredText(record.id, "Traitement"), label: requiredText(record.label, "Traitement") };
    });
  }
  return result;
}

function postAxes(value: unknown): Record<string, EquestreAxisLists> {
  if (value == null) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new EquestreConfigError("Options de poteau illisibles.");
  }
  const result: Record<string, EquestreAxisLists> = {};
  for (const [key, lists] of Object.entries(value)) {
    if (!lists || typeof lists !== "object") throw new EquestreConfigError("Options de poteau illisibles.");
    const record = lists as Record<string, unknown>;
    const axes = {
      tetes: stringList(record.tetes),
      sections: stringList(record.sections),
      hauteurs: stringList(record.hauteurs),
    };
    if (axes.tetes.length === 0 || axes.sections.length === 0 || axes.hauteurs.length === 0) {
      throw new EquestreConfigError("Un poteau doit garder une tête, une section et une hauteur.");
    }
    result[key] = axes;
  }
  return result;
}

function extraPosts(value: unknown): EquestreExtraPost[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new EquestreConfigError("Poteaux ajoutés illisibles.");
  return value.map((item) => {
    if (!item || typeof item !== "object") throw new EquestreConfigError("Poteau ajouté illisible.");
    const record = item as Record<string, unknown>;
    const post = {
      id: requiredText(record.id, "Poteau"),
      essenceKey: requiredText(record.essenceKey, "Essence"),
      label: requiredText(record.label, "Poteau"),
      categoryId: requiredText(record.categoryId, "Poteau"),
      tetes: stringList(record.tetes),
      sections: stringList(record.sections),
      hauteurs: stringList(record.hauteurs),
    };
    if (post.tetes.length === 0 || post.sections.length === 0 || post.hauteurs.length === 0) {
      throw new EquestreConfigError("Un poteau doit garder une tête, une section et une hauteur.");
    }
    return post;
  });
}

function railLengths(value: unknown): Record<string, string[]> {
  if (value == null) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new EquestreConfigError("Longueurs de lisse illisibles.");
  }
  const result: Record<string, string[]> = {};
  for (const [key, list] of Object.entries(value)) {
    const lengths = stringList(list).map((item) => normalizeRailLength(item) ?? item);
    if (lengths.length === 0) throw new EquestreConfigError("Une lisse doit garder une longueur.");
    result[key] = unique(lengths);
  }
  return result;
}

function extraRails(value: unknown): EquestreExtraRail[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new EquestreConfigError("Lisses ajoutées illisibles.");
  return value.map((item) => {
    if (!item || typeof item !== "object") throw new EquestreConfigError("Lisse ajoutée illisible.");
    const record = item as Record<string, unknown>;
    const label = requiredText(record.label, "Lisse");
    const rail = {
      id: requiredText(record.id, "Lisse"),
      essenceKey: requiredText(record.essenceKey, "Essence"),
      label,
      article: typeof record.article === "string" && record.article.trim() ? record.article.trim() : label,
      categoryId: requiredText(record.categoryId, "Lisse"),
      lengths: stringList(record.lengths).map((item) => normalizeRailLength(item) ?? item),
      sections: stringList(record.sections),
    };
    if (rail.lengths.length === 0) throw new EquestreConfigError("Une lisse doit garder une longueur.");
    return rail;
  });
}

function railCounts(value: unknown): Record<string, number[]> {
  if (value == null) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new EquestreConfigError("Rangs de lisses illisibles.");
  }
  const result: Record<string, number[]> = {};
  for (const [key, list] of Object.entries(value)) {
    if (!Array.isArray(list)) throw new EquestreConfigError("Rangs de lisses illisibles.");
    const counts = uniqueNumbers(list.map((item) => {
      if (typeof item !== "number" || !Number.isInteger(item) || item < 1 || item > 8) {
        throw new EquestreConfigError("Rangs de lisses illisibles.");
      }
      return item;
    }));
    if (counts.length === 0) throw new EquestreConfigError("Gardez au moins un rang de lisses.");
    result[key] = counts;
  }
  return result;
}

function stringList(value: unknown): string[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new EquestreConfigError("Liste illisible.");
  return unique(value.map((item) => {
    if (typeof item !== "string") throw new EquestreConfigError("Liste illisible.");
    return item;
  }));
}

function stringRecord(value: unknown): Record<string, string> {
  if (value == null) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new EquestreConfigError("Libellés illisibles.");
  }
  const result: Record<string, string> = {};
  for (const [key, label] of Object.entries(value)) {
    result[key] = requiredText(label, "Libellé");
  }
  return result;
}

function requiredText(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new EquestreConfigError(`${label} manquant.`);
  }
  return value.trim();
}

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

function uniqueNumbers(values: number[]): number[] {
  return [...new Set(values)].sort((left, right) => left - right);
}

function sameSet(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  const values = new Set(left);
  return right.every((value) => values.has(value));
}

function uniqueSlug(base: string, used: Set<string>): string {
  let key = base || "element";
  let index = 2;
  while (used.has(key)) {
    key = `${base}-${index}`;
    index += 1;
  }
  used.add(key);
  return key;
}

function sortRecord<T>(record: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(record).sort(([left], [right]) => left.localeCompare(right)));
}
