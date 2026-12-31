"use client";

import { useState } from "react";
import { legendLooksLikeFilename } from "@/lib/admin/photo-legend";

export interface FamilyPhotoChoice {
  src: string;
  alt: string;
  preview?: string;
}

export interface FamilyPhotosAdminFamily {
  id: string;
  label: string;
}

interface FamilyPhotosAdminProps {
  families: FamilyPhotosAdminFamily[];
  covers: Record<string, FamilyPhotoChoice | null>;
  choices: Record<string, FamilyPhotoChoice[]>;
  canPublish?: boolean;
  onPick: (familyId: string, photo: FamilyPhotoChoice) => void;
  onUpload: (familyId: string, file: File) => void;
  onClear: (familyId: string) => void;
  onAlt: (familyId: string, src: string, alt: string) => void;
}

function photoSrc(photo: FamilyPhotoChoice): string {
  return photo.preview || photo.src;
}

function familyAnchor(familyId: string): string {
  return `famille-${familyId}`;
}

/** Choix de la photo principale de chaque famille du catalogue. */
export function FamilyPhotosAdmin({
  families,
  covers,
  choices,
  canPublish = true,
  onPick,
  onUpload,
  onClear,
  onAlt,
}: FamilyPhotosAdminProps) {
  const [openChoices, setOpenChoices] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-semibold text-forest-dark">Photos des familles</h2>
        <p className="mt-1 max-w-2xl text-sm text-bark-muted">
          Cette photo apparaît sur la grille des familles du Catalogue. Une seule photo par famille.
          Vous pouvez reprendre une photo déjà en ligne, ou en envoyer une nouvelle. Un nouvel envoi
          remplace la photo affichée.
        </p>
      </div>

      <nav aria-label="Familles du catalogue" className="rounded-xl border border-sand-300 bg-white p-4">
        <p className="text-sm font-medium text-forest-dark">Aller à une famille</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {families.map((family) => {
            const cover = covers[family.id] ?? null;
            return (
              <li key={family.id}>
                <a
                  href={`#${familyAnchor(family.id)}`}
                  className="inline-flex min-h-11 items-center rounded-lg border border-sand-300 px-3 text-sm text-forest-dark hover:border-forest"
                >
                  {family.label}
                  <span className="ml-2 text-xs text-bark-muted">{cover ? "Photo" : "Vide"}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {families.map((family) => {
        const cover = covers[family.id] ?? null;
        const familyChoices = choices[family.id] ?? [];
        const choiceSrcs = new Set(familyChoices.map((photo) => photo.src));
        const extraCover = cover && !choiceSrcs.has(cover.src) ? [cover] : [];
        const grid = [...familyChoices, ...extraCover];
        const choicesOpen = Boolean(openChoices[family.id]);

        return (
          <section
            key={family.id}
            id={familyAnchor(family.id)}
            className="scroll-mt-24 rounded-xl border border-sand-300 bg-white p-4"
          >
            <h3 className="text-base font-medium text-forest-dark">{family.label}</h3>

            <div className="mt-4">
              <p className="text-xs font-medium uppercase tracking-wide text-bark-muted">Photo actuelle</p>
              {cover ? (
                <div className="mt-2 max-w-sm overflow-hidden rounded-lg border border-sand-300 bg-sand-200">
                  <img src={photoSrc(cover)} alt={cover.alt} className="aspect-[16/10] w-full object-cover" />
                  <label className="block px-3 py-2 text-sm font-medium text-forest-dark">
                    Légende
                    <input
                      value={cover.alt}
                      maxLength={240}
                      onChange={(event) => onAlt(family.id, cover.src, event.target.value)}
                      className="mt-1 w-full rounded-lg border border-sand-300 bg-white px-2 py-1.5 text-sm font-normal text-bark"
                    />
                  </label>
                  {legendLooksLikeFilename(cover.alt) && (
                    <p className="px-3 pb-2 text-xs text-terracotta">
                      Cette légende ressemble à un nom de fichier. Elle est visible sur le site : réécrivez-la.
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-sm text-bark-muted">
                  Aucune photo. La vignette du Catalogue affiche un emplacement vide.
                </p>
              )}
            </div>

            {grid.length > 0 ? (
              <div className="mt-4">
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center rounded-lg border border-sand-300 px-4 text-sm font-medium text-forest-dark"
                  aria-expanded={choicesOpen}
                  onClick={() =>
                    setOpenChoices((current) => ({ ...current, [family.id]: !current[family.id] }))
                  }
                >
                  {choicesOpen
                    ? "Masquer les photos de cette famille"
                    : "Choisir parmi les photos de cette famille"}
                </button>
                {choicesOpen && (
                  <fieldset className="mt-4">
                    <legend className="text-xs font-medium uppercase tracking-wide text-bark-muted">
                      Photos de cette famille
                    </legend>
                    <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      {grid.map((photo) => {
                        const selected = cover?.src === photo.src;
                        return (
                          <li key={photo.src}>
                            <button
                              type="button"
                              onClick={() => onPick(family.id, photo)}
                              aria-pressed={selected}
                              aria-label={`Choisir ${photo.alt} pour ${family.label}`}
                              className={`w-full rounded-xl border p-2 text-left ${
                                selected ? "border-forest bg-sage-soft/40" : "border-sand-300 bg-white"
                              }`}
                            >
                              <span className="relative block h-28 overflow-hidden rounded-lg bg-sand-200">
                                <img src={photoSrc(photo)} alt="" className="h-full w-full object-cover" />
                                {selected && (
                                  <span className="absolute bottom-1 left-1 rounded bg-forest px-1.5 py-0.5 text-[10px] font-medium text-white">
                                    Affichée
                                  </span>
                                )}
                              </span>
                              <span className="mt-2 block text-xs text-bark">{photo.alt}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </fieldset>
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm text-bark-muted">
                Aucune photo de cette famille n’est encore en ligne. Envoyez-en une.
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <label
                className={`inline-flex min-h-11 items-center rounded-lg bg-forest px-4 text-sm font-medium text-white ${
                  canPublish ? "cursor-pointer" : "cursor-not-allowed opacity-40"
                }`}
              >
                {cover ? "Remplacer la photo" : "Envoyer une photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={!canPublish}
                  aria-label={`${cover ? "Remplacer" : "Envoyer"} une photo pour ${family.label}`}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file && canPublish) onUpload(family.id, file);
                  }}
                />
              </label>
              {cover && (
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center rounded-lg border border-terracotta/40 px-4 text-sm font-medium text-terracotta"
                  onClick={() => {
                    if (!window.confirm(`Retirer la photo de ${family.label} ?`)) return;
                    onClear(family.id);
                  }}
                >
                  Retirer la photo
                </button>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
