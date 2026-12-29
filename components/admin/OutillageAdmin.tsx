"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { PhotoGalleryEditor, type AdminPhoto } from "@/components/admin/PhotoGalleryEditor";
import type { ArticleDraft } from "@/components/admin/ArticleAdder";
import { adminShowsFallbackTaille, displayAdminIdentity, type AdminRow } from "@/lib/admin/rows";
import {
  AVAILABILITY_VALUES,
  evaluateDraft,
  type PriceDraft,
  type PriceLabel,
} from "@/lib/admin/prices";
import { initialDraft } from "@/lib/admin/drafts";
import {
  clearedPackagingFields,
  existingOutillageGalleryId,
  groupOrderByFamily,
  outillageGalleryId,
  prepareOutillageArticleAddition,
  readOutillagePackaging,
  syncItemOrder,
  type OutillagePackagingMode,
} from "@/lib/admin/outillage";
import { parseBelgianAmount, PricePatchError } from "@/lib/admin/prices";
import { adminPendingMatchesSearch, adminSearchIsActive } from "@/lib/admin/search";
import type { AdminGallery } from "@/lib/assets";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30";

const PACKAGING_LABELS: Record<OutillagePackagingMode, string> = {
  unit: "À l'unité",
  pack: "Sachet, carton possible",
  descriptive: "Lot avec contenu descriptif",
};

const PACKAGING_HELP =
  "À l'unité : prix de la pièce. Sachet : prix du sachet, carton optionnel. Lot descriptif : contenu affiché au client.";

function amountFieldLabel(mode: OutillagePackagingMode): string {
  return mode === "pack" ? "Prix du sachet HTVA" : "Montant HTVA";
}

interface OutillageAdminProps {
  title: string;
  categoryId: string;
  simple?: boolean;
  rows: AdminRow[];
  visibleRowIds?: string[];
  searchQuery?: string;
  parentTitle?: string | null;
  subParentTitle?: string | null;
  suggestedFamily?: string;
  pending: Array<ArticleDraft & { id: string }>;
  pendingRemovals: { id: string; label: string }[];
  drafts: Record<string, PriceDraft>;
  dirtyIds: Set<string>;
  description: string;
  descriptionError: string | null;
  families: string[];
  order: string[];
  photosFor: (galleryId: string) => AdminPhoto[];
  onDescriptionChange: (value: string) => void;
  onChange: (id: string, patch: Partial<PriceDraft>) => void;
  onPendingChange: (id: string, patch: Partial<ArticleDraft>) => void;
  onAdd: (item: ArticleDraft & { id: string }) => void;
  onCancelPending: (id: string) => void;
  onRemoveRow: (row: AdminRow) => void;
  onUndoRemoval: (id: string) => void;
  onMoveItem: (key: string, direction: -1 | 1) => void;
  onMoveFamily: (family: string, direction: -1 | 1) => void;
  onAddPhoto: (galleryId: string, file: File) => void;
  onMovePhoto: (galleryId: string, index: number, direction: -1 | 1) => void;
  onRemovePhoto: (galleryId: string, src: string) => void;
  onAltPhoto: (galleryId: string, src: string, alt: string) => void;
}

function emptyAddForm() {
  return {
    familyMode: "existing" as "existing" | "new",
    article: "",
    newArticle: "",
    reference: "",
    mode: "amount" as "amount" | PriceLabel,
    amount: "",
    availability: "En stock",
    packagingMode: "unit" as OutillagePackagingMode,
    conditionnement: "",
    contenu: "",
    piecesParSachet: "",
    piecesParCarton: "",
    note: "",
  };
}

function galleryFor(categoryId: string, reference: string, photoKey?: string | null): AdminGallery {
  return {
    id: outillageGalleryId(categoryId, reference, photoKey),
    categoryId,
    label: "Photos",
    coverIndex: 0,
    images: [],
  };
}

export function pendingOutillageId(article: string, reference: string): string {
  return `pending:${article}\u0000${reference}`;
}

function pendingCardDomId(id: string): string {
  return `outillage-pending-${id.replace(/\u0000/g, "-")}`;
}

interface FormPhoto {
  id: string;
  file: File;
  preview: string;
}

export function OutillageAdmin({
  title,
  categoryId,
  simple = false,
  rows,
  visibleRowIds,
  searchQuery = "",
  parentTitle = null,
  subParentTitle = null,
  suggestedFamily,
  pending,
  pendingRemovals,
  drafts,
  dirtyIds,
  description,
  descriptionError,
  families,
  order,
  photosFor,
  onDescriptionChange,
  onChange,
  onPendingChange,
  onAdd,
  onCancelPending,
  onRemoveRow,
  onUndoRemoval,
  onMoveItem,
  onMoveFamily,
  onAddPhoto,
  onMovePhoto,
  onRemovePhoto,
  onAltPhoto,
}: OutillageAdminProps) {
  const defaultFamily = (suggestedFamily?.trim() || families[0] || "").trim();
  const [form, setForm] = useState(() => ({
    ...emptyAddForm(),
    article: defaultFamily,
    familyMode: defaultFamily || families.length > 0 ? ("existing" as const) : ("new" as const),
  }));
  const [formPhotos, setFormPhotos] = useState<FormPhoto[]>([]);
  const formPhotosRef = useRef<FormPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  formPhotosRef.current = formPhotos;

  useEffect(() => {
    return () => {
      for (const photo of formPhotosRef.current) URL.revokeObjectURL(photo.preview);
    };
  }, []);

  function addFormPhotos(files: FileList | null) {
    if (!files?.length) return;
    const next: FormPhoto[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        setError("Choisissez une photo JPEG, PNG ou WebP.");
        continue;
      }
      next.push({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        preview: URL.createObjectURL(file),
      });
    }
    if (next.length > 0) {
      setFormPhotos((current) => [...current, ...next]);
      setError(null);
    }
  }

  function removeFormPhoto(id: string) {
    setFormPhotos((current) => {
      const photo = current.find((item) => item.id === id);
      if (photo) URL.revokeObjectURL(photo.preview);
      return current.filter((item) => item.id !== id);
    });
  }
  const familyChoices = useMemo(() => {
    const names = new Set(families);
    for (const item of pending) names.add(item.article);
    return [...names];
  }, [families, pending]);

  const visibleIds = useMemo(
    () => (visibleRowIds ? new Set(visibleRowIds) : null),
    [visibleRowIds],
  );
  const searchActive = adminSearchIsActive(searchQuery);
  const visiblePendingIds = useMemo(() => {
    if (!searchActive) return null;
    return new Set(
      pending
        .filter((item) =>
          adminPendingMatchesSearch(
            item,
            { title, parentTitle, subParentTitle },
            searchQuery,
          ),
        )
        .map((item) => item.id),
    );
  }, [parentTitle, pending, searchActive, searchQuery, subParentTitle, title]);

  const familyOf = (key: string) => {
    const pendingItem = pending.find((item) => item.id === key);
    if (pendingItem) return pendingItem.article;
    const row = rows.find((item) => item.id === key);
    if (!row) return "";
    return denominationValue(drafts[row.id] ?? initialDraft(row), row);
  };

  const familyGroups = useMemo(
    () =>
      groupOrderByFamily(
        syncItemOrder(order, [...pending.map((item) => item.id), ...rows.map((row) => row.id)]),
        familyOf,
      ),
    [drafts, order, pending, rows],
  );

  const previousDefaultFamily = useRef(defaultFamily);
  useEffect(() => {
    if (families.length === 0) {
      setForm((current) => (current.familyMode === "new" ? current : { ...current, familyMode: "new", article: "" }));
      return;
    }
    if (!defaultFamily || previousDefaultFamily.current === defaultFamily) return;
    previousDefaultFamily.current = defaultFamily;
    setForm((current) => {
      if (current.familyMode === "new") return current;
      if (current.article === defaultFamily) return current;
      return { ...current, familyMode: "existing", article: defaultFamily };
    });
  }, [defaultFamily, families.length]);

  function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const article = form.familyMode === "new" ? form.newArticle : form.article;
      const prepared = prepareOutillageArticleAddition(
        {
          article,
          reference: form.reference,
          mode: form.mode,
          amount: form.amount,
          availability: form.availability,
          packagingMode: simple ? "unit" : form.packagingMode,
          conditionnement: simple ? "" : form.conditionnement,
          contenu: simple ? "" : form.contenu,
          piecesParSachet: simple ? "" : form.piecesParSachet,
          piecesParCarton: simple ? "" : form.piecesParCarton,
          note: simple ? "" : form.note,
        },
        [
          ...rows.map((row) => ({
            article: row.article,
            reference: displayAdminIdentity(drafts[row.id]?.dimension ?? row.reference, row.taille),
          })),
          ...pending.map((item) => ({ article: item.article, reference: item.reference })),
        ],
        categoryId,
      );
      const pendingId = pendingOutillageId(prepared.article, prepared.reference);
      onAdd({ ...prepared, id: pendingId });
      const galleryId = outillageGalleryId(categoryId, prepared.reference);
      for (const photo of formPhotos) onAddPhoto(galleryId, photo.file);
      for (const photo of formPhotos) URL.revokeObjectURL(photo.preview);
      setFormPhotos([]);
      setForm({
        ...emptyAddForm(),
        article: prepared.article,
        familyMode: "existing",
      });
      setError(null);
      window.requestAnimationFrame(() => {
        document.getElementById(pendingCardDomId(pendingId))?.scrollIntoView({
          block: "start",
        });
      });
    } catch (caught) {
      setError(caught instanceof PricePatchError ? caught.message : "Cet article ne peut pas être ajouté.");
    }
  }

  return (
    <section>
      <h2 className="font-display text-xl font-semibold text-forest-dark">{title}</h2>
      <div className="mt-3">
        <label htmlFor={`description-${categoryId}`} className="mb-1.5 block text-sm font-medium text-forest-dark">
          Description
        </label>
        <textarea
          id={`description-${categoryId}`}
          rows={Math.min(8, Math.max(3, description.split("\n").length + 1))}
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          className={cn(fieldClass, "min-h-24", descriptionError && "border-terracotta")}
        />
        <p className="mt-1 text-xs text-bark-muted">Une ligne devient une information sur le site.</p>
        {descriptionError && <p className="mt-1 text-xs text-terracotta">{descriptionError}</p>}
      </div>

      <div className="mt-6 rounded-xl border border-sand-300 bg-sand-200/40 p-4">
        <h3 className="text-sm font-medium text-forest-dark">Ajouter un article</h3>
        <p className="mt-1 text-xs text-bark-muted">
          {simple
            ? "Indiquez la famille, la référence, le prix, la disponibilité et les photos. L'article apparaît ensuite dans la liste, encore modifiable avant publication."
            : "Indiquez la famille, le modèle, le prix, la disponibilité, le conditionnement et les photos. L'article apparaît ensuite dans la liste, encore modifiable avant publication."}
        </p>
        <form onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-forest-dark">
            Famille
            <select
              value={form.familyMode === "new" ? "__new__" : form.article}
              onChange={(event) => {
                const value = event.target.value;
                setForm((current) =>
                  value === "__new__"
                    ? { ...current, familyMode: "new" }
                    : { ...current, familyMode: "existing", article: value },
                );
              }}
              className={`${fieldClass} mt-1`}
            >
              {familyChoices.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value="__new__">Nouvelle famille</option>
            </select>
          </label>
          {form.familyMode === "new" && (
            <label className="text-xs font-medium text-forest-dark">
              Nouvelle famille
              <input
                value={form.newArticle}
                onChange={(event) => setForm((current) => ({ ...current, newArticle: event.target.value }))}
                autoComplete="off"
                placeholder={
                  categoryId.includes("electrique")
                    ? "Électrificateur"
                    : categoryId.includes("abris")
                      ? "Box"
                      : simple
                        ? "Quincailleries"
                        : "Clameuse"
                }
                className={`${fieldClass} mt-1`}
              />
            </label>
          )}
          <label className="text-xs font-medium text-forest-dark">
            {simple ? "Référence" : "Modèle / référence"}
            <input
              value={form.reference}
              onChange={(event) => setForm((current) => ({ ...current, reference: event.target.value }))}
              autoComplete="off"
              placeholder={
                categoryId.includes("electrique")
                  ? "Poste secteur"
                  : categoryId.includes("abris")
                    ? "Abri 3 x 3 m"
                    : simple
                      ? "Paire de gonds"
                      : "Stockade ST315I"
              }
              className={`${fieldClass} mt-1`}
            />
          </label>
          <label className="text-xs font-medium text-forest-dark">
            Prix HTVA
            <select
              value={form.mode}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  mode: event.target.value === "amount" ? "amount" : (event.target.value as PriceLabel),
                }))
              }
              className={`${fieldClass} mt-1`}
            >
              <option value="amount">Indiquer un prix</option>
              <option value="Sur demande">Sur demande</option>
              <option value="À convenir">À convenir</option>
            </select>
          </label>
          {form.mode === "amount" && (
            <label className="text-xs font-medium text-forest-dark">
              {amountFieldLabel(form.packagingMode)}
              <input
                value={form.amount}
                onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
                inputMode="decimal"
                autoComplete="off"
                placeholder="175,00"
                className={`${fieldClass} mt-1`}
              />
            </label>
          )}
          <label className="text-xs font-medium text-forest-dark">
            Disponibilité
            <select
              value={form.availability}
              onChange={(event) => setForm((current) => ({ ...current, availability: event.target.value }))}
              className={`${fieldClass} mt-1`}
            >
              <option value="">Non indiqué</option>
              {AVAILABILITY_VALUES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          {!simple && (
            <PackagingFields
              idPrefix="new-outillage"
              mode={form.packagingMode}
              conditionnement={form.conditionnement}
              contenu={form.contenu}
              piecesParSachet={form.piecesParSachet}
              piecesParCarton={form.piecesParCarton}
              onChange={(patch) =>
                setForm((current) =>
                  patch.packagingMode && patch.packagingMode !== current.packagingMode
                    ? { ...current, ...clearedPackagingFields(patch.packagingMode) }
                    : { ...current, ...patch },
                )
              }
            />
          )}
          {!simple && (
            <label className="text-xs font-medium text-forest-dark sm:col-span-2">
              Note
              <input
                value={form.note}
                onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))}
                autoComplete="off"
                placeholder="Information complémentaire"
                className={`${fieldClass} mt-1`}
              />
            </label>
          )}
          <div className="sm:col-span-2">
            <p className="text-xs font-medium text-forest-dark">Photos</p>
            <p className="mt-1 text-xs text-bark-muted">
              Ajoutez une ou plusieurs photos de cet article. Vous pourrez encore les modifier après l'ajout.
            </p>
            {formPhotos.length > 0 && (
              <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {formPhotos.map((photo) => (
                  <li key={photo.id} className="rounded-xl border border-sand-300 bg-white p-2">
                    <div className="relative h-28 overflow-hidden rounded-lg bg-sand-200">
                      <img src={photo.preview} alt={photo.file.name} className="h-full w-full object-cover" />
                    </div>
                    <button
                      type="button"
                      className="mt-2 min-h-9 w-full rounded border border-terracotta/40 text-sm text-terracotta"
                      onClick={() => removeFormPhoto(photo.id)}
                    >
                      Retirer
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-forest px-4 text-sm font-medium text-white">
              Ajouter une photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                onChange={(event) => {
                  addFormPhotos(event.target.files);
                  event.target.value = "";
                }}
              />
            </label>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="min-h-11 rounded-full border border-forest px-4 text-sm font-semibold text-forest hover:bg-forest/5"
            >
              Ajouter
            </button>
          </div>
        </form>
        {error && <p className="mt-2 text-xs text-terracotta">{error}</p>}
      </div>

      {pendingRemovals.length > 0 && (
        <ul className="mt-4 space-y-2">
          {pendingRemovals.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm">
              <span className="text-forest-dark">{item.label} sera retiré du catalogue.</span>
              <button type="button" onClick={() => onUndoRemoval(item.id)} className="text-sm font-medium text-forest hover:underline">
                Annuler
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 text-sm text-bark-muted">
        {searchActive
          ? "Videz la recherche pour changer l’ordre."
          : "Utilisez Monter et Descendre pour changer l’ordre d’affichage. Le premier de chaque liste apparaît en premier sur le site."}
      </p>
      <div className="mt-4 space-y-6">
        {familyGroups
          .filter((group) =>
            group.keys.some((key) => {
              if (visiblePendingIds) return visiblePendingIds.has(key) || Boolean(visibleIds?.has(key));
              return pending.some((item) => item.id === key) || !visibleIds || visibleIds.has(key);
            }),
          )
          .map((group) => {
            const fullIndex = familyGroups.findIndex((item) => item.family === group.family);
            return (
              <section key={group.family} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-display text-lg font-semibold text-forest-dark">{group.family}</h3>
                  <MoveButtons
                    label={group.family}
                    disableUp={searchActive || fullIndex <= 0}
                    disableDown={searchActive || fullIndex < 0 || fullIndex === familyGroups.length - 1}
                    onMove={(direction) => onMoveFamily(group.family, direction)}
                  />
                </div>
                {group.keys.map((key, index) => {
                  const pendingItem = pending.find((item) => item.id === key);
                  if (pendingItem) {
                    if (visiblePendingIds && !visiblePendingIds.has(pendingItem.id)) return null;
                    return (
                      <PendingCard
                        key={pendingItem.id}
                        item={pendingItem}
                        categoryId={categoryId}
                        simple={simple}
                        photos={photosFor(outillageGalleryId(categoryId, pendingItem.reference))}
                        disableUp={searchActive || index === 0}
                        disableDown={searchActive || index === group.keys.length - 1}
                        onMove={(direction) => onMoveItem(pendingItem.id, direction)}
                        onChange={onPendingChange}
                        onCancel={onCancelPending}
                        onAddPhoto={onAddPhoto}
                        onMovePhoto={onMovePhoto}
                        onRemovePhoto={onRemovePhoto}
                        onAltPhoto={onAltPhoto}
                      />
                    );
                  }
                  if (visibleIds && !visibleIds.has(key)) return null;
                  const row = rows.find((item) => item.id === key);
                  if (!row) return null;
                  return (
                    <ExistingCard
                      key={row.id}
                      row={row}
                      draft={drafts[row.id]}
                      dirty={dirtyIds.has(row.id)}
                      simple={simple}
                      photosFor={photosFor}
                      disableUp={searchActive || index === 0}
                      disableDown={searchActive || index === group.keys.length - 1}
                      onMove={(direction) => onMoveItem(row.id, direction)}
                      onChange={onChange}
                      onRemove={onRemoveRow}
                      onAddPhoto={onAddPhoto}
                      onMovePhoto={onMovePhoto}
                      onRemovePhoto={onRemovePhoto}
                      onAltPhoto={onAltPhoto}
                    />
                  );
                })}
              </section>
            );
          })}
      </div>
    </section>
  );
}

function PackagingFields({
  idPrefix,
  mode,
  conditionnement,
  contenu,
  piecesParSachet,
  piecesParCarton,
  onChange,
}: {
  idPrefix: string;
  mode: OutillagePackagingMode;
  conditionnement: string;
  contenu: string;
  piecesParSachet: string;
  piecesParCarton: string;
  onChange: (patch: {
    packagingMode?: OutillagePackagingMode;
    conditionnement?: string;
    contenu?: string;
    piecesParSachet?: string;
    piecesParCarton?: string;
  }) => void;
}) {
  return (
    <>
      <label className="text-xs font-medium text-forest-dark" htmlFor={`${idPrefix}-packaging`}>
        Conditionnement
        <select
          id={`${idPrefix}-packaging`}
          value={mode}
          onChange={(event) => onChange({ packagingMode: event.target.value as OutillagePackagingMode })}
          className={`${fieldClass} mt-1`}
        >
          {(Object.keys(PACKAGING_LABELS) as OutillagePackagingMode[]).map((value) => (
            <option key={value} value={value}>
              {PACKAGING_LABELS[value]}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-xs font-normal text-bark-muted">{PACKAGING_HELP}</span>
      </label>
      {mode === "unit" && (
        <label className="text-xs font-medium text-forest-dark" htmlFor={`${idPrefix}-conditionnement`}>
          Texte de conditionnement
          <input
            id={`${idPrefix}-conditionnement`}
            value={conditionnement}
            onChange={(event) => onChange({ conditionnement: event.target.value })}
            autoComplete="off"
            placeholder="1 seau de 2700 clames"
            className={`${fieldClass} mt-1`}
          />
        </label>
      )}
      {mode === "descriptive" && (
        <label className="text-xs font-medium text-forest-dark sm:col-span-2" htmlFor={`${idPrefix}-contenu`}>
          Contenu du lot
          <input
            id={`${idPrefix}-contenu`}
            value={contenu}
            onChange={(event) => onChange({ contenu: event.target.value })}
            autoComplete="off"
            placeholder="1800 clames + 3 cartouches de gaz"
            className={`${fieldClass} mt-1`}
          />
        </label>
      )}
      {mode === "pack" && (
        <>
          <label className="text-xs font-medium text-forest-dark" htmlFor={`${idPrefix}-sachet`}>
            Pièces par sachet
            <input
              id={`${idPrefix}-sachet`}
              value={piecesParSachet}
              onChange={(event) => onChange({ piecesParSachet: event.target.value })}
              inputMode="numeric"
              autoComplete="off"
              placeholder="20"
              className={`${fieldClass} mt-1`}
            />
          </label>
          <label className="text-xs font-medium text-forest-dark" htmlFor={`${idPrefix}-carton`}>
            Pièces par carton (optionnel)
            <input
              id={`${idPrefix}-carton`}
              value={piecesParCarton}
              onChange={(event) => onChange({ piecesParCarton: event.target.value })}
              inputMode="numeric"
              autoComplete="off"
              placeholder="200"
              className={`${fieldClass} mt-1`}
            />
          </label>
        </>
      )}
    </>
  );
}

function MoveButtons({
  label,
  disableUp,
  disableDown,
  onMove,
}: {
  label: string;
  disableUp: boolean;
  disableDown: boolean;
  onMove: (direction: -1 | 1) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
        disabled={disableUp}
        aria-label={`Monter ${label}`}
        onClick={() => onMove(-1)}
      >
        Monter
      </button>
      <button
        type="button"
        className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
        disabled={disableDown}
        aria-label={`Descendre ${label}`}
        onClick={() => onMove(1)}
      >
        Descendre
      </button>
    </div>
  );
}

function ExistingCard({
  row,
  draft,
  dirty,
  simple,
  photosFor,
  disableUp,
  disableDown,
  onMove,
  onChange,
  onRemove,
  onAddPhoto,
  onMovePhoto,
  onRemovePhoto,
  onAltPhoto,
}: {
  row: AdminRow;
  draft: PriceDraft | undefined;
  dirty: boolean;
  simple: boolean;
  photosFor: (galleryId: string) => AdminPhoto[];
  disableUp: boolean;
  disableDown: boolean;
  onMove: (direction: -1 | 1) => void;
  onChange: (id: string, patch: Partial<PriceDraft>) => void;
  onRemove: (row: AdminRow) => void;
  onAddPhoto: (galleryId: string, file: File) => void;
  onMovePhoto: (galleryId: string, index: number, direction: -1 | 1) => void;
  onRemovePhoto: (galleryId: string, src: string) => void;
  onAltPhoto: (galleryId: string, src: string, alt: string) => void;
}) {
  const current = draft ?? initialDraft(row);
  const packaging = readOutillagePackaging({
    quantite_pack: row.quantitePack ?? undefined,
    quantite_carton: row.quantiteCarton ?? undefined,
    conditionnement: row.conditionnement ?? undefined,
  });
  const mode = current.packagingMode ?? packaging.mode;
  const evaluation = evaluateDraft(row, current);
  const gallery = {
    ...galleryFor(row.categoryId, row.reference, row.photoKey),
    id: existingOutillageGalleryId(row.categoryId, row),
  };
  const onRequest = current.mode !== "amount";

  return (
    <article className={cn("rounded-xl border border-sand-300 bg-white p-4", dirty && "border-terracotta/50 bg-terracotta/5")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="font-display text-lg font-semibold text-forest-dark">{current.label || row.label}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <MoveButtons
            label={current.label || row.label}
            disableUp={disableUp}
            disableDown={disableDown}
            onMove={onMove}
          />
          <button type="button" onClick={() => onRemove(row)} className="text-sm font-medium text-terracotta hover:underline">
            Retirer du catalogue
          </button>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-forest-dark">
          Famille / dénomination
          <input
            value={denominationValue(current, row)}
            onChange={(event) => {
              const article = event.target.value;
              const reference = displayAdminIdentity(current.dimension ?? row.reference, row.taille);
              onChange(row.id, { label: reference.trim() ? `${article} — ${reference.trim()}` : article });
            }}
            className={cn(fieldClass, "mt-1", evaluation.labelError && "border-terracotta")}
          />
        </label>
        <label className="text-xs font-medium text-forest-dark">
          {simple ? "Référence" : "Modèle / référence"}
          <input
            value={
              adminShowsFallbackTaille(row.reference, row.taille) && !(current.dimension ?? "").trim()
                ? (row.taille ?? "")
                : (current.dimension ?? row.reference)
            }
            onChange={(event) => {
              const reference = event.target.value;
              const article = denominationValue(current, row);
              onChange(row.id, {
                dimension: reference,
                label: reference.trim() ? `${article} — ${reference.trim()}` : article,
              });
            }}
            className={fieldClass + " mt-1"}
          />
        </label>
        <label className="text-xs font-medium text-forest-dark">
          Prix HTVA
          <select
            value={onRequest ? current.mode : "amount"}
            onChange={(event) =>
              onChange(row.id, {
                mode: event.target.value === "amount" ? "amount" : (event.target.value as PriceLabel),
              })
            }
            className={`${fieldClass} mt-1`}
          >
            <option value="amount">Indiquer un prix</option>
            <option value="Sur demande">Sur demande</option>
            <option value="À convenir">À convenir</option>
          </select>
        </label>
        {!onRequest && (
          <label className="text-xs font-medium text-forest-dark">
            {amountFieldLabel(mode)}
            <input
              value={current.amount}
              onChange={(event) => onChange(row.id, { amount: event.target.value, mode: "amount" })}
              inputMode="decimal"
              className={cn(fieldClass, "mt-1", evaluation.unitError && "border-terracotta")}
            />
          </label>
        )}
        <label className="text-xs font-medium text-forest-dark">
          Disponibilité
          <select
            value={current.availability ?? ""}
            onChange={(event) => onChange(row.id, { availability: event.target.value })}
            className={`${fieldClass} mt-1`}
          >
            <option value="">Non indiqué</option>
            {AVAILABILITY_VALUES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        {!simple && (
          <PackagingFields
            idPrefix={row.id}
            mode={mode}
            conditionnement={current.conditionnement ?? packaging.conditionnement}
            contenu={current.contenu ?? packaging.contenu}
            piecesParSachet={current.quantity ?? packaging.piecesParSachet}
            piecesParCarton={current.carton ?? packaging.piecesParCarton}
            onChange={(patch) =>
              onChange(row.id, {
                ...(patch.packagingMode ? { packagingMode: patch.packagingMode } : {}),
                ...(patch.conditionnement != null ? { conditionnement: patch.conditionnement } : {}),
                ...(patch.contenu != null ? { contenu: patch.contenu } : {}),
                ...(patch.piecesParSachet != null ? { quantity: patch.piecesParSachet } : {}),
                ...(patch.piecesParCarton != null ? { carton: patch.piecesParCarton } : {}),
              })
            }
          />
        )}
        {!simple && (
          <label className="text-xs font-medium text-forest-dark sm:col-span-2">
            Note
            <input
              value={current.note ?? row.note ?? ""}
              onChange={(event) => onChange(row.id, { note: event.target.value })}
              className={`${fieldClass} mt-1`}
            />
          </label>
        )}
      </div>
      {evaluation.error && <p className="mt-2 text-xs text-terracotta">{evaluation.error}</p>}
      <div className="mt-4">
        <p className="mb-2 text-sm font-medium text-forest-dark">Photos</p>
        <PhotoGalleryEditor
          galleries={[gallery]}
          photos={{ [gallery.id]: photosFor(gallery.id) }}
          onAdd={onAddPhoto}
          onMove={onMovePhoto}
          onRemove={onRemovePhoto}
          onAlt={onAltPhoto}
        />
      </div>
    </article>
  );
}

function denominationValue(draft: PriceDraft, row: AdminRow): string {
  const reference = (draft.dimension ?? row.reference).trim();
  const suffix = reference ? ` — ${reference}` : "";
  if (suffix && draft.label.trim().endsWith(suffix)) return draft.label.trim().slice(0, -suffix.length);
  return row.article;
}

function PendingCard({
  item,
  categoryId,
  simple,
  photos,
  disableUp,
  disableDown,
  onMove,
  onChange,
  onCancel,
  onAddPhoto,
  onMovePhoto,
  onRemovePhoto,
  onAltPhoto,
}: {
  item: ArticleDraft & { id: string };
  categoryId: string;
  simple: boolean;
  photos: AdminPhoto[];
  disableUp: boolean;
  disableDown: boolean;
  onMove: (direction: -1 | 1) => void;
  onChange: (id: string, patch: Partial<ArticleDraft>) => void;
  onCancel: (id: string) => void;
  onAddPhoto: (galleryId: string, file: File) => void;
  onMovePhoto: (galleryId: string, index: number, direction: -1 | 1) => void;
  onRemovePhoto: (galleryId: string, src: string) => void;
  onAltPhoto: (galleryId: string, src: string, alt: string) => void;
}) {
  const gallery = galleryFor(categoryId, item.reference);
  const mode = item.packagingMode ?? "unit";
  const priceMode = typeof item.prixUnitaireHTVA === "string" ? item.prixUnitaireHTVA : "amount";
  return (
    <article id={pendingCardDomId(item.id)} className="rounded-xl border border-forest/30 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-forest">Nouvel article</p>
          <h3 className="font-display text-lg font-semibold text-forest-dark">
            {item.article} — {item.reference}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MoveButtons
            label={`${item.article} — ${item.reference}`}
            disableUp={disableUp}
            disableDown={disableDown}
            onMove={onMove}
          />
          <button type="button" onClick={() => onCancel(item.id)} className="text-sm font-medium text-terracotta hover:underline">
            Annuler
          </button>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-forest-dark">
          Famille / dénomination
          <input
            value={item.article}
            onChange={(event) => onChange(item.id, { article: event.target.value })}
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="text-xs font-medium text-forest-dark">
          {simple ? "Référence" : "Modèle / référence"}
          <input
            value={item.reference}
            onChange={(event) => onChange(item.id, { reference: event.target.value })}
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="text-xs font-medium text-forest-dark">
          Prix HTVA
          <select
            value={priceMode}
            onChange={(event) =>
              onChange(item.id, {
                prixUnitaireHTVA:
                  event.target.value === "amount"
                    ? typeof item.prixUnitaireHTVA === "number"
                      ? item.prixUnitaireHTVA
                      : 0
                    : (event.target.value as PriceLabel),
              })
            }
            className={`${fieldClass} mt-1`}
          >
            <option value="amount">Indiquer un prix</option>
            <option value="Sur demande">Sur demande</option>
            <option value="À convenir">À convenir</option>
          </select>
        </label>
        {priceMode === "amount" && (
          <label className="text-xs font-medium text-forest-dark">
            {amountFieldLabel(mode)}
            <input
              value={typeof item.prixUnitaireHTVA === "number" ? String(item.prixUnitaireHTVA).replace(".", ",") : ""}
              onChange={(event) => {
                const parsed = parseBelgianAmount(event.target.value);
                onChange(item.id, { prixUnitaireHTVA: parsed ?? 0 });
              }}
              inputMode="decimal"
              className={`${fieldClass} mt-1`}
            />
          </label>
        )}
        <label className="text-xs font-medium text-forest-dark">
          Disponibilité
          <select
            value={item.disponibilite ?? ""}
            onChange={(event) =>
              onChange(item.id, { disponibilite: event.target.value ? event.target.value : null })
            }
            className={`${fieldClass} mt-1`}
          >
            <option value="">Non indiqué</option>
            {AVAILABILITY_VALUES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        {!simple && (
          <PackagingFields
            idPrefix={item.id}
            mode={mode}
            conditionnement={item.conditionnement ?? ""}
            contenu={item.contenu ?? ""}
            piecesParSachet={item.quantitePack != null ? String(item.quantitePack) : ""}
            piecesParCarton={item.quantiteCarton != null ? String(item.quantiteCarton) : ""}
            onChange={(patch) => {
              if (patch.packagingMode && patch.packagingMode !== mode) {
                onChange(item.id, {
                  packagingMode: patch.packagingMode,
                  conditionnement: "",
                  contenu: "",
                  quantitePack: undefined,
                  quantiteCarton: undefined,
                });
                return;
              }
              onChange(item.id, {
                ...(patch.packagingMode ? { packagingMode: patch.packagingMode } : {}),
                ...(patch.conditionnement != null ? { conditionnement: patch.conditionnement } : {}),
                ...(patch.contenu != null ? { contenu: patch.contenu } : {}),
                ...(patch.piecesParSachet != null
                  ? { quantitePack: patch.piecesParSachet.trim() ? Number(patch.piecesParSachet) : undefined }
                  : {}),
                ...(patch.piecesParCarton != null
                  ? { quantiteCarton: patch.piecesParCarton.trim() ? Number(patch.piecesParCarton) : undefined }
                  : {}),
              });
            }}
          />
        )}
        {!simple && (
          <label className="text-xs font-medium text-forest-dark sm:col-span-2">
            Note
            <input
              value={item.note ?? ""}
              onChange={(event) => onChange(item.id, { note: event.target.value })}
              className={`${fieldClass} mt-1`}
            />
          </label>
        )}
      </div>
      <div className="mt-4">
        <p className="mb-2 text-sm font-medium text-forest-dark">Photos</p>
        <PhotoGalleryEditor
          galleries={[gallery]}
          photos={{ [gallery.id]: photos }}
          onAdd={onAddPhoto}
          onMove={onMovePhoto}
          onRemove={onRemovePhoto}
          onAlt={onAltPhoto}
        />
      </div>
    </article>
  );
}
