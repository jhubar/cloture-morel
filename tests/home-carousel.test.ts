import { describe, expect, it } from "vitest";

import carouselData from "@/data/home-carousel.json";
import {
  DEFAULT_HOME_CAROUSEL_SLIDES,
  MAX_HOME_CAROUSEL_SLIDES,
  MIN_HOME_CAROUSEL_SLIDES,
  homeCarouselSlidesOrFallback,
  isHomeCarouselImageSrc,
  parseHomeCarousel,
  readHomeCarousel,
  resolveSlideImages,
  serializeHomeCarousel,
  serializeHomeCarouselJson,
  type HomeCarouselSlide,
} from "@/lib/home-carousel";
import { publishPricesSchema } from "@/lib/validation";

const desktop = "/images/site/realisations-de-clotures-par-clotures-et-travaux-morel-photos-a-fournir/1.webp";
const tablet = "/images/site/realisations-de-clotures-par-clotures-et-travaux-morel-photos-a-fournir/5.webp";
const mobile = "/images/admin/home-carousel/phone.jpg";

function slide(overrides: Partial<HomeCarouselSlide> = {}): HomeCarouselSlide {
  return {
    id: "hero-1",
    alt: "Clôture posée par Clôtures Morel en région liégeoise",
    imageDesktop: desktop,
    ...overrides,
  };
}

describe("carrousel de la page d'accueil", () => {
  it("reprend les 8 diapositives actuelles comme contenu initial", () => {
    const slides = parseHomeCarousel(carouselData);
    expect(slides).toHaveLength(8);
    expect(slides.map((item) => item.id)).toEqual(DEFAULT_HOME_CAROUSEL_SLIDES.map((item) => item.id));
    expect(slides.map((item) => item.imageDesktop)).toEqual(
      DEFAULT_HOME_CAROUSEL_SLIDES.map((item) => item.imageDesktop),
    );
    expect(slides.map((item) => item.alt)).toEqual(DEFAULT_HOME_CAROUSEL_SLIDES.map((item) => item.alt));
    expect(slides.every((item) => item.imageTablet === undefined && item.imageMobile === undefined)).toBe(true);
    expect(readHomeCarousel()).toEqual(slides);
  });

  it("accepte une photo tablette ou smartphone distincte", () => {
    const parsed = parseHomeCarousel({
      slides: [slide({ imageTablet: tablet, imageMobile: mobile })],
    });
    expect(parsed[0]).toEqual(slide({ imageTablet: tablet, imageMobile: mobile }));
  });

  it("utilise la photo ordinateur si la tablette ou le smartphone manque", () => {
    expect(resolveSlideImages(slide())).toEqual({
      id: "hero-1",
      alt: "Clôture posée par Clôtures Morel en région liégeoise",
      imageDesktop: desktop,
      imageTablet: desktop,
      imageMobile: desktop,
    });
    expect(resolveSlideImages(slide({ imageTablet: tablet }))).toMatchObject({
      imageTablet: tablet,
      imageMobile: desktop,
    });
    expect(resolveSlideImages(slide({ imageMobile: mobile }))).toMatchObject({
      imageTablet: desktop,
      imageMobile: mobile,
    });
  });

  it("omet tablette et smartphone à l'enregistrement s'ils reprennent l'ordinateur", () => {
    expect(
      serializeHomeCarousel([
        slide({ imageTablet: desktop, imageMobile: "" }),
      ]),
    ).toEqual({ slides: [slide()] });
  });

  it("refuse moins d'une diapositive et plus de 12", () => {
    expect(MIN_HOME_CAROUSEL_SLIDES).toBe(1);
    expect(MAX_HOME_CAROUSEL_SLIDES).toBe(12);
    expect(() => parseHomeCarousel({ slides: [] })).toThrow(/au moins une/i);
    const tooMany = Array.from({ length: 13 }, (_, index) =>
      slide({ id: `hero-${index + 1}`, imageDesktop: desktop }),
    );
    expect(() => parseHomeCarousel({ slides: tooMany })).toThrow(/maximum 12/i);
    expect(() => serializeHomeCarousel([])).toThrow(/au moins une/i);
    expect(() => serializeHomeCarousel(tooMany)).toThrow(/maximum 12/i);
  });

  it("refuse un chemin hors de /images/ ou qui remonte de dossier", () => {
    expect(() => parseHomeCarousel({ slides: [slide({ imageDesktop: "/photos/1.webp" })] })).toThrow(/\/images\//);
    expect(() => parseHomeCarousel({ slides: [slide({ imageDesktop: "/images/../secret.webp" })] })).toThrow(/\/images\//);
    expect(() =>
      parseHomeCarousel({ slides: [slide({ imageTablet: "https://example.com/photo.webp" })] }),
    ).toThrow(/\/images\//);
    expect(() => parseHomeCarousel({ slides: [slide({ imageMobile: "/images/site/foo/../../x.webp" })] })).toThrow(
      /\/images\//,
    );
  });

  it("n'accepte que les photos jpg, jpeg, png ou webp", () => {
    expect(isHomeCarouselImageSrc("/images/site/photo.webp")).toBe(true);
    expect(isHomeCarouselImageSrc("/images/admin/home-carousel/hero.jpg")).toBe(true);
    expect(isHomeCarouselImageSrc("/images/admin/home-carousel/hero.jpeg")).toBe(true);
    expect(isHomeCarouselImageSrc("/images/admin/home-carousel/hero.png")).toBe(true);
    expect(isHomeCarouselImageSrc("/images/site/photo.gif")).toBe(false);
    expect(isHomeCarouselImageSrc("/images/site/photo")).toBe(false);
    expect(() => parseHomeCarousel({ slides: [slide({ imageDesktop: "/images/site/photo.gif" })] })).toThrow(/\/images\//);
  });

  it("reprend les 8 photos actuelles si le schéma enregistré est invalide", () => {
    expect(homeCarouselSlidesOrFallback({ slides: [] })).toEqual(
      DEFAULT_HOME_CAROUSEL_SLIDES.map((item) => ({ ...item })),
    );
    expect(homeCarouselSlidesOrFallback({ slides: [{ id: "x" }] })).toEqual(
      DEFAULT_HOME_CAROUSEL_SLIDES.map((item) => ({ ...item })),
    );
    expect(homeCarouselSlidesOrFallback("pas un carrousel")).toEqual(
      DEFAULT_HOME_CAROUSEL_SLIDES.map((item) => ({ ...item })),
    );
  });

  it("refuse deux diapositives avec le même identifiant", () => {
    expect(() =>
      parseHomeCarousel({
        slides: [slide(), slide({ imageDesktop: tablet })],
      }),
    ).toThrow(/même identifiant/i);
  });

  it("sérialise le fichier JSON du carrousel", () => {
    const json = serializeHomeCarouselJson([slide({ imageTablet: tablet })]);
    expect(json.endsWith("\n")).toBe(true);
    expect(parseHomeCarousel(JSON.parse(json))).toEqual([slide({ imageTablet: tablet })]);
  });
});

describe("publication du carrousel", () => {
  it("accepte une publication qui ne change que le carrousel", () => {
    const parsed = publishPricesSchema.safeParse({
      baseSha: "abc",
      changes: [],
      homeCarousel: { slides: [slide({ imageTablet: tablet, imageMobile: mobile })] },
      homeCarouselSha: "",
    });
    expect(parsed.success).toBe(true);
  });

  it("refuse un carrousel vide ou trop long à la publication", () => {
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        homeCarousel: { slides: [] },
      }).success,
    ).toBe(false);
    const tooMany = Array.from({ length: 13 }, (_, index) => slide({ id: `hero-${index + 1}` }));
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        homeCarousel: { slides: tooMany },
      }).success,
    ).toBe(false);
  });

  it("autorise 32 photos à l'envoi et refuse la 33e", () => {
    const uploads = Array.from({ length: 32 }, (_, index) => ({
      src: `/images/admin/home-carousel/photo-${index + 1}.jpg`,
      content: "a".repeat(32),
    }));
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        homeCarousel: { slides: [slide()] },
        uploads,
      }).success,
    ).toBe(true);
    expect(
      publishPricesSchema.safeParse({
        baseSha: "abc",
        changes: [],
        homeCarousel: { slides: [slide()] },
        uploads: [...uploads, { src: "/images/admin/home-carousel/photo-33.jpg", content: "a".repeat(32) }],
      }).success,
    ).toBe(false);
  });
});
