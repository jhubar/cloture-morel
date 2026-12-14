import { composeGallery, savedImageLibrary } from "@/lib/image-order";

export type EquestreOptionKind = "post" | "tete" | "rail";

export interface EquestreOptionPhoto {
  src: string;
  alt: string;
}

const OPTION_GALLERY = /^equestre-(post|tete|rail)-[a-z0-9-]{1,140}$/;

/** Identifiant stable de la photo d'une option (poteau, tête ou lisse). */
export function equestreOptionGalleryId(kind: EquestreOptionKind, key: string): string {
  const slug = key
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 140);
  return `equestre-${kind}-${slug || "option"}`;
}

export function isEquestreOptionGallery(galleryId: string): boolean {
  return OPTION_GALLERY.test(galleryId);
}

export function equestreHeadGalleryId(postKey: string, tete: string): string {
  return equestreOptionGalleryId("tete", `${postKey}::${tete}`);
}

/** Toutes les photos d'options présentes dans le modèle admin. */
export function equestreOptionGalleryIds(model: {
  essences: { posts: { key: string; tetes: string[] }[]; rails: { key: string }[] }[];
}): string[] {
  const ids: string[] = [];
  for (const essence of model.essences) {
    for (const post of essence.posts) {
      ids.push(equestreOptionGalleryId("post", post.key));
      for (const tete of post.tetes) ids.push(equestreHeadGalleryId(post.key, tete));
    }
    for (const rail of essence.rails) ids.push(equestreOptionGalleryId("rail", rail.key));
  }
  return ids;
}

/** Photo choisie pour cette option, ou null tant que Nicolas n'en a pas ajouté. */
export function equestreOptionPhoto(kind: EquestreOptionKind, key: string): EquestreOptionPhoto | null {
  const images = composeGallery<{ src: string | null; alt: string }>(
    [],
    savedImageLibrary(),
    equestreOptionGalleryId(kind, key),
  );
  const image = images.find((item) => item.src);
  return image?.src ? { src: image.src, alt: image.alt } : null;
}
