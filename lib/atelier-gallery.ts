/** Photos max d'une galerie atelier ou ferronnerie. */
export const MAX_ATELIER_GALLERY_PHOTOS = 35;

/** Galerie de l'atelier de soudure ou d'une fiche Ferronnerie. */
export function isAtelierGalleryId(galleryId: string): boolean {
  return galleryId === "materiel::atelier" || galleryId.startsWith("materiel::atelier-");
}
