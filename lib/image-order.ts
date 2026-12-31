import orderData from "@/data/image-order.json";

export interface ImageAsset {
  src: string;
  alt: string;
}

export interface ImageLibrary {
  galleries: Record<string, string[]>;
  added: Record<string, ImageAsset[]>;
  removed: Record<string, string[]>;
  /** Légendes choisies dans l'admin, par galerie. */
  captions: Record<string, ImageAsset[]>;
}

export const EMPTY_IMAGE_LIBRARY: ImageLibrary = { galleries: {}, added: {}, removed: {}, captions: {} };

const ADMIN_UPLOAD_SRC = /^\/images\/admin\/[a-z0-9][a-z0-9/_-]{0,160}\.(?:jpe?g|png|webp)$/;
const SITE_PHOTO_SRC = /^\/images\/site\/[a-zA-Z0-9][a-zA-Z0-9/_.-]{0,240}\.(?:jpe?g|png|webp)$/;
const FAMILY_GALLERY_PREFIX = "famille::";

export function isAdminUploadSrc(src: string): boolean {
  return ADMIN_UPLOAD_SRC.test(src) && !src.includes("..");
}

/** Photo déjà en ligne dans public/images/site/. */
export function isSitePhotoSrc(src: string): boolean {
  return SITE_PHOTO_SRC.test(src) && !src.includes("..");
}

export function familyGalleryId(familyId: string): string {
  return `${FAMILY_GALLERY_PREFIX}${familyId}`;
}

export function familyIdFromGalleryId(galleryId: string): string | null {
  if (!galleryId.startsWith(FAMILY_GALLERY_PREFIX)) return null;
  const familyId = galleryId.slice(FAMILY_GALLERY_PREFIX.length);
  return familyId && !familyId.includes("::") ? familyId : null;
}

export function isFamilyGalleryId(galleryId: string): boolean {
  return familyIdFromGalleryId(galleryId) !== null;
}

export interface ImageOrderFile {
  galleries: Record<string, string[]>;
  added?: Record<string, ImageAsset[]>;
  removed?: Record<string, string[]>;
  captions?: Record<string, ImageAsset[]>;
}

export function savedImageOrder(): Record<string, string[]> {
  return savedImageLibrary().galleries;
}

export function savedImageLibrary(): ImageLibrary {
  return normalizeLibrary(orderData as ImageOrderFile);
}

/** Réordonne les photos. Une photo absente de l'ordre enregistré reste à la fin. */
export function orderImages<T extends { src: string | null }>(
  images: T[],
  order: string[] | undefined,
): T[] {
  if (!order || order.length === 0) return images;
  const used = new Set<T>();
  const next: T[] = [];
  for (const src of order) {
    const slot = images.find((image) => image.src === src && !used.has(image));
    if (!slot) continue;
    used.add(slot);
    next.push(slot);
  }
  for (const image of images) {
    if (!used.has(image)) next.push(image);
  }
  return next;
}

export function sameImageOrder(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((src, index) => src === right[index]);
}

function stringRecord(value: unknown): Record<string, string[]> {
  if (!value || typeof value !== "object") return {};
  const record: Record<string, string[]> = {};
  for (const [id, srcs] of Object.entries(value)) {
    if (!Array.isArray(srcs) || srcs.some((src) => typeof src !== "string" || !src)) continue;
    record[id] = srcs;
  }
  return record;
}

function assetRecord(value: unknown): Record<string, ImageAsset[]> {
  if (!value || typeof value !== "object") return {};
  const record: Record<string, ImageAsset[]> = {};
  for (const [id, images] of Object.entries(value)) {
    if (!Array.isArray(images)) continue;
    const assets = images.flatMap((image) => {
      if (!image || typeof image !== "object") return [];
      const src = (image as { src?: unknown }).src;
      const alt = (image as { alt?: unknown }).alt;
      if (typeof src !== "string" || !isAdminUploadSrc(src)) return [];
      if (typeof alt !== "string" || !alt.trim()) return [];
      return [{ src, alt: alt.trim() }];
    });
    if (assets.length > 0) record[id] = assets;
  }
  return record;
}

function captionRecord(value: unknown): Record<string, ImageAsset[]> {
  if (!value || typeof value !== "object") return {};
  const record: Record<string, ImageAsset[]> = {};
  for (const [id, images] of Object.entries(value)) {
    if (!Array.isArray(images)) continue;
    const assets = images.flatMap((image) => {
      if (!image || typeof image !== "object") return [];
      const src = (image as { src?: unknown }).src;
      const alt = (image as { alt?: unknown }).alt;
      if (typeof src !== "string" || !src.startsWith("/") || src.includes("..")) return [];
      if (typeof alt !== "string" || !alt.trim() || alt.trim().length > 240) return [];
      return [{ src, alt: alt.trim() }];
    });
    if (assets.length > 0) record[id] = assets;
  }
  return record;
}

export function normalizeLibrary(file: Partial<ImageOrderFile> | null | undefined): ImageLibrary {
  return {
    galleries: stringRecord(file?.galleries),
    added: assetRecord(file?.added),
    removed: stringRecord(file?.removed),
    captions: captionRecord(file?.captions),
  };
}

export function parseImageOrder(json: string): Record<string, string[]> {
  return parseImageLibrary(json).galleries;
}

export function parseImageLibrary(json: string): ImageLibrary {
  const parsed = JSON.parse(json) as ImageOrderFile;
  if (!parsed || typeof parsed !== "object") return { ...EMPTY_IMAGE_LIBRARY };
  return normalizeLibrary(parsed);
}

function sortedStringRecord(record: Record<string, string[]>): Record<string, string[]> {
  const ordered: Record<string, string[]> = {};
  for (const id of Object.keys(record).sort()) ordered[id] = record[id];
  return ordered;
}

export function serializeImageLibrary(library: ImageLibrary): string {
  const body: ImageOrderFile = { galleries: sortedStringRecord(library.galleries) };
  if (Object.keys(library.added).length > 0) {
    const added: Record<string, ImageAsset[]> = {};
    for (const id of Object.keys(library.added).sort()) added[id] = library.added[id];
    body.added = added;
  }
  if (Object.keys(library.removed).length > 0) {
    body.removed = sortedStringRecord(library.removed);
  }
  if (Object.keys(library.captions).length > 0) {
    const captions: Record<string, ImageAsset[]> = {};
    for (const id of Object.keys(library.captions).sort()) captions[id] = library.captions[id];
    body.captions = captions;
  }
  return `${JSON.stringify(body, null, 2)}\n`;
}

export function serializeImageOrder(galleries: Record<string, string[]>): string {
  return serializeImageLibrary({ galleries, added: {}, removed: {}, captions: {} });
}

/** Galerie visible : photos du code, plus les ajouts, sans les photos retirées. */
export function composeGallery<T extends { src: string | null; alt: string }>(
  canonical: T[],
  library: ImageLibrary,
  galleryId: string,
): T[] {
  const removed = new Set(library.removed[galleryId] ?? []);
  const captions = new Map((library.captions?.[galleryId] ?? []).map((image) => [image.src, image.alt]));
  const withCaption = (slot: T): T => {
    if (!slot.src) return slot;
    const alt = captions.get(slot.src);
    return alt ? { ...slot, alt } : slot;
  };
  const canonicalSrcs = new Set(canonical.flatMap((slot) => (slot.src ? [slot.src] : [])));
  const added = (library.added[galleryId] ?? [])
    .filter((image) => isAdminUploadSrc(image.src) && !removed.has(image.src) && !canonicalSrcs.has(image.src))
    .map((image) => withCaption({ src: image.src, alt: image.alt, hint: "" } as unknown as T));
  const pool = [
    ...canonical.filter((slot) => slot.src && !removed.has(slot.src)).map(withCaption),
    ...added,
  ];
  // Une couverture de famille peut reprendre une photo déjà en ligne, sans nouvel envoi.
  if (isFamilyGalleryId(galleryId)) {
    const seen = new Set(pool.flatMap((slot) => (slot.src ? [slot.src] : [])));
    for (const src of library.galleries[galleryId] ?? []) {
      if (!src || removed.has(src) || seen.has(src) || canonicalSrcs.has(src)) continue;
      if (!isSitePhotoSrc(src) && !isAdminUploadSrc(src)) continue;
      const alt = captions.get(src) ?? "Photo";
      pool.push(withCaption({ src, alt, hint: src } as unknown as T));
      seen.add(src);
    }
    return orderImages(pool, library.galleries[galleryId]).slice(0, 1);
  }
  return orderImages(pool, library.galleries[galleryId]);
}
