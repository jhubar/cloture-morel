import { listAdminGalleries } from "@/lib/assets";
import {
  EMPTY_EQUESTRE_FILE,
  EquestreConfigError,
  equestrePostKey,
  equestreRailKey,
  sameAxisLists,
  type EquestreAxisLists,
  type EquestreFile,
} from "@/lib/equestre-config";
import {
  EQUESTRE_ESSENCES,
  RAIL_COUNT_CHOICES,
  getEquestreEssences,
  getPostOptions,
  getRailOptions,
  type EssenceConfig,
  type PartOption,
} from "@/lib/equestre-builder";
import type { EquestreAdminModel, EquestreEssenceDraft, EquestrePostDraft, EquestreRailDraft } from "@/lib/equestre-draft";

export type { EquestreAdminModel, EquestreEssenceDraft, EquestrePostDraft, EquestreRailDraft } from "@/lib/equestre-draft";

export function buildEquestreAdmin(file: EquestreFile): EquestreAdminModel {
  const galleryIds = new Set(listAdminGalleries().map((gallery) => gallery.id));
  return {
    essences: getEquestreEssences(file).map((essence) => ({
      key: essence.key,
      label: essence.label,
      builtin: EQUESTRE_ESSENCES.some((item) => item.key === essence.key),
      treatments: file.treatments[essence.key] ?? [],
      posts: getPostOptions(essence, file).map((post) => {
        const axes = displayAxes(post);
        const builtin = !post.categoryId.startsWith("equestre-extra-");
        return {
          key: equestrePostKey(essence.key, post.categoryId, post.group.article),
          label: post.label,
          categoryId: post.categoryId,
          article: post.group.article,
          builtin,
          sectionLabel: post.usesPiquetDimensions ? "Diamètre" : "Section",
          heightLabel: post.usesPiquetDimensions ? "Longueur" : "Hauteur",
          tetes: axes.tetes,
          sections: axes.sections,
          hauteurs: axes.hauteurs,
          galleryId: galleryIds.has(post.categoryId) ? post.categoryId : null,
        };
      }),
      rails: getRailOptions(essence, file).map((rail) => {
        const key = equestreRailKey(essence.key, rail.categoryId, rail.group.article);
        return {
          key,
          label: rail.label,
          categoryId: rail.categoryId,
          article: rail.group.article,
          builtin: !rail.categoryId.startsWith("equestre-extra-rail-"),
          lengths: unique(rail.group.variants.map((variant) => variant.details?.dimension ?? "")),
          railCounts: file.railCounts[key] ?? file.railCounts[essence.key] ?? [...RAIL_COUNT_CHOICES],
          galleryId: galleryIds.has(rail.categoryId) ? rail.categoryId : null,
        };
      }),
    })),
  };
}

export function modelToFile(model: EquestreAdminModel): EquestreFile {
  const present = new Set(model.essences.map((essence) => essence.key));
  const file: EquestreFile = {
    hiddenEssenceKeys: EQUESTRE_ESSENCES.map((essence) => essence.key).filter((key) => !present.has(key)),
    extraEssences: model.essences
      .filter((essence) => !essence.builtin)
      .map((essence) => ({ key: essence.key, label: essence.label })),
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

  for (const essence of model.essences) {
    if (essence.treatments.length > 0) file.treatments[essence.key] = essence.treatments;
    const original = EQUESTRE_ESSENCES.find((item) => item.key === essence.key);
    if (original) {
      if (original.label !== essence.label) file.essenceLabels[essence.key] = essence.label;
      const builtinPosts = getPostOptions(original, EMPTY_EQUESTRE_FILE);
      const presentKeys = new Set(essence.posts.filter((post) => post.builtin).map((post) => post.key));
      for (const post of builtinPosts) {
        const key = equestrePostKey(essence.key, post.categoryId, post.group.article);
        if (!presentKeys.has(key)) file.hiddenPostKeys.push(key);
      }
      for (const post of essence.posts) {
        if (!post.builtin) {
          file.extraPosts.push(extraPost(essence.key, post));
          continue;
        }
        const source = builtinPosts.find(
          (item) => equestrePostKey(essence.key, item.categoryId, item.group.article) === post.key,
        );
        if (!source) throw new EquestreConfigError("Type de poteau inconnu.");
        if (source.label !== post.label) file.postLabels[post.key] = post.label;
        const axes = { tetes: post.tetes, sections: post.sections, hauteurs: post.hauteurs };
        if (!sameAxisLists(displayAxes(source), axes)) file.postAxes[post.key] = axes;
      }
      writeRails(file, essence, original);
      continue;
    }
    for (const post of essence.posts) file.extraPosts.push(extraPost(essence.key, post));
    const baseline = baselineExtraEssence(essence.key, essence.label);
    if (baseline) writeRails(file, essence, baseline);
  }

  return file;
}

function writeRails(file: EquestreFile, essence: EquestreEssenceDraft, baseline: EssenceConfig) {
  const builtinRails = getRailOptions(baseline, EMPTY_EQUESTRE_FILE);
  const presentKeys = new Set(essence.rails.filter((rail) => rail.builtin).map((rail) => rail.key));
  for (const rail of builtinRails) {
    const key = equestreRailKey(essence.key, rail.categoryId, rail.group.article);
    if (!presentKeys.has(key)) file.hiddenRailKeys.push(key);
  }
  for (const rail of essence.rails) {
    if (!rail.builtin) {
      file.extraRails.push(extraRail(essence.key, rail));
      continue;
    }
    const source = builtinRails.find(
      (item) => equestreRailKey(essence.key, item.categoryId, item.group.article) === rail.key,
    );
    if (!source) throw new EquestreConfigError("Lisse inconnue.");
    if (source.label !== rail.label) file.railLabels[rail.key] = rail.label;
    const lengths = unique(source.group.variants.map((variant) => variant.details?.dimension ?? ""));
    if (!sameList(lengths, rail.lengths)) file.railLengths[rail.key] = rail.lengths;
    writeRailCounts(file, rail);
  }
  for (const rail of essence.rails.filter((item) => !item.builtin)) writeRailCounts(file, rail);
}

function writeRailCounts(file: EquestreFile, rail: EquestreRailDraft) {
  const counts = [...rail.railCounts].sort((left, right) => left - right);
  if (!sameList(counts.map(String), RAIL_COUNT_CHOICES.map(String))) file.railCounts[rail.key] = counts;
}

function baselineExtraEssence(key: string, label: string): EssenceConfig | undefined {
  return getEquestreEssences({
    ...EMPTY_EQUESTRE_FILE,
    extraEssences: [{ key, label }],
  }).find((essence) => essence.key === key);
}

function extraRail(essenceKey: string, rail: EquestreRailDraft) {
  if (!rail.categoryId.startsWith("equestre-extra-rail-")) {
    throw new EquestreConfigError("Lisse inconnue.");
  }
  return {
    id: rail.categoryId.slice("equestre-extra-rail-".length),
    essenceKey,
    label: rail.label,
    article: rail.article,
    categoryId: rail.categoryId,
    lengths: rail.lengths,
    sections: ["4 x 12 cm"],
  };
}

function sameList(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  const values = new Set(left);
  return right.every((value) => values.has(value));
}

function extraPost(essenceKey: string, post: EquestrePostDraft) {
  if (!post.categoryId.startsWith("equestre-extra-")) {
    throw new EquestreConfigError("Type de poteau inconnu.");
  }
  return {
    id: post.categoryId.slice("equestre-extra-".length),
    essenceKey,
    label: post.label,
    categoryId: post.categoryId,
    tetes: post.tetes,
    sections: post.sections,
    hauteurs: post.hauteurs,
  };
}

function displayAxes(post: PartOption): EquestreAxisLists {
  const tetes = post.headStyleRules?.options.length
    ? post.headStyleRules.options.map((style) => style.label)
    : unique(post.group.variants.map((variant) => variant.details?.tete ?? ""));
  return {
    tetes,
    sections: unique(post.group.variants.map((variant) => variant.details?.section ?? "")),
    hauteurs: unique(post.group.variants.map((variant) => variant.details?.dimension ?? "")),
  };
}

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (!value || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}
