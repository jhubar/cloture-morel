import { familyPhotoChoices, galleryCanonicalSrcs } from "@/lib/assets";
import { isAtelierGalleryId, MAX_ATELIER_GALLERY_PHOTOS } from "@/lib/atelier-gallery";
import { PricePatchError } from "@/lib/admin/prices";
import {
  familyIdFromGalleryId,
  isAdminUploadSrc,
  isFamilyGalleryId,
  isSitePhotoSrc,
  sameImageOrder,
  type ImageAsset,
  type ImageLibrary,
} from "@/lib/image-order";

export interface ImageOrderChange {
  id: string;
  srcs: string[];
  added?: ImageAsset[];
  captions?: ImageAsset[];
}

function readCaptions(captions: ImageAsset[] | undefined, srcs: string[]): ImageAsset[] | null {
  if (!captions) return null;
  const allowed = new Set(srcs);
  const seen = new Set<string>();
  const next: ImageAsset[] = [];
  for (const item of captions) {
    const alt = item.alt.trim();
    if (!allowed.has(item.src) || !alt || alt.length > 240 || seen.has(item.src)) {
      throw new PricePatchError("Légende de photo invalide.");
    }
    seen.add(item.src);
    next.push({ src: item.src, alt });
  }
  return next;
}

function sameCaptions(left: ImageAsset[] | undefined, right: ImageAsset[]): boolean {
  const current = left ?? [];
  return current.length === right.length && current.every((item, index) => item.src === right[index].src && item.alt === right[index].alt);
}

function familyOwnedSrcs(galleryId: string, library: ImageLibrary, canonical: string[]): Set<string> {
  const familyId = familyIdFromGalleryId(galleryId);
  const owned = new Set(canonical);
  if (!familyId) return owned;
  for (const photo of familyPhotoChoices(familyId, library)) owned.add(photo.src);
  for (const src of library.galleries[galleryId] ?? []) owned.add(src);
  for (const image of library.added[galleryId] ?? []) owned.add(image.src);
  return owned;
}

function familyPhotoAllowed(src: string, owned: Set<string>): boolean {
  if (owned.has(src)) return true;
  return isAdminUploadSrc(src);
}

/** Enregistre l'ordre, les photos ajoutées et les photos retirées. */
export function applyImageOrders(current: ImageLibrary, changes: ImageOrderChange[]): ImageLibrary {
  const next: ImageLibrary = {
    galleries: { ...current.galleries },
    added: { ...current.added },
    removed: { ...current.removed },
    captions: { ...current.captions },
  };
  const seen = new Set<string>();

  for (const change of changes) {
    if (seen.has(change.id)) throw new PricePatchError("La même galerie est modifiée deux fois.");
    seen.add(change.id);
    const canonical = galleryCanonicalSrcs(change.id);
    if (!canonical) throw new PricePatchError("Galerie inconnue.");
    const captions = readCaptions(change.captions, change.srcs);
    const storeCaptions = () => {
      if (!captions) return;
      if (captions.length > 0) next.captions[change.id] = captions;
      else delete next.captions[change.id];
    };

    if (change.srcs.length < 1) {
      if ((change.added ?? []).length > 0) {
        throw new PricePatchError("Photo ajoutée absente de la galerie.");
      }
      delete next.galleries[change.id];
      delete next.added[change.id];
      delete next.captions[change.id];
      if (canonical.length > 0) next.removed[change.id] = [...canonical];
      else delete next.removed[change.id];
      continue;
    }
    if (new Set(change.srcs).size !== change.srcs.length) {
      throw new PricePatchError("La même photo est indiquée deux fois.");
    }
    if (isAtelierGalleryId(change.id) && change.srcs.length > MAX_ATELIER_GALLERY_PHOTOS) {
      throw new PricePatchError("Une galerie de l'atelier peut contenir au maximum 35 photos.");
    }
    if (isFamilyGalleryId(change.id) && change.srcs.length > 1) {
      throw new PricePatchError("Une famille ne peut avoir qu'une photo.");
    }

    const added = change.added ?? [];
    const addedBySrc = new Map(added.map((image) => [image.src, image.alt.trim()]));
    if (addedBySrc.size !== added.length) throw new PricePatchError("La même photo est ajoutée deux fois.");

    const canonicalSet = new Set(canonical);
    const familyGallery = isFamilyGalleryId(change.id);
    const owned = familyGallery ? familyOwnedSrcs(change.id, current, canonical) : canonicalSet;
    for (const src of change.srcs) {
      if (canonicalSet.has(src)) continue;
      if (familyGallery && familyPhotoAllowed(src, owned) && (isSitePhotoSrc(src) || owned.has(src))) {
        continue;
      }
      const alt = addedBySrc.get(src);
      if (!isAdminUploadSrc(src) || !alt || alt.length > 240) {
        throw new PricePatchError("Cette photo ne peut pas être ajoutée.");
      }
    }
    for (const src of addedBySrc.keys()) {
      if (!change.srcs.includes(src)) throw new PricePatchError("Photo ajoutée absente de la galerie.");
    }

    const removed = canonical.filter((src) => !change.srcs.includes(src));
    const addedImages = change.srcs
      .filter((src) => !canonicalSet.has(src) && isAdminUploadSrc(src))
      .map((src) => ({ src, alt: addedBySrc.get(src) || captions?.find((item) => item.src === src)?.alt || "Photo" }));
    const referencedFamilySrcs = familyGallery
      ? change.srcs.filter((src) => !canonicalSet.has(src) && !isAdminUploadSrc(src))
      : [];
    const natural = [
      ...canonical.filter((src) => !removed.includes(src)),
      ...referencedFamilySrcs,
      ...addedImages.map((image) => image.src),
    ];

    if (removed.length === 0 && addedImages.length === 0 && referencedFamilySrcs.length === 0 && sameImageOrder(canonical, change.srcs)) {
      delete next.galleries[change.id];
      delete next.added[change.id];
      delete next.removed[change.id];
      if (captions && !sameCaptions(current.captions[change.id], captions)) storeCaptions();
      continue;
    }

    if (sameImageOrder(natural, change.srcs) && referencedFamilySrcs.length === 0) delete next.galleries[change.id];
    else next.galleries[change.id] = change.srcs;
    if (addedImages.length > 0) next.added[change.id] = addedImages;
    else delete next.added[change.id];
    if (removed.length > 0) next.removed[change.id] = removed;
    else delete next.removed[change.id];
    storeCaptions();
  }

  return next;
}

export function libraryAdminUploadSrcs(library: ImageLibrary): string[] {
  const srcs = new Set<string>();
  for (const images of Object.values(library.added)) {
    for (const image of images) {
      if (isAdminUploadSrc(image.src)) srcs.add(image.src);
    }
  }
  for (const [galleryId, gallerySrcs] of Object.entries(library.galleries)) {
    if (!isFamilyGalleryId(galleryId)) continue;
    for (const src of gallerySrcs) {
      if (isAdminUploadSrc(src)) srcs.add(src);
    }
  }
  return [...srcs];
}

export function removedAdminUploads(
  before: ImageLibrary,
  after: ImageLibrary,
  extraKept: Iterable<string> = [],
): string[] {
  const kept = new Set(libraryAdminUploadSrcs(after));
  for (const src of extraKept) {
    if (isAdminUploadSrc(src)) kept.add(src);
  }
  return Object.values(before.added)
    .flatMap((images) => images.map((image) => image.src))
    .filter((src) => isAdminUploadSrc(src) && !kept.has(src));
}

/** JPEG admin du carrousel à supprimer s'il n'est plus utilisé nulle part. */
export function removedCarouselUploads(
  beforeSrcs: Iterable<string>,
  afterSrcs: Iterable<string>,
  extraKept: Iterable<string> = [],
): string[] {
  const kept = new Set<string>();
  for (const src of afterSrcs) {
    if (isAdminUploadSrc(src)) kept.add(src);
  }
  for (const src of extraKept) {
    if (isAdminUploadSrc(src)) kept.add(src);
  }
  const removed: string[] = [];
  const seen = new Set<string>();
  for (const src of beforeSrcs) {
    if (!isAdminUploadSrc(src) || kept.has(src) || seen.has(src)) continue;
    seen.add(src);
    removed.push(src);
  }
  return removed;
}
