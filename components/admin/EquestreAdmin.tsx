"use client";

import { useState, type FormEvent } from "react";
import type { AdminPhoto } from "@/components/admin/PhotoGalleryEditor";
import { normalizeRailCount, normalizeRailLength, slugValue } from "@/lib/equestre-config";
import { RAIL_COUNT_CHOICES } from "@/lib/equestre-builder";
import { equestreHeadGalleryId, equestreOptionGalleryId } from "@/lib/equestre-photos";
import type {
  EquestreAdminModel,
  EquestreEssenceDraft,
  EquestrePostDraft,
  EquestreRailDraft,
} from "@/lib/equestre-draft";

const fieldClass =
  "w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30";

interface EquestreAdminProps {
  model: EquestreAdminModel;
  photosFor: (galleryId: string) => AdminPhoto[];
  onAddPhoto: (galleryId: string, file: File) => void;
  onRemovePhoto: (galleryId: string, src: string) => void;
  onAltPhoto: (galleryId: string, src: string, alt: string) => void;
  onClearPhotos: (galleryIds: string[]) => void;
  onChange: (model: EquestreAdminModel) => void;
}

export function EquestreAdmin({ model, photosFor, onAddPhoto, onRemovePhoto, onAltPhoto, onClearPhotos, onChange }: EquestreAdminProps) {
  const [error, setError] = useState<string | null>(null);

  function update(next: EquestreAdminModel) {
    setError(null);
    onChange(next);
  }

  function patchEssence(key: string, patch: Partial<EquestreEssenceDraft>) {
    update({
      essences: model.essences.map((essence) => (essence.key === key ? { ...essence, ...patch } : essence)),
    });
  }

  function patchPost(essenceKey: string, postKey: string, patch: Partial<EquestrePostDraft>) {
    update({
      essences: model.essences.map((essence) =>
        essence.key === essenceKey
          ? {
              ...essence,
              posts: essence.posts.map((post) => (post.key === postKey ? { ...post, ...patch } : post)),
            }
          : essence,
      ),
    });
  }

  function patchRail(essenceKey: string, railKey: string, patch: Partial<EquestreRailDraft>) {
    update({
      essences: model.essences.map((essence) =>
        essence.key === essenceKey
          ? {
              ...essence,
              rails: essence.rails.map((rail) => (rail.key === railKey ? { ...rail, ...patch } : rail)),
            }
          : essence,
      ),
    });
  }

  return (
    <section className="mt-10 space-y-4">
      <div>
        <h2 className="font-display text-xl font-semibold text-forest-dark">Clôtures équestres</h2>
        <p className="mt-1 text-sm text-bark-muted">
          Les choix se règlent ici. Le prix se règle dans Prix, sur chaque gamme, y compris celles
          encore sans tarif catalogue : elles apparaissent en Sur demande tant qu’aucun prix n’est
          saisi. Ajoutez une photo au type de poteau, à chaque tête et à chaque lisse : le client la
          voit dès qu’il choisit cette option.
        </p>
      </div>
      {error && <p className="text-sm text-terracotta">{error}</p>}
      {model.essences.map((essence) => (
        <article key={essence.key} className="space-y-4 rounded-xl border border-sand-300 bg-white p-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-[16rem] flex-1 text-sm font-medium text-forest-dark">
              Essence
              <input
                value={essence.label}
                onChange={(event) => patchEssence(essence.key, { label: event.target.value })}
                className={`${fieldClass} mt-1.5`}
              />
            </label>
            <button
              type="button"
              className="text-sm text-terracotta underline-offset-2 hover:underline"
              onClick={() => {
                if (model.essences.length <= 1) {
                  setError("Gardez au moins une essence.");
                  return;
                }
                if (!window.confirm(`Retirer l’essence « ${essence.label} » ?`)) return;
                update({ essences: model.essences.filter((item) => item.key !== essence.key) });
              }}
            >
              Retirer cette essence
            </button>
          </div>

          <ValueList
            label="Traitements"
            values={essence.treatments.map((treatment) => treatment.label)}
            addLabel="Ajouter le traitement"
            onRemove={(label) =>
              patchEssence(essence.key, {
                treatments: essence.treatments.filter((treatment) => treatment.label !== label),
              })
            }
            onAdd={(label) => {
              if (essence.treatments.some((treatment) => treatment.label.toLowerCase() === label.toLowerCase())) {
                setError("Ce traitement est déjà indiqué.");
                return false;
              }
              const used = new Set(essence.treatments.map((treatment) => treatment.id));
              patchEssence(essence.key, {
                treatments: [...essence.treatments, { id: uniqueKey(slugValue(label), used), label }],
              });
              return true;
            }}
          />

          {essence.posts.map((post) => {
            return (
              <div key={post.key} className="space-y-3 rounded-lg bg-sand p-3">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="min-w-[16rem] flex-1 text-sm font-medium text-forest-dark">
                    Type de poteau
                    <input
                      value={post.label}
                      onChange={(event) => patchPost(essence.key, post.key, { label: event.target.value })}
                      className={`${fieldClass} mt-1.5`}
                    />
                  </label>
                  <button
                    type="button"
                    className="text-sm text-terracotta underline-offset-2 hover:underline"
                    onClick={() => {
                      if (!window.confirm(`Retirer le poteau « ${post.label} » ?`)) return;
                      onClearPhotos([
                        equestreOptionGalleryId("post", post.key),
                        ...post.tetes.map((tete) => equestreHeadGalleryId(post.key, tete)),
                      ]);
                      patchEssence(essence.key, {
                        posts: essence.posts.filter((item) => item.key !== post.key),
                      });
                    }}
                  >
                    Retirer ce poteau
                  </button>
                </div>
                <OptionPhoto
                  galleryId={equestreOptionGalleryId("post", post.key)}
                  photos={photosFor(equestreOptionGalleryId("post", post.key))}
                  onAdd={onAddPhoto}
                  onRemove={onRemovePhoto}
                  onAlt={onAltPhoto}
                />
                <div className="space-y-2">
                  <p className="text-sm font-medium text-forest-dark">Têtes</p>
                  <ul className="space-y-2">
                    {post.tetes.map((tete) => {
                      const galleryId = equestreHeadGalleryId(post.key, tete);
                      return (
                        <li key={tete} className="rounded-lg border border-sand-300 bg-white p-3">
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-sm text-forest-dark">{tete}</span>
                            <button
                              type="button"
                              className="text-sm text-terracotta underline-offset-2 hover:underline"
                              onClick={() => {
                                if (post.tetes.length > 1) onClearPhotos([galleryId]);
                                removeAxis(post, "tetes", tete);
                              }}
                            >
                              Retirer
                            </button>
                          </div>
                          <OptionPhoto
                            galleryId={galleryId}
                            photos={photosFor(galleryId)}
                            onAdd={onAddPhoto}
                            onRemove={onRemovePhoto}
                            onAlt={onAltPhoto}
                          />
                        </li>
                      );
                    })}
                  </ul>
                  <AddForm
                    label="Ajouter la tête"
                    placeholder="Têtes"
                    onAdd={(value) => addAxis(post, "tetes", value)}
                  />
                </div>
                <ValueList
                  label={post.sectionLabel === "Diamètre" ? "Diamètres" : "Sections"}
                  values={post.sections}
                  addLabel={post.sectionLabel === "Diamètre" ? "Ajouter le diamètre" : "Ajouter la section"}
                  onRemove={(value) => removeAxis(post, "sections", value)}
                  onAdd={(value) => addAxis(post, "sections", value)}
                />
                <ValueList
                  label={post.heightLabel === "Longueur" ? "Longueurs" : "Hauteurs"}
                  values={post.hauteurs}
                  addLabel={post.heightLabel === "Longueur" ? "Ajouter la longueur" : "Ajouter la hauteur"}
                  onRemove={(value) => removeAxis(post, "hauteurs", value)}
                  onAdd={(value) => addAxis(post, "hauteurs", value)}
                />
              </div>
            );
          })}

          <AddForm
            label="Ajouter un type de poteau"
            placeholder="Ex. Poteaux chanfreinés"
            onAdd={(label) => {
              const used = new Set(model.essences.flatMap((item) => item.posts.map((post) => post.categoryId)));
              const id = uniqueKey(`equestre-extra-${slugValue(label)}`, used);
              const post: EquestrePostDraft = {
                key: `${essence.key}::${id}::${label}`,
                label,
                categoryId: id,
                article: label,
                builtin: false,
                sectionLabel: "Section",
                heightLabel: "Hauteur",
                tetes: ["Plate"],
                sections: ["10 x 10 cm"],
                hauteurs: ["200 cm"],
                galleryId: null,
              };
              patchEssence(essence.key, { posts: [...essence.posts, post] });
              return true;
            }}
          />

          <div className="space-y-3 rounded-lg border border-dashed border-sand-300 p-3">
            <div>
              <p className="text-sm font-medium text-forest-dark">Nouvelle lisse</p>
              <p className="mt-1 text-xs text-bark-muted">
                Le nom saisi devient le bouton proposé au client.
              </p>
            </div>
            <AddForm
              label="Ajouter cette lisse"
              placeholder="Nom de la nouvelle lisse"
              onAdd={(label) => {
                if (essence.rails.some((rail) => rail.label.toLowerCase() === label.toLowerCase())) {
                  setError("Deux lisses portent le même nom.");
                  return false;
                }
                const used = new Set(model.essences.flatMap((item) => item.rails.map((rail) => rail.categoryId)));
                const id = uniqueKey(`equestre-extra-rail-${slugValue(label)}`, used);
                const rail: EquestreRailDraft = {
                  key: `${essence.key}::${id}::${label}`,
                  label,
                  categoryId: id,
                  article: label,
                  builtin: false,
                  lengths: ["250 cm", "300 cm"],
                  railCounts: [...RAIL_COUNT_CHOICES],
                  galleryId: null,
                };
                patchEssence(essence.key, { rails: [...essence.rails, rail] });
                return true;
              }}
            />
          </div>

          {essence.rails.map((rail) => {
            return (
              <div key={rail.key} className="space-y-3 rounded-lg bg-sand p-3">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="min-w-[16rem] flex-1 text-sm font-medium text-forest-dark">
                    Nom
                    <input
                      value={rail.label}
                      aria-label={`Nom de ${rail.label}`}
                      onChange={(event) => patchRail(essence.key, rail.key, { label: event.target.value })}
                      className={`${fieldClass} mt-1.5`}
                    />
                  </label>
                  <button
                    type="button"
                    className="text-sm text-terracotta underline-offset-2 hover:underline"
                    onClick={() => {
                      if (!window.confirm(`Retirer la lisse « ${rail.label} » ?`)) return;
                      onClearPhotos([equestreOptionGalleryId("rail", rail.key)]);
                      patchEssence(essence.key, {
                        rails: essence.rails.filter((item) => item.key !== rail.key),
                      });
                    }}
                  >
                    Retirer cette lisse
                  </button>
                </div>
                <OptionPhoto
                  galleryId={equestreOptionGalleryId("rail", rail.key)}
                  photos={photosFor(equestreOptionGalleryId("rail", rail.key))}
                  onAdd={onAddPhoto}
                  onRemove={onRemovePhoto}
                  onAlt={onAltPhoto}
                />
                <ValueList
                  label="Longueurs"
                  values={rail.lengths}
                  addLabel="Ajouter la longueur"
                  placeholder="Ex. 250 cm"
                  onRemove={(value) => {
                    if (rail.lengths.length <= 1) {
                      setError("Gardez au moins une longueur de lisse.");
                      return;
                    }
                    patchRail(essence.key, rail.key, {
                      lengths: rail.lengths.filter((item) => item !== value),
                    });
                  }}
                  onAdd={(value) => {
                    const length = normalizeRailLength(value);
                    if (!length) {
                      setError("Indiquez une longueur, par exemple 250 cm.");
                      return false;
                    }
                    if (rail.lengths.some((item) => item.toLowerCase() === length.toLowerCase())) {
                      setError("Cette longueur existe déjà.");
                      return false;
                    }
                    patchRail(essence.key, rail.key, { lengths: [...rail.lengths, length] });
                    return true;
                  }}
                />
                <ValueList
                  label="Rangs de lisses"
                  values={rail.railCounts.map(String)}
                  addLabel="Ajouter un rang"
                  placeholder="Ex. 3"
                  minLength={1}
                  onRemove={(value) => {
                    if (rail.railCounts.length <= 1) {
                      setError("Gardez au moins un rang de lisses.");
                      return;
                    }
                    patchRail(essence.key, rail.key, {
                      railCounts: rail.railCounts.filter((count) => String(count) !== value),
                    });
                  }}
                  onAdd={(value) => {
                    const count = normalizeRailCount(value);
                    if (count == null) {
                      setError("Indiquez un nombre de rangs entre 1 et 8.");
                      return false;
                    }
                    if (rail.railCounts.includes(count)) {
                      setError("Ce nombre de rangs existe déjà.");
                      return false;
                    }
                    patchRail(essence.key, rail.key, {
                      railCounts: [...rail.railCounts, count].sort((a, b) => a - b),
                    });
                    return true;
                  }}
                />
              </div>
            );
          })}
        </article>
      ))}

      <AddForm
        label="Ajouter une essence"
        placeholder="Ex. Châtaignier"
        onAdd={(label) => {
          if (model.essences.some((essence) => essence.label.toLowerCase() === label.toLowerCase())) {
            setError("Deux essences portent le même nom.");
            return false;
          }
          const used = new Set(model.essences.map((essence) => essence.key));
          const key = uniqueKey(slugValue(label), used);
          const template = model.essences.find((item) => item.key === "acacia") ?? model.essences[0];
          update({
            essences: [
              ...model.essences,
              {
                key,
                label,
                builtin: false,
                treatments: [],
                posts: [],
                rails: template.rails
                  .filter((rail) => rail.builtin)
                  .map((rail) => ({
                    ...rail,
                    key: `${key}::${rail.categoryId}::${rail.article}`,
                    railCounts: [...rail.railCounts],
                  })),
              },
            ],
          });
          return true;
        }}
      />
    </section>
  );

  function removeAxis(post: EquestrePostDraft, field: "tetes" | "sections" | "hauteurs", value: string) {
    const essence = model.essences.find((item) => item.posts.some((candidate) => candidate.key === post.key));
    if (!essence) return;
    if (post[field].length <= 1) {
      setError(
        field === "tetes"
          ? "Gardez au moins une tête."
          : `Gardez au moins une ${field === "sections" ? post.sectionLabel.toLowerCase() : post.heightLabel.toLowerCase()}.`,
      );
      return;
    }
    patchPost(essence.key, post.key, { [field]: post[field].filter((item) => item !== value) });
  }

  function addAxis(post: EquestrePostDraft, field: "tetes" | "sections" | "hauteurs", value: string): boolean {
    const essence = model.essences.find((item) => item.posts.some((candidate) => candidate.key === post.key));
    if (!essence) return false;
    if (post[field].some((item) => item.toLowerCase() === value.toLowerCase())) {
      setError("Cette valeur existe déjà.");
      return false;
    }
    patchPost(essence.key, post.key, { [field]: [...post[field], value] });
    return true;
  }
}

function OptionPhoto({
  galleryId,
  photos,
  onAdd,
  onRemove,
  onAlt,
}: {
  galleryId: string;
  photos: AdminPhoto[];
  onAdd: (galleryId: string, file: File) => void;
  onRemove: (galleryId: string, src: string) => void;
  onAlt: (galleryId: string, src: string, alt: string) => void;
}) {
  const photo = photos[0];
  return (
    <div className="mt-2 space-y-2">
    <div className="flex flex-wrap items-center gap-3">
      {photo ? (
        <img src={photo.preview || photo.src} alt={photo.alt} className="h-16 w-20 rounded-lg object-cover" />
      ) : (
        <div className="flex h-16 w-20 items-center justify-center rounded-lg border border-dashed border-sand-300 text-center text-[10px] text-bark-muted">
          Photo
        </div>
      )}
      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-sand-300 bg-white px-3 text-sm font-medium text-forest-dark">
        {photo ? "Remplacer" : "Ajouter une photo"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            if (photo) onRemove(galleryId, photo.src);
            onAdd(galleryId, file);
          }}
        />
      </label>
      {photo && (
        <button
          type="button"
          className="min-h-11 text-sm text-terracotta underline-offset-2 hover:underline"
          onClick={() => onRemove(galleryId, photo.src)}
        >
          Retirer la photo
        </button>
      )}
    </div>
      {photo && (
        <label className="block text-sm font-medium text-forest-dark">
          Légende
          <input
            value={photo.alt}
            maxLength={240}
            onChange={(event) => onAlt(galleryId, photo.src, event.target.value)}
            className={`${fieldClass} mt-1`}
          />
        </label>
      )}
    </div>
  );
}

function ValueList({
  label,
  values,
  addLabel,
  placeholder,
  minLength = 2,
  onRemove,
  onAdd,
}: {
  label: string;
  values: string[];
  addLabel: string;
  placeholder?: string;
  minLength?: number;
  onRemove: (value: string) => void;
  onAdd: (value: string) => boolean;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-forest-dark">{label}</p>
      <ul className="flex flex-wrap gap-2">
        {values.map((value) => (
          <li key={value} className="inline-flex min-h-9 items-center gap-2 rounded-full border border-sand-300 bg-white px-3 text-sm text-bark">
            <span>{value}</span>
            <button
              type="button"
              className="text-terracotta"
              onClick={() => {
                if (!window.confirm(`Retirer « ${value} » ?`)) return;
                onRemove(value);
              }}
              aria-label={`Retirer ${value}`}
            >
              ×
            </button>
          </li>
        ))}
        {values.length === 0 && <li className="text-sm text-bark-muted">Aucun</li>}
      </ul>
      <AddForm label={addLabel} placeholder={placeholder ?? label} minLength={minLength} onAdd={onAdd} />
    </div>
  );
}

function AddForm({
  label,
  placeholder,
  minLength = 2,
  onAdd,
}: {
  label: string;
  placeholder: string;
  minLength?: number;
  onAdd: (value: string) => boolean;
}) {
  const [value, setValue] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = value.trim();
    if (next.length < minLength || next.length > 80) return;
    if (onAdd(next)) setValue("");
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className={`${fieldClass} max-w-xs`}
      />
      <button type="submit" className="text-sm font-medium text-forest underline-offset-2 hover:underline">
        {label}
      </button>
    </form>
  );
}

function uniqueKey(base: string, used: Set<string>): string {
  let key = base || "element";
  let index = 2;
  while (used.has(key)) {
    key = `${base}-${index}`;
    index += 1;
  }
  return key;
}
