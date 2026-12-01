"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { DimensionEditor } from "@/components/admin/DimensionEditor";
import { EquestreAdmin } from "@/components/admin/EquestreAdmin";
import { ImageOrderEditor } from "@/components/admin/ImageOrderEditor";
import { logout, publishPrices } from "@/lib/admin/actions";
import {
  createDimensionId,
  dimensionDraftError,
  dimensionReference,
  listDimensionEdits,
  normalizeDiametre,
  normalizeLongueur,
  normalizePieces,
  pairKey,
  readDimensionDrafts,
  rewriteDimensionRow,
  toDimensionChanges,
  type ArticleDimensionDraft,
  type DiameterDraft,
} from "@/lib/admin/dimensions";
import type { AdminEditorData, AdminRow } from "@/lib/admin/rows";
import {
  evaluateDescription,
  evaluateDraft,
  formatBelgianAmount,
  isPriceLabel,
  parseBelgianAmount,
  PricePatchError,
  type PriceDraft,
  type PriceLabel,
} from "@/lib/admin/prices";
import { sameImageOrder } from "@/lib/image-order";
import { equestreModelError } from "@/lib/equestre-draft";
import { getProductPricing } from "@/lib/pricing";
import { formatEUR, formatPrice } from "@/lib/format";
import type { Product } from "@/lib/types";
import { buttonClasses, PrimaryButton, SecondaryButton } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full min-w-28 rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30 disabled:bg-sand-200 disabled:text-bark-muted";

function initialDraft(row: AdminRow): PriceDraft {
  const truck =
    row.prixCamionCompletHTVA != null ? formatBelgianAmount(row.prixCamionCompletHTVA) : "";
  if (typeof row.prixUnitaireHTVA === "string" && isPriceLabel(row.prixUnitaireHTVA)) {
    return { label: row.label, mode: row.prixUnitaireHTVA, amount: "", truck };
  }
  return {
    label: row.label,
    mode: "amount",
    amount: typeof row.prixUnitaireHTVA === "number" ? formatBelgianAmount(row.prixUnitaireHTVA) : "",
    truck,
  };
}

function orderArticle(article: ArticleDimensionDraft): ArticleDimensionDraft {
  const value = (text: string) => {
    const match = text.match(/(\d+)/);
    return match ? Number(match[1]) : 0;
  };
  return {
    ...article,
    lengths: [...article.lengths]
      .sort((a, b) => value(a.committed) - value(b.committed))
      .map((length) => ({
        ...length,
        diameters: [...length.diameters].sort((a, b) => value(a.committed) - value(b.committed)),
      })),
  };
}

function previewCustomer(row: AdminRow, draft: PriceDraft): string {
  const unit = draft.mode === "amount" ? parseBelgianAmount(draft.amount) : draft.mode;
  if (unit == null) return "—";
  const product: Product = {
    id: row.id,
    label: row.label,
    article: row.label,
    reference: row.reference,
    prixUnitaireHTVA: unit,
    disponibilite: null,
    details: {
      nombre_par_palette: row.piecesPerPalette ?? undefined,
      quantite_pack: row.quantitePack ?? undefined,
      quantite_carton: row.quantiteCarton ?? undefined,
    },
  };
  const pricing = getProductPricing(product);
  if (pricing.unitPrice == null) return formatPrice(unit);
  return `${formatEUR(pricing.unitPrice)} / ${pricing.unitLabel}`;
}

export function PriceEditor({ data }: { data: AdminEditorData }) {
  const router = useRouter();
  const [baseline, setBaseline] = useState(data.rows);
  const [dimensions, setDimensions] = useState(() => readDimensionDrafts(data.rows));
  const [savedDimensions, setSavedDimensions] = useState(() => readDimensionDrafts(data.rows));
  const [baseSha, setBaseSha] = useState(data.baseSha);
  const [imageOrderSha, setImageOrderSha] = useState(data.imageOrderSha);
  const [equestre, setEquestre] = useState(data.equestre);
  const [savedEquestre, setSavedEquestre] = useState(data.equestre);
  const [equestreSha, setEquestreSha] = useState(data.equestreSha);
  const [imageOrders, setImageOrders] = useState(() =>
    Object.fromEntries(data.galleries.map((gallery) => [gallery.id, gallery.images.map((image) => image.src)])),
  );
  const [savedImageOrders, setSavedImageOrders] = useState(() =>
    Object.fromEntries(data.galleries.map((gallery) => [gallery.id, gallery.images.map((image) => image.src)])),
  );
  const [drafts, setDrafts] = useState<Record<string, PriceDraft>>(() =>
    Object.fromEntries(data.rows.map((row) => [row.id, initialDraft(row)])),
  );
  const [descriptions, setDescriptions] = useState(data.descriptions);
  const [descriptionDrafts, setDescriptionDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(data.descriptions.map((item) => [item.categoryId, item.notes.join("\n")])),
  );
  const [search, setSearch] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState(false);

  const evaluations = useMemo(
    () =>
      new Map(baseline.map((row) => [row.id, evaluateDraft(row, drafts[row.id] ?? initialDraft(row))])),
    [baseline, drafts],
  );

  const changes = baseline.flatMap((row) => {
    const change = evaluations.get(row.id)?.change;
    return change ? [{ row, change }] : [];
  });
  const hasInvalid = baseline.some((row) => {
    const evaluation = evaluations.get(row.id);
    return Boolean(evaluation?.dirty && evaluation.error);
  });
  const descriptionEvaluations = useMemo(
    () =>
      new Map(
        descriptions.map((item) => [
          item.categoryId,
          evaluateDescription(
            item.notes,
            descriptionDrafts[item.categoryId] ?? item.notes.join("\n"),
          ),
        ]),
      ),
    [descriptions, descriptionDrafts],
  );
  const descriptionChanges = descriptions.flatMap((item) => {
    const notes = descriptionEvaluations.get(item.categoryId)?.notes;
    return notes ? [{ ...item, notes }] : [];
  });
  const descriptionInvalid = descriptions.some((item) => {
    const evaluation = descriptionEvaluations.get(item.categoryId);
    return Boolean(evaluation?.dirty && evaluation.error);
  });
  const dimensionEdits = useMemo(
    () => listDimensionEdits(savedDimensions, dimensions),
    [savedDimensions, dimensions],
  );
  const dimensionError = dimensionDraftError(dimensions);
  const imageEdits = useMemo(
    () =>
      data.galleries.flatMap((gallery) => {
        const next = imageOrders[gallery.id];
        const saved = savedImageOrders[gallery.id];
        if (!next || !saved || sameImageOrder(next, saved)) return [];
        return [{ id: gallery.id, categoryId: gallery.categoryId, label: gallery.label }];
      }),
    [data.galleries, imageOrders, savedImageOrders],
  );
  const equestreDirty = JSON.stringify(equestre) !== JSON.stringify(savedEquestre);
  const equestreError = equestreModelError(equestre);
  const modificationCount =
    changes.length +
    descriptionChanges.length +
    dimensionEdits.length +
    imageEdits.length +
    (equestreDirty ? 1 : 0);
  const blocked = hasInvalid || descriptionInvalid || Boolean(dimensionError) || Boolean(equestreError);

  useEffect(() => {
    if (modificationCount === 0) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [modificationCount]);

  const groups = useMemo(() => {
    const query = search.trim().toLowerCase();
    const grouped = new Map<string, { categoryId: string; title: string; rows: AdminRow[] }>();
    for (const row of baseline) {
      if (query) {
        const haystack = `${drafts[row.id]?.label ?? row.label} ${row.reference} ${row.categoryTitle}`.toLowerCase();
        if (!haystack.includes(query)) continue;
      }
      const current = grouped.get(row.categoryId) ?? {
        categoryId: row.categoryId,
        title: row.categoryTitle,
        rows: [],
      };
      current.rows.push(row);
      grouped.set(row.categoryId, current);
    }
    return [...grouped.values()];
  }, [baseline, drafts, search]);

  function updateDraft(id: string, patch: Partial<PriceDraft>) {
    setPublished(false);
    setError(null);
    setDrafts((current) => ({
      ...current,
      [id]: { ...(current[id] ?? initialDraft(baseline.find((row) => row.id === id)!)), ...patch },
    }));
  }

  function moveImage(galleryId: string, index: number, direction: -1 | 1) {
    setPublished(false);
    setError(null);
    setImageOrders((current) => {
      const list = [...(current[galleryId] ?? [])];
      const target = index + direction;
      if (target < 0 || target >= list.length) return current;
      const [moved] = list.splice(index, 1);
      list.splice(target, 0, moved);
      return { ...current, [galleryId]: list };
    });
  }

  function findArticle(categoryId: string, article: string) {
    return dimensions.find((item) => item.categoryId === categoryId && item.article === article);
  }

  function replaceArticle(nextArticle: ArticleDimensionDraft) {
    setDimensions((current) =>
      current.map((item) =>
        item.categoryId === nextArticle.categoryId && item.article === nextArticle.article
          ? orderArticle(nextArticle)
          : item,
      ),
    );
  }

  function applyRewrites(rewrites: { productId: string; longueur: string; diametre: string }[]) {
    if (rewrites.length === 0) return;
    let rows = baseline;
    let nextDrafts = drafts;
    for (const rewrite of rewrites) {
      const synced = rewriteDimensionRow(
        rows,
        nextDrafts,
        rewrite.productId,
        rewrite.longueur,
        rewrite.diametre,
      );
      rows = synced.rows;
      nextDrafts = synced.drafts;
    }
    setBaseline(rows);
    setDrafts(nextDrafts);
  }

  function onLengthInput(categoryId: string, article: string, lengthKey: string, value: string) {
    const group = findArticle(categoryId, article);
    if (!group) return;
    setPublished(false);
    setError(null);
    const rewrites: { productId: string; longueur: string; diametre: string }[] = [];
    replaceArticle({
      ...group,
      lengths: group.lengths.map((length) => {
        if (length.key !== lengthKey) return length;
        try {
          const longueur = normalizeLongueur(value);
          const clash = length.diameters.some((own) =>
            group.lengths.some(
              (other) =>
                other.key !== length.key &&
                other.committed === longueur &&
                other.diameters.some((diameter) => diameter.committed === own.committed),
            ),
          );
          if (clash) return { ...length, input: value, error: "Cette longueur a déjà ce diamètre." };
          if (longueur !== length.committed) {
            for (const diameter of length.diameters) {
              rewrites.push({ productId: diameter.productId, longueur, diametre: diameter.committed });
            }
          }
          return { ...length, input: value, committed: longueur, error: null };
        } catch (caught) {
          return {
            ...length,
            input: value,
            error: caught instanceof PricePatchError ? caught.message : "Longueur invalide.",
          };
        }
      }),
    });
    applyRewrites(rewrites);
  }

  function onDiameterInput(
    categoryId: string,
    article: string,
    lengthKey: string,
    diameterKey: string,
    value: string,
  ) {
    const group = findArticle(categoryId, article);
    if (!group) return;
    setPublished(false);
    setError(null);
    const rewrites: { productId: string; longueur: string; diametre: string }[] = [];
    replaceArticle({
      ...group,
      lengths: group.lengths.map((length) => {
        if (length.key !== lengthKey) return length;
        return {
          ...length,
          diameters: length.diameters.map((diameter) => {
            if (diameter.key !== diameterKey) return diameter;
            try {
              const diametre = normalizeDiametre(value);
              const clash = group.lengths.some((other) =>
                other.diameters.some(
                  (item) =>
                    item.key !== diameter.key &&
                    pairKey(other.committed, item.committed) === pairKey(length.committed, diametre),
                ),
              );
              if (clash) return { ...diameter, input: value, error: "Ce diamètre existe déjà pour cette longueur." };
              if (diametre !== diameter.committed) {
                rewrites.push({ productId: diameter.productId, longueur: length.committed, diametre });
              }
              return { ...diameter, input: value, committed: diametre, error: null };
            } catch (caught) {
              return {
                ...diameter,
                input: value,
                error: caught instanceof PricePatchError ? caught.message : "Diamètre invalide.",
              };
            }
          }),
        };
      }),
    });
    applyRewrites(rewrites);
  }

  function onPiecesInput(
    categoryId: string,
    article: string,
    lengthKey: string,
    diameterKey: string,
    value: string,
  ) {
    const group = findArticle(categoryId, article);
    if (!group) return;
    setPublished(false);
    setError(null);
    let pieces: string | null = null;
    let message: string | null = null;
    try {
      pieces = String(normalizePieces(value));
    } catch (caught) {
      message = caught instanceof PricePatchError ? caught.message : "Nombre de pièces invalide.";
    }
    let productId = "";
    replaceArticle({
      ...group,
      lengths: group.lengths.map((length) => {
        if (length.key !== lengthKey) return length;
        return {
          ...length,
          diameters: length.diameters.map((diameter) => {
            if (diameter.key !== diameterKey) return diameter;
            productId = diameter.productId;
            return { ...diameter, pieces: value, error: message };
          }),
        };
      }),
    });
    if (pieces != null && productId) {
      setBaseline((current) =>
        current.map((row) => (row.id === productId ? { ...row, piecesPerPalette: pieces } : row)),
      );
    }
  }

  function insertDimension(
    categoryId: string,
    article: string,
    longueur: string,
    diametre: string,
    template: AdminRow,
    templateProductId: string,
    lengthKey?: string,
  ) {
    const id = createDimensionId(categoryId, longueur, diametre, new Set(baseline.map((row) => row.id)));
    const reference = dimensionReference(longueur, diametre);
    const row: AdminRow = {
      ...template,
      id,
      reference,
      label: `${template.article} — ${reference}`,
    };
    const rows = [...baseline, row];
    setBaseline(rows);
    setDrafts((current) => ({ ...current, [id]: initialDraft(row) }));
    const diameter: DiameterDraft = {
      key: id,
      productId: id,
      input: diametre,
      committed: diametre,
      isNew: true,
      templateProductId,
      pieces: template.piecesPerPalette ?? "",
      error: null,
    };
    const group = findArticle(categoryId, article);
    if (!group) return;
    if (lengthKey) {
      replaceArticle({
        ...group,
        lengths: group.lengths.map((length) =>
          length.key === lengthKey
            ? { ...length, error: null, diameters: [...length.diameters, diameter] }
            : length,
        ),
      });
      return;
    }
    replaceArticle({
      ...group,
      lengths: [
        ...group.lengths,
        {
          key: `l-${id}`,
          input: longueur,
          committed: longueur,
          error: null,
          diameters: [diameter],
        },
      ],
    });
  }

  function onAddDiameter(categoryId: string, article: string, lengthKey: string, diametre: string) {
    const group = findArticle(categoryId, article);
    const length = group?.lengths.find((item) => item.key === lengthKey);
    const templateDiameter = length?.diameters[0];
    const template = baseline.find((row) => row.id === templateDiameter?.productId);
    if (!group || !length || !templateDiameter || !template) return;
    const clash = group.lengths.some((item) =>
      item.diameters.some((diameter) => pairKey(item.committed, diameter.committed) === pairKey(length.committed, diametre)),
    );
    setPublished(false);
    if (clash) {
      setError(null);
      replaceArticle({
        ...group,
        lengths: group.lengths.map((item) =>
          item.key === lengthKey ? { ...item, error: "Ce diamètre existe déjà pour cette longueur." } : item,
        ),
      });
      return;
    }
    setError(null);
    insertDimension(
      categoryId,
      article,
      length.committed,
      diametre,
      template,
      templateDiameter.templateProductId ?? templateDiameter.productId,
      lengthKey,
    );
  }

  function onAddLength(categoryId: string, article: string, longueur: string, diametre: string) {
    const group = findArticle(categoryId, article);
    const templateDiameter = group?.lengths[0]?.diameters[0];
    const template = baseline.find((row) => row.id === templateDiameter?.productId);
    if (!group || !templateDiameter || !template) return;
    setPublished(false);
    const clash = group.lengths.some((length) =>
      length.diameters.some((diameter) => pairKey(length.committed, diameter.committed) === pairKey(longueur, diametre)),
    );
    if (clash) {
      setError("Cette longueur a déjà ce diamètre.");
      return;
    }
    setError(null);
    insertDimension(
      categoryId,
      article,
      longueur,
      diametre,
      template,
      templateDiameter.templateProductId ?? templateDiameter.productId,
    );
  }

  function dropProducts(ids: string[]) {
    const removed = new Set(ids);
    setBaseline((current) => current.filter((row) => !removed.has(row.id)));
    setDrafts((current) => {
      const next = { ...current };
      for (const id of ids) delete next[id];
      return next;
    });
  }

  function onRemoveDiameter(categoryId: string, article: string, lengthKey: string, diameterKey: string) {
    const group = findArticle(categoryId, article);
    if (!group) return;
    const total = group.lengths.reduce((count, length) => count + length.diameters.length, 0);
    setPublished(false);
    if (total <= 1) {
      setError("Gardez au moins une longueur.");
      return;
    }
    setError(null);
    const length = group.lengths.find((item) => item.key === lengthKey);
    const diameter = length?.diameters.find((item) => item.key === diameterKey);
    if (!length || !diameter) return;
    dropProducts([diameter.productId]);
    replaceArticle({
      ...group,
      lengths:
        length.diameters.length === 1
          ? group.lengths.filter((item) => item.key !== lengthKey)
          : group.lengths.map((item) =>
              item.key === lengthKey
                ? { ...item, diameters: item.diameters.filter((entry) => entry.key !== diameterKey) }
                : item,
            ),
    });
  }

  function onRemoveLength(categoryId: string, article: string, lengthKey: string) {
    const group = findArticle(categoryId, article);
    if (!group) return;
    setPublished(false);
    if (group.lengths.length <= 1) {
      setError("Gardez au moins une longueur.");
      return;
    }
    setError(null);
    const length = group.lengths.find((item) => item.key === lengthKey);
    if (!length) return;
    dropProducts(length.diameters.map((diameter) => diameter.productId));
    replaceArticle({
      ...group,
      lengths: group.lengths.filter((item) => item.key !== lengthKey),
    });
  }

  async function onLogout() {
    if (modificationCount > 0 && !window.confirm("Des modifications ne sont pas publiées. Quitter quand même ?")) {
      return;
    }
    await logout();
    router.refresh();
  }

  async function onPublish() {
    setPending(true);
    setError(null);
    const result = await publishPrices({
      baseSha,
      changes: changes.map((entry) => entry.change),
      descriptions: descriptionChanges.map(({ categoryId, notes }) => ({ categoryId, notes })),
      dimensions: toDimensionChanges(savedDimensions, dimensions),
      imageOrders: imageEdits.map((edit) => ({ id: edit.id, srcs: imageOrders[edit.id] })),
      imageOrderSha,
      ...(equestreDirty ? { equestre, equestreSha } : {}),
    });
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    if (result.sha) setBaseSha(result.sha);
    else router.refresh();
    if (result.imageOrderSha != null) setImageOrderSha(result.imageOrderSha);
    if (equestreDirty && result.equestreSha != null) setEquestreSha(result.equestreSha);
    if (equestreDirty) setSavedEquestre(equestre);
    setSavedImageOrders(imageOrders);
    setBaseline((current) =>
      current.map((row) => {
        const change = changes.find((entry) => entry.row.id === row.id)?.change;
        if (!change) return row;
        return {
          ...row,
          label: change.label,
          prixUnitaireHTVA: change.prixUnitaireHTVA,
          prixCamionCompletHTVA: change.prixCamionCompletHTVA ?? row.prixCamionCompletHTVA,
        };
      }),
    );
    setDescriptions((current) =>
      current.map((item) => {
        const next = descriptionChanges.find((entry) => entry.categoryId === item.categoryId);
        return next ? { ...item, notes: next.notes } : item;
      }),
    );
    const publishedDimensions = dimensions.map((article) => ({
      ...article,
      lengths: article.lengths.map((length) => ({
        ...length,
        error: null,
        diameters: length.diameters.map((diameter) => ({
          ...diameter,
          isNew: false,
          templateProductId: null,
          error: null,
        })),
      })),
    }));
    setDimensions(publishedDimensions);
    setSavedDimensions(publishedDimensions);
    setConfirming(false);
    setPublished(true);
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 pb-28 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-forest-dark">Prix et intitulés</h1>
          <p className="mt-2 text-bark-muted">
            {baseline.length} articles. L’intitulé est le nom affiché au client. Pour les piquets,
            les longueurs et leurs diamètres se règlent au-dessus du tableau. L’ordre des photos
            se change au même endroit. Les clôtures équestres, en bas de page, règlent les essences,
            les traitements, les poteaux, les lisses, les rangs, les longueurs et leurs photos. La description,
            une ligne par information, apparaît sous « Informations sur cette gamme ». Les prix
            sont HTVA. La publication met le site à jour en une à deux minutes.
          </p>
        </div>
        <SecondaryButton type="button" onClick={onLogout}>
          Déconnexion
        </SecondaryButton>
      </div>

      {data.notice && (
        <p className="mt-4 rounded-lg bg-sand-200 px-4 py-3 text-sm text-forest-dark">{data.notice}</p>
      )}
      {published && (
        <p role="status" className="mt-4 rounded-lg bg-forest/10 px-4 py-3 text-sm text-forest-dark">
          Enregistré. Le site se met à jour tout seul, compte environ deux minutes.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-terracotta/10 px-4 py-3 text-sm text-terracotta">
          {error}
        </p>
      )}

      <div className="mt-6">
        <label htmlFor="admin-search" className="mb-1.5 block text-sm font-medium text-forest-dark">
          Rechercher un article
        </label>
        <input
          id="admin-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Nom ou référence"
          className={fieldClass}
        />
      </div>

      <div className="mt-8 space-y-10">
        {groups.length === 0 && <p className="text-bark-muted">Aucun article ne correspond.</p>}
        {groups.map((group) => (
          <CategoryTable
            key={group.categoryId}
            title={group.title}
            categoryId={group.categoryId}
            rows={group.rows}
            description={descriptionDrafts[group.categoryId] ?? ""}
            descriptionError={descriptionEvaluations.get(group.categoryId)?.error ?? null}
            onDescriptionChange={(value) => {
              setPublished(false);
              setError(null);
              setDescriptionDrafts((current) => ({ ...current, [group.categoryId]: value }));
            }}
            drafts={drafts}
            dirtyIds={new Set(changes.map((entry) => entry.row.id))}
            errors={evaluations}
            onChange={updateDraft}
            dimensionEditor={
              <DimensionEditor
                articles={dimensions.filter((item) => item.categoryId === group.categoryId)}
                onLengthInput={onLengthInput}
                onDiameterInput={onDiameterInput}
                onPiecesInput={onPiecesInput}
                onAddDiameter={onAddDiameter}
                onRemoveDiameter={onRemoveDiameter}
                onAddLength={onAddLength}
                onRemoveLength={onRemoveLength}
              />
            }
            imageEditor={
              <ImageOrderEditor
                galleries={data.galleries.filter(
                  (gallery) =>
                    gallery.categoryId === group.categoryId &&
                    !equestre.essences.some((essence) =>
                      essence.posts.some((post) => post.categoryId === gallery.categoryId) ||
                      essence.rails.some((rail) => rail.categoryId === gallery.categoryId),
                    ),
                )}
                orders={imageOrders}
                onMove={moveImage}
              />
            }
          />
        ))}
      </div>

      <EquestreAdmin
        model={equestre}
        galleries={data.galleries}
        imageOrders={imageOrders}
        onChange={(next) => {
          setPublished(false);
          setError(null);
          setEquestre(next);
        }}
        onMoveImage={moveImage}
      />

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-sand-300 bg-sand/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-forest-dark">
            {blocked
              ? equestreError ?? "Corrigez les champs en rouge avant de publier."
              : modificationCount === 0
                ? "Aucune modification"
                : `${modificationCount} modification${modificationCount > 1 ? "s" : ""}`}
          </p>
          <PrimaryButton
            type="button"
            disabled={modificationCount === 0 || blocked || pending}
            onClick={() => setConfirming(true)}
          >
            {modificationCount > 0 ? `Publier ${modificationCount}` : "Publier"}
          </PrimaryButton>
        </div>
      </div>

      <Dialog.Root open={confirming} onOpenChange={setConfirming}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-bark/40" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[80vh] w-[min(100%,36rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-sand p-6 shadow-xl">
            <Dialog.Title className="font-display text-xl font-semibold text-forest-dark">
              Publier ces modifications ?
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-bark-muted">
              {data.canPublish
                ? "Le site public prendra ces longueurs, intitulés, descriptions, prix et clôtures équestres après le prochain déploiement."
                : "La publication n’est pas encore configurée. Ces modifications ne seront pas enregistrées."}
            </Dialog.Description>
            <ul className="mt-4 space-y-3">
              {equestreDirty && (
                <li className="rounded-lg bg-white px-3 py-2 text-sm">
                  <p className="font-medium text-forest-dark">Clôtures équestres</p>
                  <p className="text-bark-muted">Essences, traitements, poteaux, lisses ou rangs modifiés</p>
                </li>
              )}
              {imageEdits.map((edit) => (
                <li key={edit.id} className="rounded-lg bg-white px-3 py-2 text-sm">
                  <p className="font-medium text-forest-dark">
                    Photos{edit.label !== "Photos" ? ` — ${edit.label}` : ""}
                  </p>
                  <p className="text-bark-muted">Ordre des photos modifié</p>
                </li>
              ))}
              {dimensionEdits.map((edit) => (
                <li key={`${edit.categoryId}-${edit.summary}`} className="rounded-lg bg-white px-3 py-2 text-sm">
                  <p className="font-medium text-forest-dark">{edit.article}</p>
                  <p className="text-bark-muted">{edit.summary}</p>
                </li>
              ))}
              {descriptionChanges.map((item) => (
                <li key={item.categoryId} className="rounded-lg bg-white px-3 py-2 text-sm">
                  <p className="font-medium text-forest-dark">Description — {item.categoryTitle}</p>
                  <ul className="mt-1 list-disc pl-5 text-bark-muted">
                    {item.notes.length === 0 ? (
                      <li>Description retirée</li>
                    ) : (
                      item.notes.map((note, index) => <li key={`${item.categoryId}-${index}`}>{note}</li>)
                    )}
                  </ul>
                </li>
              ))}
              {changes.map(({ row, change }) => (
                <li key={row.id} className="rounded-lg bg-white px-3 py-2 text-sm">
                  <p className="font-medium text-forest-dark">{row.label}</p>
                  <p className="text-bark-muted">
                    {change.label !== row.label && (
                      <>
                        {row.label} → {change.label}
                        <br />
                      </>
                    )}
                    {change.prixUnitaireHTVA !== row.prixUnitaireHTVA && (
                      <>
                        {formatPrice(row.prixUnitaireHTVA)} → {formatPrice(change.prixUnitaireHTVA)}
                      </>
                    )}
                    {row.truckEnabled && change.prixCamionCompletHTVA != null && (
                      <>
                        {" "}
                        · camion {formatPrice(row.prixCamionCompletHTVA)} →{" "}
                        {formatPrice(change.prixCamionCompletHTVA)}
                      </>
                    )}
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <Dialog.Close type="button" className={buttonClasses("secondary")}>
                Annuler
              </Dialog.Close>
              <PrimaryButton type="button" disabled={pending || !data.canPublish} onClick={onPublish}>
                {pending ? "Publication…" : "Confirmer"}
              </PrimaryButton>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

function CategoryTable({
  title,
  categoryId,
  rows,
  description,
  descriptionError,
  onDescriptionChange,
  drafts,
  dirtyIds,
  errors,
  onChange,
  dimensionEditor,
  imageEditor,
}: {
  title: string;
  categoryId: string;
  rows: AdminRow[];
  description: string;
  descriptionError: string | null;
  onDescriptionChange: (value: string) => void;
  drafts: Record<string, PriceDraft>;
  dirtyIds: Set<string>;
  errors: Map<string, { labelError: string | null; unitError: string | null; truckError: string | null }>;
  onChange: (id: string, patch: Partial<PriceDraft>) => void;
  dimensionEditor?: ReactNode;
  imageEditor?: ReactNode;
}) {
  const showTruck = rows.some((row) => row.truckEnabled);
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
        <p className="mt-1 text-xs text-bark-muted">
          Une ligne devient une information sur le site.
        </p>
        {descriptionError && <p className="mt-1 text-xs text-terracotta">{descriptionError}</p>}
      </div>
      {imageEditor}
      {dimensionEditor}
      <div className="mt-3 overflow-x-auto rounded-xl border border-sand-300 bg-white">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <caption className="sr-only">Intitulés et prix de {title}</caption>
          <thead className="bg-sand-200/70 text-forest-dark">
            <tr>
              <th className="px-3 py-2 font-medium">Intitulé</th>
              <th className="px-3 py-2 font-medium">Prix unitaire HTVA</th>
              <th className="px-3 py-2 font-medium">Sur demande</th>
              {showTruck && <th className="px-3 py-2 font-medium">Prix camion HTVA</th>}
              <th className="px-3 py-2 font-medium">Prix client</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const draft = drafts[row.id] ?? initialDraft(row);
              const fieldErrors = errors.get(row.id);
              const onRequest = draft.mode !== "amount";
              return (
                <tr
                  key={row.id}
                  className={cn("border-t border-sand-300", dirtyIds.has(row.id) && "bg-terracotta/10")}
                >
                  <td className="min-w-56 px-3 py-3 align-top">
                    <label className="sr-only" htmlFor={`label-${row.id}`}>
                      Intitulé de {row.reference || row.label}
                    </label>
                    <input
                      id={`label-${row.id}`}
                      autoComplete="off"
                      value={draft.label}
                      onChange={(event) => onChange(row.id, { label: event.target.value })}
                      className={cn(fieldClass, "min-w-56", fieldErrors?.labelError && "border-terracotta")}
                    />
                    <p className="mt-1 text-bark-muted">{row.reference}</p>
                    {fieldErrors?.labelError && (
                      <p className="mt-1 text-xs text-terracotta">{fieldErrors.labelError}</p>
                    )}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <label className="sr-only" htmlFor={`price-${row.id}`}>
                      Prix unitaire de {row.label}
                    </label>
                    <input
                      id={`price-${row.id}`}
                      inputMode="decimal"
                      autoComplete="off"
                      disabled={onRequest}
                      value={draft.amount}
                      onChange={(event) => onChange(row.id, { amount: event.target.value, mode: "amount" })}
                      className={cn(fieldClass, fieldErrors?.unitError && "border-terracotta")}
                    />
                    {fieldErrors?.unitError && (
                      <p className="mt-1 text-xs text-terracotta">{fieldErrors.unitError}</p>
                    )}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <label className="flex min-h-11 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={onRequest}
                        onChange={(event) =>
                          onChange(
                            row.id,
                            event.target.checked
                              ? { mode: draft.mode === "À convenir" ? "À convenir" : "Sur demande" }
                              : { mode: "amount" },
                          )
                        }
                      />
                      <span>Sur demande</span>
                    </label>
                    {onRequest && (
                      <label className="mt-2 block text-xs text-bark-muted">
                        Libellé
                        <select
                          value={draft.mode}
                          onChange={(event) =>
                            onChange(row.id, { mode: event.target.value as PriceLabel })
                          }
                          className="mt-1 w-full rounded-lg border border-sand-300 bg-white px-2 py-1.5 text-sm text-bark"
                        >
                          <option value="Sur demande">Sur demande</option>
                          <option value="À convenir">À convenir</option>
                        </select>
                      </label>
                    )}
                  </td>
                  {showTruck && (
                    <td className="px-3 py-3 align-top">
                      {row.truckEnabled ? (
                        <>
                          <label className="sr-only" htmlFor={`truck-${row.id}`}>
                            Prix camion de {row.label}
                          </label>
                          <input
                            id={`truck-${row.id}`}
                            inputMode="decimal"
                            autoComplete="off"
                            value={draft.truck}
                            onChange={(event) => onChange(row.id, { truck: event.target.value })}
                            className={cn(fieldClass, fieldErrors?.truckError && "border-terracotta")}
                          />
                          {fieldErrors?.truckError && (
                            <p className="mt-1 text-xs text-terracotta">{fieldErrors.truckError}</p>
                          )}
                        </>
                      ) : (
                        <span className="text-bark-muted">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-3 py-3 align-top text-forest-dark">{previewCustomer(row, draft)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
