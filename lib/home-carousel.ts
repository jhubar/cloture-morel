import carouselData from "@/data/home-carousel.json";

export const MIN_HOME_CAROUSEL_SLIDES = 1;
export const MAX_HOME_CAROUSEL_SLIDES = 12;
export const MAX_HOME_CAROUSEL_ALT = 240;
export const MAX_HOME_CAROUSEL_SRC = 240;

const SLIDE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const IMAGE_SRC = /^\/images\/[A-Za-z0-9._\-\/]+\.(?:jpe?g|png|webp)$/i;

/** Une diapositive enregistrée. Tablette et smartphone sont facultatifs. */
export interface HomeCarouselSlide {
  id: string;
  alt: string;
  imageDesktop: string;
  imageTablet?: string;
  imageMobile?: string;
}

export interface HomeCarouselFile {
  slides: HomeCarouselSlide[];
}

/** Chemins déjà résolus : tablette et smartphone retombent sur l'ordinateur. */
export interface ResolvedHomeCarouselSlide {
  id: string;
  alt: string;
  imageDesktop: string;
  imageTablet: string;
  imageMobile: string;
}

export class HomeCarouselError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HomeCarouselError";
  }
}

/** Copie des 8 photos actuelles, utilisée si le fichier enregistré est illisible. */
export const DEFAULT_HOME_CAROUSEL_SLIDES: HomeCarouselSlide[] = [
  {
    id: "hero-1",
    alt: "Clôture posée par Clôtures Morel en région liégeoise",
    imageDesktop:
      "/images/site/realisations-de-clotures-par-clotures-et-travaux-morel-photos-a-fournir/1.webp",
  },
  {
    id: "hero-5",
    alt: "Grillage et piquets sur terrain agricole",
    imageDesktop:
      "/images/site/realisations-de-clotures-par-clotures-et-travaux-morel-photos-a-fournir/5.webp",
  },
  {
    id: "hero-12",
    alt: "Barrière et clôture en bois exotique",
    imageDesktop:
      "/images/site/realisations-de-clotures-par-clotures-et-travaux-morel-photos-a-fournir/12.webp",
  },
  {
    id: "hero-18",
    alt: "Clôture de grande longueur en pleine campagne",
    imageDesktop:
      "/images/site/realisations-de-clotures-par-clotures-et-travaux-morel-photos-a-fournir/18.webp",
  },
  {
    id: "hero-23",
    alt: "Chantier de pose de clôture professionnelle",
    imageDesktop:
      "/images/site/realisations-de-clotures-par-clotures-et-travaux-morel-photos-a-fournir/23.webp",
  },
  {
    id: "hero-30",
    alt: "Ganivelles et clôture décorative en robinier",
    imageDesktop:
      "/images/site/realisations-de-clotures-par-clotures-et-travaux-morel-photos-a-fournir/30.webp",
  },
  {
    id: "hero-36",
    alt: "Clôture équestre et pâturage clôturé",
    imageDesktop:
      "/images/site/realisations-de-clotures-par-clotures-et-travaux-morel-photos-a-fournir/36.webp",
  },
  {
    id: "hero-41",
    alt: "Réalisation de clôture soignée par Clôtures Morel",
    imageDesktop:
      "/images/site/realisations-de-clotures-par-clotures-et-travaux-morel-photos-a-fournir/41.webp",
  },
];

export function isHomeCarouselImageSrc(src: string): boolean {
  if (typeof src !== "string") return false;
  const value = src.trim();
  if (value.length === 0 || value.length > MAX_HOME_CAROUSEL_SRC) return false;
  if (!value.startsWith("/images/")) return false;
  if (value.includes("..") || value.includes("\\") || value.includes("//")) return false;
  if (value.includes("?") || value.includes("#") || value.includes(":")) return false;
  return IMAGE_SRC.test(value);
}

function optionalImageSrc(value: unknown, label: string): string | undefined {
  if (value == null) return undefined;
  if (typeof value !== "string") {
    throw new HomeCarouselError(`${label} invalide.`);
  }
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (!isHomeCarouselImageSrc(trimmed)) {
    throw new HomeCarouselError(`${label} : le chemin doit commencer par /images/ et rester dans ce dossier.`);
  }
  return trimmed;
}

function requiredImageSrc(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new HomeCarouselError(`${label} est obligatoire.`);
  }
  const trimmed = value.trim();
  if (!isHomeCarouselImageSrc(trimmed)) {
    throw new HomeCarouselError(`${label} : le chemin doit commencer par /images/ et rester dans ce dossier.`);
  }
  return trimmed;
}

function parseSlide(raw: unknown, index: number): HomeCarouselSlide {
  if (!raw || typeof raw !== "object") {
    throw new HomeCarouselError(`Diapositive ${index + 1} invalide.`);
  }
  const record = raw as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id.trim() : "";
  if (!SLIDE_ID.test(id)) {
    throw new HomeCarouselError(`Identifiant de diapositive ${index + 1} invalide.`);
  }
  const alt = typeof record.alt === "string" ? record.alt.trim() : "";
  if (!alt || alt.length > MAX_HOME_CAROUSEL_ALT) {
    throw new HomeCarouselError(`Légende de la diapositive ${index + 1} invalide.`);
  }
  const imageDesktop = requiredImageSrc(record.imageDesktop, `Photo ordinateur de la diapositive ${index + 1}`);
  const imageTablet = optionalImageSrc(record.imageTablet, `Photo tablette de la diapositive ${index + 1}`);
  const imageMobile = optionalImageSrc(record.imageMobile, `Photo smartphone de la diapositive ${index + 1}`);
  const slide: HomeCarouselSlide = { id, alt, imageDesktop };
  if (imageTablet && imageTablet !== imageDesktop) slide.imageTablet = imageTablet;
  if (imageMobile && imageMobile !== imageDesktop) slide.imageMobile = imageMobile;
  return slide;
}

function slidesFromUnknown(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object" && Array.isArray((raw as { slides?: unknown }).slides)) {
    return (raw as { slides: unknown[] }).slides;
  }
  throw new HomeCarouselError("Le carrousel doit contenir une liste de diapositives.");
}

/** Valide le fichier enregistré. Lève HomeCarouselError si le contenu est refusé. */
export function parseHomeCarousel(raw: unknown): HomeCarouselSlide[] {
  const items = slidesFromUnknown(raw);
  if (items.length < MIN_HOME_CAROUSEL_SLIDES) {
    throw new HomeCarouselError("Le carrousel doit contenir au moins une diapositive.");
  }
  if (items.length > MAX_HOME_CAROUSEL_SLIDES) {
    throw new HomeCarouselError(`Le carrousel peut contenir au maximum ${MAX_HOME_CAROUSEL_SLIDES} diapositives.`);
  }
  const slides = items.map((item, index) => parseSlide(item, index));
  const ids = new Set<string>();
  for (const slide of slides) {
    if (ids.has(slide.id)) {
      throw new HomeCarouselError("Deux diapositives ont le même identifiant.");
    }
    ids.add(slide.id);
  }
  return slides;
}

/** Texte JSON enregistré dans data/home-carousel.json. */
export function serializeHomeCarouselJson(slides: HomeCarouselSlide[]): string {
  return `${JSON.stringify(serializeHomeCarousel(slides), null, 2)}\n`;
}

/** Prépare le JSON à enregistrer : omet tablette/smartphone s'ils reprennent l'ordinateur. */
export function serializeHomeCarousel(slides: HomeCarouselSlide[]): HomeCarouselFile {
  const parsed = parseHomeCarousel({ slides });
  return {
    slides: parsed.map((slide) => {
      const next: HomeCarouselSlide = {
        id: slide.id,
        alt: slide.alt,
        imageDesktop: slide.imageDesktop,
      };
      if (slide.imageTablet) next.imageTablet = slide.imageTablet;
      if (slide.imageMobile) next.imageMobile = slide.imageMobile;
      return next;
    }),
  };
}

/** Tablette ou smartphone manquant : on affiche la photo ordinateur. */
export function resolveSlideImages(slide: HomeCarouselSlide): ResolvedHomeCarouselSlide {
  return {
    id: slide.id,
    alt: slide.alt,
    imageDesktop: slide.imageDesktop,
    imageTablet: slide.imageTablet || slide.imageDesktop,
    imageMobile: slide.imageMobile || slide.imageDesktop,
  };
}

export function resolveHomeCarouselSlides(slides: HomeCarouselSlide[]): ResolvedHomeCarouselSlide[] {
  return slides.map(resolveSlideImages);
}

/** Diapositives valides, ou les 8 photos actuelles si le contenu est illisible. */
export function homeCarouselSlidesOrFallback(raw: unknown): HomeCarouselSlide[] {
  try {
    return parseHomeCarousel(raw);
  } catch {
    return DEFAULT_HOME_CAROUSEL_SLIDES.map((slide) => ({ ...slide }));
  }
}

/** Diapositives enregistrées. En cas de fichier illisible, reprend les 8 photos actuelles. */
export function readHomeCarousel(): HomeCarouselSlide[] {
  return homeCarouselSlidesOrFallback(carouselData);
}

export function resolvedHomeCarouselSlides(): ResolvedHomeCarouselSlide[] {
  return resolveHomeCarouselSlides(readHomeCarousel());
}

export function nextHomeCarouselSlideId(slides: HomeCarouselSlide[]): string {
  const used = new Set(slides.map((slide) => slide.id));
  for (let n = 1; n <= MAX_HOME_CAROUSEL_SLIDES + 8; n += 1) {
    const id = `hero-new-${n}`;
    if (!used.has(id)) return id;
  }
  return `hero-${Date.now().toString(36)}`;
}

export function uniqueHomeCarouselSrcs(slides: HomeCarouselSlide[]): string[] {
  const seen = new Set<string>();
  const srcs: string[] = [];
  for (const slide of slides) {
    for (const src of [slide.imageDesktop, slide.imageTablet, slide.imageMobile]) {
      if (!src || seen.has(src)) continue;
      seen.add(src);
      srcs.push(src);
    }
  }
  return srcs;
}
