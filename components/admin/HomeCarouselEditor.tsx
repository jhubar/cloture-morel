"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { poseGalleryImages } from "@/lib/assets";
import { legendLooksLikeFilename } from "@/lib/admin/photo-legend";
import {
  MAX_HOME_CAROUSEL_ALT,
  MAX_HOME_CAROUSEL_SLIDES,
  MIN_HOME_CAROUSEL_SLIDES,
  nextHomeCarouselSlideId,
  readHomeCarousel,
  resolveSlideImages,
  type HomeCarouselSlide,
} from "@/lib/home-carousel";

export type HomeCarouselSlot = "desktop" | "tablet" | "mobile";

export interface HomeCarouselPhotoChoice {
  src: string;
  alt: string;
}

export interface HomeCarouselUploadRequest {
  /** Null when the upload creates a new slide. */
  slideId: string | null;
  slot: HomeCarouselSlot;
}

interface HomeCarouselEditorProps {
  slides: HomeCarouselSlide[];
  onChange: (slides: HomeCarouselSlide[]) => void;
  /** Photos déjà en ligne. Par défaut : carrousel actuel + réalisations Pose. */
  existingPhotos?: HomeCarouselPhotoChoice[];
  /** Photos du catalogue, proposées seulement après un filtre explicite. */
  cataloguePhotos?: HomeCarouselPhotoChoice[];
  /** Aperçus locaux (data URL) indexés par src, après compression côté parent. */
  previews?: Record<string, string>;
  /**
   * Le parent compresse le fichier (compressPhoto) puis met à jour `slides`.
   * Sans ce callback, le bouton Téléverser reste visible mais inactif.
   */
  onUpload?: (request: HomeCarouselUploadRequest, file: File) => void;
  homepageHref?: string;
}

const SLOT_LABEL: Record<HomeCarouselSlot, string> = {
  desktop: "Ordinateur",
  tablet: "Tablette",
  mobile: "Smartphone",
};

const SLOT_PREVIEW_CLASS: Record<HomeCarouselSlot, string> = {
  desktop: "aspect-[16/9] w-full",
  tablet: "aspect-[4/3] w-full",
  mobile: "mx-auto aspect-[9/16] w-24",
};

const fieldClass =
  "w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30";

function defaultPhotoChoices(slides: HomeCarouselSlide[]): HomeCarouselPhotoChoice[] {
  const seen = new Set<string>();
  const choices: HomeCarouselPhotoChoice[] = [];
  const push = (src: string | null | undefined, alt: string) => {
    if (!src || seen.has(src)) return;
    seen.add(src);
    choices.push({ src, alt });
  };
  for (const slide of [...slides, ...readHomeCarousel()]) {
    push(slide.imageDesktop, slide.alt);
    push(slide.imageTablet, slide.alt);
    push(slide.imageMobile, slide.alt);
  }
  for (const photo of poseGalleryImages) {
    push(photo.src, photo.alt);
  }
  return choices;
}

function slotSrc(slide: HomeCarouselSlide, slot: HomeCarouselSlot): string | undefined {
  if (slot === "desktop") return slide.imageDesktop;
  if (slot === "tablet") return slide.imageTablet;
  return slide.imageMobile;
}

function withSlot(slide: HomeCarouselSlide, slot: HomeCarouselSlot, src: string | undefined): HomeCarouselSlide {
  if (slot === "desktop") {
    return { ...slide, imageDesktop: src || slide.imageDesktop };
  }
  const next = { ...slide };
  if (slot === "tablet") {
    if (!src || src === slide.imageDesktop) delete next.imageTablet;
    else next.imageTablet = src;
    return next;
  }
  if (!src || src === slide.imageDesktop) delete next.imageMobile;
  else next.imageMobile = src;
  return next;
}

function previewSrc(src: string | undefined, previews?: Record<string, string>): string | undefined {
  if (!src) return undefined;
  return previews?.[src] || src;
}

function photoMatches(photo: HomeCarouselPhotoChoice, query: string): boolean {
  if (!query) return true;
  const haystack = `${photo.alt} ${photo.src}`.toLocaleLowerCase("fr");
  return haystack.includes(query);
}

export function HomeCarouselEditor({
  slides,
  onChange,
  existingPhotos,
  cataloguePhotos = [],
  previews,
  onUpload,
  homepageHref,
}: HomeCarouselEditorProps) {
  const photos = useMemo(
    () => existingPhotos ?? defaultPhotoChoices(slides),
    [existingPhotos, slides],
  );
  const [picker, setPicker] = useState<{ slideId: string | null; slot: HomeCarouselSlot } | null>(null);
  const [query, setQuery] = useState("");
  const [includeCatalogue, setIncludeCatalogue] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const canAdd = slides.length < MAX_HOME_CAROUSEL_SLIDES;
  const canRemove = slides.length > MIN_HOME_CAROUSEL_SLIDES;

  const pickerPhotos = useMemo(() => {
    const seen = new Set<string>();
    const list: HomeCarouselPhotoChoice[] = [];
    const push = (photo: HomeCarouselPhotoChoice) => {
      if (!photo.src || seen.has(photo.src)) return;
      seen.add(photo.src);
      list.push(photo);
    };
    for (const photo of photos) push(photo);
    if (includeCatalogue) {
      for (const photo of cataloguePhotos) push(photo);
    }
    const needle = query.trim().toLocaleLowerCase("fr");
    return list.filter((photo) => photoMatches(photo, needle));
  }, [photos, cataloguePhotos, includeCatalogue, query]);

  useEffect(() => {
    if (!picker) return;
    const node = pickerRef.current;
    node?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    searchRef.current?.focus();
  }, [picker]);

  function openPicker(next: { slideId: string | null; slot: HomeCarouselSlot }) {
    setQuery("");
    setIncludeCatalogue(false);
    setPicker(next);
  }

  function closePicker() {
    setPicker(null);
    setQuery("");
    setIncludeCatalogue(false);
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    onChange(next);
  }

  function remove(id: string, index: number) {
    if (!canRemove) return;
    if (!window.confirm(`Retirer la diapositive ${index + 1} ?`)) return;
    onChange(slides.filter((slide) => slide.id !== id));
    if (picker?.slideId === id) closePicker();
  }

  function updateAlt(id: string, alt: string) {
    onChange(slides.map((slide) => (slide.id === id ? { ...slide, alt } : slide)));
  }

  function applyPhoto(slideId: string | null, slot: HomeCarouselSlot, src: string, alt: string) {
    if (slideId === null) {
      if (!canAdd) return;
      onChange([
        ...slides,
        {
          id: nextHomeCarouselSlideId(slides),
          alt: alt.trim() || "Réalisation de clôture par Clôtures Morel",
          imageDesktop: src,
        },
      ]);
      closePicker();
      return;
    }
    onChange(slides.map((slide) => (slide.id === slideId ? withSlot(slide, slot, src) : slide)));
    closePicker();
  }

  function clearOptional(slideId: string, slot: "tablet" | "mobile") {
    onChange(slides.map((slide) => (slide.id === slideId ? withSlot(slide, slot, undefined) : slide)));
  }

  function renderPicker() {
    if (!picker) return null;
    return (
      <div
        ref={pickerRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="carousel-picker-title"
        className="mt-4 rounded-xl border border-forest/30 bg-white p-4 shadow-sm"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p id="carousel-picker-title" className="text-sm font-medium text-forest-dark">
            {picker.slideId === null
              ? "Choisir la photo de la nouvelle diapositive"
              : `Choisir une photo — ${SLOT_LABEL[picker.slot]}`}
          </p>
          <button
            type="button"
            className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm text-forest-dark"
            onClick={closePicker}
          >
            Fermer
          </button>
        </div>
        <label className="block text-sm font-medium text-forest-dark" htmlFor="carousel-picker-search">
          Rechercher une photo
          <input
            ref={searchRef}
            id="carousel-picker-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Légende ou nom de fichier"
            className={`${fieldClass} mt-1`}
          />
        </label>
        {cataloguePhotos.length > 0 && (
          <label className="mt-3 flex min-h-11 items-center gap-2 text-sm text-forest-dark">
            <input
              type="checkbox"
              checked={includeCatalogue}
              onChange={(event) => setIncludeCatalogue(event.target.checked)}
            />
            Afficher aussi les photos du catalogue
          </label>
        )}
        {pickerPhotos.length === 0 ? (
          <p className="mt-3 text-sm text-bark-muted">Aucune photo ne correspond à cette recherche.</p>
        ) : (
          <ul className="mt-3 grid max-h-80 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-4 lg:grid-cols-6">
            {pickerPhotos.map((photo) => (
              <li key={photo.src}>
                <button
                  type="button"
                  className="w-full overflow-hidden rounded-lg border border-sand-300 text-left hover:border-forest"
                  onClick={() => applyPhoto(picker.slideId, picker.slot, photo.src, photo.alt)}
                >
                  <span className="relative block h-20 bg-sand-200">
                    <img
                      src={previewSrc(photo.src, previews)}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </span>
                  <span className="block truncate px-1.5 py-1 text-[11px] text-bark-muted">{photo.alt}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-forest-dark">Carrousel de la page d’accueil</h2>
        <p className="mt-1 max-w-2xl text-sm text-bark-muted">
          Photos uniquement. Les textes du bandeau restent inchangés. Vous pouvez ajouter, retirer et
          réordonner les diapositives, et choisir une photo distincte pour l’ordinateur, la tablette
          et le smartphone.
        </p>
        {homepageHref && (
          <p className="mt-2">
            <a
              href={homepageHref}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-forest underline-offset-2 hover:underline"
            >
              Voir la page d’accueil
            </a>
            <span className="mt-1 block text-xs text-bark-muted">
              Les changements apparaissent sur le site après publication.
            </span>
          </p>
        )}
      </div>

      <ol className="space-y-4">
        {slides.map((slide, index) => {
          const resolved = resolveSlideImages(slide);
          const pickerHere = picker?.slideId === slide.id;
          return (
            <li key={slide.id} className="rounded-xl border border-sand-300 bg-white p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-forest-dark">Diapositive {index + 1}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
                    disabled={index === 0}
                    aria-label={`Monter la diapositive ${index + 1}`}
                    onClick={() => move(index, -1)}
                  >
                    Monter
                  </button>
                  <button
                    type="button"
                    className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
                    disabled={index === slides.length - 1}
                    aria-label={`Descendre la diapositive ${index + 1}`}
                    onClick={() => move(index, 1)}
                  >
                    Descendre
                  </button>
                  <button
                    type="button"
                    className="min-h-11 rounded-lg border border-terracotta/40 px-3 text-sm font-medium text-terracotta disabled:opacity-40"
                    disabled={!canRemove}
                    aria-label={`Retirer la diapositive ${index + 1}`}
                    onClick={() => remove(slide.id, index)}
                  >
                    Retirer
                  </button>
                </div>
              </div>

              {!canRemove && (
                <p className="mb-3 text-sm text-bark-muted">Il doit rester au moins une diapositive.</p>
              )}

              <div className="relative mb-4 aspect-[16/9] overflow-hidden rounded-lg bg-sand-200">
                <img
                  src={previewSrc(resolved.imageDesktop, previews)}
                  alt=""
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-forest-dark/70 via-forest-dark/25 to-transparent"
                />
              </div>

              <label className="block text-sm font-medium text-forest-dark" htmlFor={`${slide.id}-alt`}>
                Légende
                <input
                  id={`${slide.id}-alt`}
                  value={slide.alt}
                  maxLength={MAX_HOME_CAROUSEL_ALT}
                  onChange={(event) => updateAlt(slide.id, event.target.value)}
                  className={`${fieldClass} mt-1`}
                />
              </label>
              {legendLooksLikeFilename(slide.alt) && (
                <p className="mt-1 text-xs text-terracotta">
                  Cette légende ressemble à un nom de fichier. Elle est lue par les lecteurs d’écran : réécrivez-la.
                </p>
              )}

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {(["desktop", "tablet", "mobile"] as const).map((slot) => {
                  const current = slotSrc(slide, slot);
                  const shown = previewSrc(current || (slot === "desktop" ? slide.imageDesktop : resolved.imageDesktop), previews);
                  const emptyOptional = slot !== "desktop" && !current;
                  return (
                    <div key={slot} className="rounded-lg border border-sand-300 bg-sand p-2">
                      <p className="text-xs font-medium text-forest-dark">{SLOT_LABEL[slot]}</p>
                      <div className={`relative mt-2 overflow-hidden rounded-md bg-sand-200 ${SLOT_PREVIEW_CLASS[slot]}`}>
                        {shown ? (
                          <img src={shown} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="grid h-full place-items-center text-xs text-bark-muted">Aucune photo</div>
                        )}
                      </div>
                      {slot !== "desktop" && (
                        <p className="mt-2 text-xs text-bark-muted">
                          {emptyOptional
                            ? "Si vide, la photo ordinateur est utilisée."
                            : "Une photo dédiée est utilisée pour cet écran."}
                        </p>
                      )}
                      <div className="mt-2 flex flex-col gap-1">
                        <button
                          type="button"
                          className="min-h-11 rounded border border-sand-300 bg-white px-2 text-sm text-forest-dark"
                          onClick={() => openPicker({ slideId: slide.id, slot })}
                        >
                          Choisir une photo existante
                        </button>
                        <label
                          className={`inline-flex min-h-11 items-center justify-center rounded border border-sand-300 bg-white px-2 text-sm text-forest-dark ${
                            onUpload ? "cursor-pointer" : "cursor-not-allowed opacity-40"
                          }`}
                        >
                          Téléverser une photo
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="sr-only"
                            disabled={!onUpload}
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              event.target.value = "";
                              if (file && onUpload) onUpload({ slideId: slide.id, slot }, file);
                            }}
                          />
                        </label>
                        {emptyOptional ? null : slot !== "desktop" ? (
                          <button
                            type="button"
                            className="min-h-11 rounded border border-sand-300 px-2 text-sm text-bark-muted"
                            onClick={() => clearOptional(slide.id, slot)}
                          >
                            Reprendre la photo ordinateur
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>

              {pickerHere && renderPicker()}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="inline-flex min-h-11 items-center rounded-lg bg-forest px-4 text-sm font-medium text-white disabled:opacity-40"
          disabled={!canAdd}
          onClick={() => openPicker({ slideId: null, slot: "desktop" })}
        >
          Ajouter une diapositive
        </button>
        {canAdd && onUpload && (
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-sand-300 px-4 text-sm font-medium text-forest-dark">
            Ajouter en téléversant
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) onUpload({ slideId: null, slot: "desktop" }, file);
              }}
            />
          </label>
        )}
        {!canAdd && (
          <p className="text-sm text-bark-muted">Maximum {MAX_HOME_CAROUSEL_SLIDES} diapositives.</p>
        )}
      </div>

      {picker?.slideId === null && renderPicker()}
    </div>
  );
}
