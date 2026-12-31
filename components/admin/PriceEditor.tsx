"use client";

import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { ArticleAdder, type ArticleDraft } from "@/components/admin/ArticleAdder";
import { OutillageAdmin, pendingOutillageId } from "@/components/admin/OutillageAdmin";
import { DimensionEditor } from "@/components/admin/DimensionEditor";
import { EquestreAdmin } from "@/components/admin/EquestreAdmin";
import { equestreOptionGalleryIds } from "@/lib/equestre-photos";
import { isPoseFenceGallery, poseFenceCatalogueGalleryId, poseFenceGalleryId, poseJourneyError } from "@/lib/pose-journey";
import { pdfDocumentsError } from "@/lib/pdf-documents";
import { MaterielAdmin } from "@/components/admin/MaterielAdmin";
import { PageCopyEditor } from "@/components/admin/PageCopyEditor";
import { PdfLayoutAdmin } from "@/components/admin/PdfLayoutAdmin";
import { PoseJourneyAdmin } from "@/components/admin/PoseJourneyAdmin";
import { PhotoGalleryEditor, type AdminPhoto } from "@/components/admin/PhotoGalleryEditor";
import { FamilyPhotosAdmin, type FamilyPhotoChoice } from "@/components/admin/FamilyPhotosAdmin";
import {
  HomeCarouselEditor,
  type HomeCarouselPhotoChoice,
  type HomeCarouselUploadRequest,
} from "@/components/admin/HomeCarouselEditor";
import { compressPhoto, photoFileName } from "@/lib/admin/compress-photo";
import { logout, publishPrices } from "@/lib/admin/actions";
import { articleProductId, sameArticleIdentity } from "@/lib/admin/article-additions";
import { initialDraft } from "@/lib/admin/drafts";
import {
  canReorderProducts,
  isOutillageFormat,
  moveFamilyOrder,
  moveItemInFamily,
  movePendingGalleryOrders,
  outillageGalleryId,
  pendingOutillagePublishError,
  syncItemOrder,
  usesDedicatedArticleAdmin,
  usesSimpleArticleAdmin,
} from "@/lib/admin/outillage";
import {
  adminPendingMatchesSearch,
  adminRowMatchesSearch,
  adminSearchIsActive,
  dedicatedCategoryOrderKeys,
  resolveAdminCategoryId,
  suggestedAdminFamily,
} from "@/lib/admin/search";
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
  relocateProductDimension,
  rewriteDimensionRow,
  toDimensionChanges,
  type ArticleDimensionDraft,
  type DiameterDraft,
} from "@/lib/admin/dimensions";
import {
  adminCategoryOptionLabel,
  adminIdentityFieldLabel,
  adminShowsFallbackTaille,
  displayAdminIdentity,
  equestreDetailsLine,
  rowSelectionGalleryKeys,
  selectionGalleryId,
  type AdminEditorData,
  type AdminRow,
} from "@/lib/admin/rows";
import {
  evaluateDescription,
  evaluateDraft,
  AVAILABILITY_VALUES,
  normalizeAvailability,
  parseBelgianAmount,
  PricePatchError,
  roundCents,
  type PriceDraft,
  type PriceLabel,
} from "@/lib/admin/prices";
import { familyGalleryId, isAdminUploadSrc, sameImageOrder } from "@/lib/image-order";
import {
  HomeCarouselError,
  nextHomeCarouselSlideId,
  parseHomeCarousel,
  uniqueHomeCarouselSrcs,
  type HomeCarouselSlide,
} from "@/lib/home-carousel";
import { equestreModelError } from "@/lib/equestre-draft";
import {
  categoryUsesSelectionGalleries,
  galleryCanonicalSrcs,
  isCatalogRecapOrTechnicalImage,
  materielGalleryId,
  POSE_REALISATIONS_GALLERY_ID,
  registerSelectionGallery,
  relinkPosePhotos,
  type AdminGallery,
} from "@/lib/assets";
import { isAtelierGalleryId, MAX_ATELIER_GALLERY_PHOTOS } from "@/lib/atelier-gallery";
import { FENCE_TYPES } from "@/lib/fence-types";
import {
  isExtraMaterielSubsectionId,
  isBuiltinMaterielSubsection,
  materielSubsectionGalleryKey,
  MAX_MATERIEL_SUBSECTIONS,
  normalizeMaterielItems,
  normalizeMaterielPrice,
  POSE_ACTIVITIES,
  POSE_PROJECTS,
  toPageCopyFile,
  type MaterielGroup,
  type MaterielMachine,
  type PageCopyModel,
} from "@/lib/page-copy";
import { getProductPricing } from "@/lib/pricing";
import { parsePiquetReference } from "@/lib/product-variants";
import { formatEUR, formatPrice } from "@/lib/format";
import type { Product } from "@/lib/types";
import { buttonClasses, PrimaryButton, SecondaryButton } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full min-w-28 rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30 disabled:bg-sand-200 disabled:text-bark-muted";

const fenceBaseline = FENCE_TYPES.map((type) => ({
  id: type.id,
  title: type.label,
  text: type.helper,
}));

function denominationOf(label: string, dimension: string): { text: string; tied: boolean } {
  const suffix = dimension.trim() ? ` — ${dimension.trim()}` : "";
  if (suffix && label.trim().endsWith(suffix)) {
    return { text: label.trim().slice(0, -suffix.length), tied: true };
  }
  return { text: label, tied: false };
}

function equestreDenominationOf(label: string, article: string): string {
  const head = label.split(" — ")[0]?.trim();
  return head || article;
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

function previewCustomer(row: AdminRow, draft: PriceDraft, pieces?: string): string {
  const unit = draft.mode === "amount" ? parseBelgianAmount(draft.amount) : draft.mode;
  if (unit == null) return "—";
  const palette = row.piecesPerPalette != null ? pieces || row.piecesPerPalette : undefined;
  const pack = row.piecesPerPalette == null && row.quantitePack != null ? pieces || row.quantitePack : row.quantitePack;
  const product: Product = {
    id: row.id,
    label: draft.label || row.label,
    article: row.label,
    reference: draft.dimension ?? row.reference,
    prixUnitaireHTVA: unit,
    disponibilite: null,
    details: {
      nombre_par_palette: palette ?? undefined,
      quantite_pack: pack ?? undefined,
      quantite_carton: draft.carton ?? row.quantiteCarton ?? undefined,
    },
  };
  const pricing = getProductPricing(product);
  if (pricing.unitPrice == null) return formatPrice(unit);
  return `${formatEUR(pricing.unitPrice)} / ${pricing.unitLabel}`;
}

function ordersFromRows(rows: AdminRow[]): Record<string, string[]> {
  const orders: Record<string, string[]> = {};
  for (const row of rows) {
    (orders[row.categoryId] ??= []).push(row.id);
  }
  return orders;
}

function photoAltsFromGalleries(galleries: AdminEditorData["galleries"]): Record<string, string> {
  const alts: Record<string, string> = {};
  for (const gallery of galleries) {
    for (const image of gallery.images) {
      if (alts[image.src] == null) alts[image.src] = image.alt;
    }
  }
  return alts;
}

export function PriceEditor({ data }: { data: AdminEditorData }) {
  const router = useRouter();
  const [baseline, setBaseline] = useState(data.rows);
  const [productOrders, setProductOrders] = useState(() => ordersFromRows(data.rows));
  const [savedProductOrders, setSavedProductOrders] = useState(() => ordersFromRows(data.rows));
  const [articles, setArticles] = useState<
    Array<ArticleDraft & { id?: string; categoryId: string; categoryTitle: string }>
  >([]);
  const [removals, setRemovals] = useState<
    Array<{ id: string; categoryId: string; categoryTitle: string; label: string }>
  >([]);
  const [savedPhotoAlts, setSavedPhotoAlts] = useState<Record<string, string>>(() => photoAltsFromGalleries(data.galleries));
  const [dimensions, setDimensions] = useState(() => readDimensionDrafts(data.rows));
  const [savedDimensions, setSavedDimensions] = useState(() => readDimensionDrafts(data.rows));
  const [baseSha, setBaseSha] = useState(data.baseSha);
  const [imageOrderSha, setImageOrderSha] = useState(data.imageOrderSha);
  const [equestre, setEquestre] = useState(data.equestre);
  const [savedEquestre, setSavedEquestre] = useState(data.equestre);
  const [equestreSha, setEquestreSha] = useState(data.equestreSha);
  const [area, setArea] = useState<"accueil" | "catalogue" | "pose" | "materiel">("catalogue");
  const [section, setSection] = useState<"prix" | "familles" | "equestre" | "pdf">("prix");
  const [pages, setPages] = useState(data.pages);
  const [savedPages, setSavedPages] = useState(data.pages);
  const [pagesSha, setPagesSha] = useState(data.pagesSha);
  const [homeCarousel, setHomeCarousel] = useState<HomeCarouselSlide[]>(data.homeCarousel);
  const [savedHomeCarousel, setSavedHomeCarousel] = useState<HomeCarouselSlide[]>(data.homeCarousel);
  const [homeCarouselSha, setHomeCarouselSha] = useState(data.homeCarouselSha);
  const [categoryId, setCategoryId] = useState(data.rows[0]?.categoryId ?? "");
  const [imageOrders, setImageOrders] = useState(() =>
    Object.fromEntries(data.galleries.map((gallery) => [gallery.id, gallery.images.map((image) => image.src)])),
  );
  const [savedImageOrders, setSavedImageOrders] = useState(() =>
    Object.fromEntries(data.galleries.map((gallery) => [gallery.id, gallery.images.map((image) => image.src)])),
  );
  const [photoAlts, setPhotoAlts] = useState<Record<string, string>>(() => photoAltsFromGalleries(data.galleries));
  const [photoPreviews, setPhotoPreviews] = useState<Record<string, string>>({});
  const [photoUploads, setPhotoUploads] = useState<Record<string, string>>({});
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
  const [dimensionErrors, setDimensionErrors] = useState<Record<string, string | null>>({});

  const evaluations = useMemo(
    () =>
      new Map(baseline.map((row) => [row.id, evaluateDraft(row, drafts[row.id] ?? initialDraft(row))])),
    [baseline, drafts],
  );

  const removedIds = new Set(removals.map((item) => item.id));
  const changes = baseline.flatMap((row) => {
    if (removedIds.has(row.id)) return [];
    const change = evaluations.get(row.id)?.change;
    return change ? [{ row, change }] : [];
  });
  const invalidPriceRow = baseline.find((row) => {
    if (removedIds.has(row.id)) return false;
    const evaluation = evaluations.get(row.id);
    return Boolean(evaluation?.dirty && evaluation.error);
  });
  const hasInvalid = Boolean(invalidPriceRow);
  const pageTitleError = !pages.posePage.heroTitle.trim()
    ? "Indiquez un titre pour la page Pose."
    : !pages.materielPage.introTitle.trim()
      ? "Indiquez un titre pour la page Matériel."
      : null;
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
  const descriptionMessage = descriptions.reduce<string | null>((found, item) => {
    if (found) return found;
    const evaluation = descriptionEvaluations.get(item.categoryId);
    return evaluation?.dirty && evaluation.error ? evaluation.error : null;
  }, null);
  const newPhotoCount = Object.keys(photoUploads).length;
  const photoMessage =
    newPhotoCount > 32 ? "Publiez au maximum 32 nouvelles photos à la fois." : null;
  const atelierPhotoMessage = [...new Set([...data.galleries.map((gallery) => gallery.id), ...Object.keys(imageOrders)])].some(
    (galleryId) =>
      isAtelierGalleryId(galleryId) &&
      (imageOrders[galleryId] ?? galleryCanonicalSrcs(galleryId) ?? []).length > MAX_ATELIER_GALLERY_PHOTOS,
  )
    ? "Une galerie de l'atelier peut contenir au maximum 35 photos."
    : null;
  const dimensionEdits = useMemo(
    () => listDimensionEdits(savedDimensions, dimensions),
    [savedDimensions, dimensions],
  );
  const dimensionError = dimensionDraftError(dimensions);
  const imageEdits = useMemo(() => {
    const captionDirty = (srcs: string[]) =>
      srcs.some((src) => (photoAlts[src] ?? "") !== (savedPhotoAlts[src] ?? ""));
    const known = data.galleries.flatMap((gallery) => {
      const next = imageOrders[gallery.id];
      const saved = savedImageOrders[gallery.id];
      if (!next || !saved || (sameImageOrder(next, saved) && !captionDirty(next))) return [];
      return [{ id: gallery.id, categoryId: gallery.categoryId, label: gallery.label }];
    });
    const knownIds = new Set(data.galleries.map((gallery) => gallery.id));
    const extraIds = new Set([
      ...pages.materiel.map((machine) => materielGalleryId(machine.id)),
      ...pages.materielHidden.filter((machine) => !machine.builtin).map((machine) => materielGalleryId(machine.id)),
      ...savedPages.materiel.filter((machine) => !machine.builtin).map((machine) => materielGalleryId(machine.id)),
      ...savedPages.materielHidden.filter((machine) => !machine.builtin).map((machine) => materielGalleryId(machine.id)),
      ...materielSubsectionGalleryIds(pages.materielGroups),
      ...materielSubsectionGalleryIds(savedPages.materielGroups),
      ...equestreOptionGalleryIds(equestre),
      ...equestreOptionGalleryIds(savedEquestre),
      ...[...pages.poseJourney.fences, ...pages.poseJourney.hiddenFences].map((fence) => poseFenceGalleryId(fence.id)),
      ...[...savedPages.poseJourney.fences, ...savedPages.poseJourney.hiddenFences].map((fence) => poseFenceGalleryId(fence.id)),
    ]);
    const extras = [...extraIds].flatMap((id) => {
      if (knownIds.has(id)) return [];
      const fallback = galleryCanonicalSrcs(id) ?? [];
      const next = imageOrders[id] ?? fallback;
      const saved = savedImageOrders[id] ?? fallback;
      if (sameImageOrder(next, saved) && !captionDirty(next)) return [];
      return [{ id, categoryId: "page-materiel", label: "Photos" }];
    });
    const pendingGalleries = articles.flatMap((item) => {
      const format =
        data.categories.find((category) => category.id === item.categoryId)?.format ??
        baseline.find((row) => row.categoryId === item.categoryId)?.format ??
        "";
      const dedicated = usesDedicatedArticleAdmin(item.categoryId, format);
      if (!dedicated && !categoryUsesSelectionGalleries(item.categoryId)) return [];
      const id = dedicated
        ? outillageGalleryId(item.categoryId, item.reference)
        : selectionGalleryId(item.categoryId, item.reference);
      if (knownIds.has(id) || extraIds.has(id)) return [];
      const next = imageOrders[id] ?? [];
      const saved = savedImageOrders[id] ?? [];
      if (sameImageOrder(next, saved) && !captionDirty(next)) return [];
      return [{ id, categoryId: item.categoryId, label: item.reference }];
    });
    return [...known, ...extras, ...pendingGalleries];
  }, [articles, baseline, data.categories, data.galleries, equestre, imageOrders, pages.materiel, pages.materielGroups, pages.poseJourney, photoAlts, savedEquestre, savedImageOrders, savedPages.materiel, savedPages.materielGroups, savedPages.poseJourney, savedPhotoAlts]);
  const equestreDirty = JSON.stringify(equestre) !== JSON.stringify(savedEquestre);
  const pagesDirty = JSON.stringify(pages) !== JSON.stringify(savedPages);
  const carouselDirty = JSON.stringify(homeCarousel) !== JSON.stringify(savedHomeCarousel);
  const orderDirty = JSON.stringify(productOrders) !== JSON.stringify(savedProductOrders);
  const carouselMessage = (() => {
    if (!carouselDirty) return null;
    try {
      parseHomeCarousel({ slides: homeCarousel });
      return null;
    } catch (caught) {
      return caught instanceof HomeCarouselError ? caught.message : "Le carrousel est invalide.";
    }
  })();
  const equestreError = equestreModelError(equestre);
  const modificationCount =
    changes.length +
    descriptionChanges.length +
    dimensionEdits.length +
    imageEdits.length +
    articles.length +
    removals.length +
    (equestreDirty ? 1 : 0) +
    (pagesDirty ? 1 : 0) +
    (carouselDirty ? 1 : 0) +
    (orderDirty ? 1 : 0);
  const structuredDimensionError = Object.values(dimensionErrors).find((message) => message) ?? null;
  const materielPriceError = pages.materiel.reduce<string | null>((found, machine) => {
    if (found) return found;
    try {
      normalizeMaterielPrice(machine.price);
      return null;
    } catch (caught) {
      return caught instanceof PricePatchError ? caught.message : "Le prix est invalide.";
    }
  }, null);
  const materielItemsError = [...pages.materiel, ...pages.materielHidden].reduce<string | null>((found, machine) => {
    if (found) return found;
    try {
      normalizeMaterielItems(machine.items ?? []);
      return null;
    } catch (caught) {
      const message = caught instanceof PricePatchError ? caught.message : "Un point de la fiche est invalide.";
      return `${machine.title} : ${message}`;
    }
  }, null);
  const materielGroupsError = pages.materielGroups.reduce<string | null>((found, group) => {
    if (found) return found;
    if (!group.title.trim()) return `${group.title || "Ferronnerie"} : indiquez un titre pour cette section.`;
    if (group.title.trim().length > 180) return `${group.title} : le titre de la section est trop long.`;
    if (group.subsections.length > MAX_MATERIEL_SUBSECTIONS) {
      return `${group.title} : il y a trop de fiches. Retirez-en une avant de publier.`;
    }
    const invalidVisible = group.subsections.find((subsection) => !subsection.title.trim() || !subsection.text.trim());
    if (invalidVisible) {
      return `${group.title} : indiquez un titre et une description pour « ${invalidVisible.title.trim() || "la fiche sans titre"} ».`;
    }
    const invalidHidden = (group.hiddenSubsections ?? []).find(
      (subsection) => !subsection.title.trim() || !subsection.text.trim(),
    );
    if (invalidHidden) {
      return `${group.title} : une fiche masquée n’a plus de titre ou de description.`;
    }
    const invalidId = [...group.subsections, ...(group.hiddenSubsections ?? [])].find(
      (subsection) => !isBuiltinMaterielSubsection(subsection.id) && !isExtraMaterielSubsectionId(subsection.id),
    );
    if (invalidId) return `${group.title} : une fiche a un identifiant invalide. Retirez-la puis ajoutez-la à nouveau.`;
    for (const subsection of [...group.subsections, ...(group.hiddenSubsections ?? [])]) {
      try {
        normalizeMaterielItems(subsection.items ?? []);
      } catch (caught) {
        const message = caught instanceof PricePatchError ? caught.message : "Un point de la fiche est invalide.";
        return `${group.title} : « ${subsection.title.trim() || "la fiche sans titre"} » : ${message}`;
      }
    }
    return null;
  }, null);
  const journeyMessage = poseJourneyError(pages.poseJourney);
  const pdfMessage = pdfDocumentsError(pages.pdfDocuments);
  const pendingOutillageMessage = articles.reduce<string | null>((found, item) => {
    if (found) return found;
    const format =
      data.categories.find((category) => category.id === item.categoryId)?.format ??
      baseline.find((row) => row.categoryId === item.categoryId)?.format ??
      "";
    if (!usesDedicatedArticleAdmin(item.categoryId, format)) return found;
    return pendingOutillagePublishError(item);
  }, null);
  const blockMessage =
    descriptionMessage ??
    photoMessage ??
    atelierPhotoMessage ??
    dimensionError ??
    structuredDimensionError ??
    materielPriceError ??
    materielItemsError ??
    materielGroupsError ??
    equestreError ??
    journeyMessage ??
    pdfMessage ??
    pendingOutillageMessage ??
    carouselMessage ??
    pageTitleError ??
    (invalidPriceRow
      ? `Catalogue › Prix › ${invalidPriceRow.categoryTitle} › ${invalidPriceRow.label} : prix invalide.`
      : "Corrigez les champs en rouge avant de publier.");
  const blocked =
    hasInvalid ||
    descriptionInvalid ||
    Boolean(photoMessage) ||
    Boolean(atelierPhotoMessage) ||
    Boolean(dimensionError) ||
    Boolean(structuredDimensionError) ||
    Boolean(equestreError) ||
    Boolean(materielPriceError) ||
    Boolean(materielItemsError) ||
    Boolean(materielGroupsError) ||
    Boolean(journeyMessage) ||
    Boolean(pdfMessage) ||
    Boolean(pendingOutillageMessage) ||
    Boolean(carouselMessage) ||
    Boolean(pageTitleError);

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
    const query = search.trim();
    const grouped = new Map<
      string,
      {
        categoryId: string;
        title: string;
        format: string;
        parentTitle: string | null;
        subParentTitle: string | null;
        rows: AdminRow[];
      }
    >();
    for (const category of data.categories) {
      grouped.set(category.id, {
        categoryId: category.id,
        title: category.title,
        format: category.format,
        parentTitle: category.parentTitle,
        subParentTitle: category.subParentTitle ?? null,
        rows: [],
      });
    }
    for (const row of baseline) {
      if (query) {
        const category = data.categories.find((item) => item.id === row.categoryId);
        if (
          !adminRowMatchesSearch(
            {
              label: drafts[row.id]?.label ?? row.label,
              article: row.article,
              reference: drafts[row.id]?.dimension ?? row.reference,
              categoryTitle: row.categoryTitle,
              parentTitle: row.parentTitle ?? category?.parentTitle,
              subParentTitle: row.subParentTitle ?? category?.subParentTitle,
            },
            query,
          )
        ) {
          continue;
        }
      }
      const current = grouped.get(row.categoryId);
      if (!current) continue;
      current.rows.push(row);
    }
    const listed = [...grouped.values()];
    if (!query) return listed;
    return listed.filter((group) => {
      if (group.rows.length > 0) return true;
      if (
        articles.some(
          (item) =>
            item.categoryId === group.categoryId &&
            adminPendingMatchesSearch(item, group, query),
        )
      ) {
        return true;
      }
      return adminRowMatchesSearch(
        {
          label: group.title,
          categoryTitle: group.title,
          parentTitle: group.parentTitle,
          subParentTitle: group.subParentTitle,
        },
        query,
      );
    });
  }, [articles, baseline, data.categories, drafts, search]);

  const resolvedCategoryId = resolveAdminCategoryId(categoryId, groups);
  const activeCategory = groups.find((group) => group.categoryId === resolvedCategoryId);

  useEffect(() => {
    if (!resolvedCategoryId || resolvedCategoryId === categoryId) return;
    setCategoryId(resolvedCategoryId);
  }, [categoryId, resolvedCategoryId]);

  const dirtyCategoryIds = useMemo(() => {
    const ids = new Set<string>();
    const removed = new Set(removals.map((item) => item.id));
    for (const row of baseline) {
      if (removed.has(row.id)) continue;
      if (evaluations.get(row.id)?.dirty) ids.add(row.categoryId);
    }
    for (const item of descriptions) {
      if (descriptionEvaluations.get(item.categoryId)?.dirty) ids.add(item.categoryId);
    }
    for (const edit of dimensionEdits) ids.add(edit.categoryId);
    for (const edit of imageEdits) {
      if (edit.categoryId && edit.categoryId !== "page-materiel") ids.add(edit.categoryId);
    }
    for (const item of articles) ids.add(item.categoryId);
    for (const item of removals) ids.add(item.categoryId);
    for (const [orderCategoryId, keys] of Object.entries(productOrders)) {
      if (JSON.stringify(keys) !== JSON.stringify(savedProductOrders[orderCategoryId] ?? [])) {
        ids.add(orderCategoryId);
      }
    }
    return ids;
  }, [
    articles,
    baseline,
    descriptionEvaluations,
    descriptions,
    dimensionEdits,
    evaluations,
    imageEdits,
    productOrders,
    removals,
    savedProductOrders,
  ]);
  const currentCategoryDirty = Boolean(activeCategory && dirtyCategoryIds.has(activeCategory.categoryId));
  const otherCategoriesDirty = [...dirtyCategoryIds].some((id) => id !== activeCategory?.categoryId);
  const gammeDraftNotice = currentCategoryDirty
    ? otherCategoriesDirty
      ? "Cette gamme et d’autres gammes ont des modifications non publiées. Elles restent en brouillon jusqu’à publication ou rechargement."
      : "Cette gamme a des modifications non publiées. Elles restent en brouillon jusqu’à publication ou rechargement."
    : otherCategoriesDirty
      ? "D’autres gammes ont des modifications non publiées. Elles restent en brouillon jusqu’à publication ou rechargement."
      : null;

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.scrollPaddingBottom;
    root.style.scrollPaddingBottom = "13rem";
    return () => {
      root.style.scrollPaddingBottom = previous;
    };
  }, []);

  function updateDraft(id: string, patch: Partial<PriceDraft>) {
    setPublished(false);
    setError(null);
    setDrafts((current) => ({
      ...current,
      [id]: { ...(current[id] ?? initialDraft(baseline.find((row) => row.id === id)!)), ...patch },
    }));
  }

  function onMaterielChange(machines: MaterielMachine[], hidden: MaterielMachine[]) {
    const kept = new Set([...machines, ...hidden].map((machine) => machine.id));
    const removed = pages.materiel.filter((machine) => !machine.builtin && !kept.has(machine.id));
    if (removed.length > 0) {
      setImageOrders((current) => {
        const next = { ...current };
        for (const machine of removed) next[materielGalleryId(machine.id)] = [];
        return next;
      });
    }
    setPublished(false);
    setError(null);
    setPages((current) => ({ ...current, materiel: machines, materielHidden: hidden }));
  }

  function gallerySrcs(galleryId: string): string[] {
    return imageOrders[galleryId] ?? galleryCanonicalSrcs(galleryId) ?? [];
  }

  function photoStillUsed(src: string, orders: Record<string, string[]>, slides: HomeCarouselSlide[]): boolean {
    if (Object.values(orders).some((list) => list.includes(src))) return true;
    return uniqueHomeCarouselSrcs(slides).includes(src);
  }

  function forgetUnusedPhoto(src: string, orders: Record<string, string[]>, slides: HomeCarouselSlide[]) {
    if (photoStillUsed(src, orders, slides)) return;
    setPhotoUploads((current) => {
      if (!current[src]) return current;
      const next = { ...current };
      delete next[src];
      return next;
    });
    setPhotoPreviews((current) => {
      if (!current[src]) return current;
      const next = { ...current };
      delete next[src];
      return next;
    });
  }

  function familyCover(familyId: string): FamilyPhotoChoice | null {
    const src = gallerySrcs(familyGalleryId(familyId))[0];
    if (!src) return null;
    return {
      src,
      alt: photoAlts[src] ?? "Photo",
      preview: photoPreviews[src],
    };
  }

  function familyChoicesFor(familyId: string, categoryIds: string[]): FamilyPhotoChoice[] {
    const seen = new Set<string>();
    const photos: FamilyPhotoChoice[] = [];
    const push = (src: string | undefined, alt: string) => {
      if (!src || seen.has(src) || isCatalogRecapOrTechnicalImage(src)) return;
      seen.add(src);
      photos.push({ src, alt: photoAlts[src] ?? alt, preview: photoPreviews[src] });
    };
    for (const photo of data.familyChoices[familyId] ?? []) push(photo.src, photo.alt);
    const cover = familyCover(familyId);
    if (cover) push(cover.src, cover.alt);
    for (const gallery of data.galleries) {
      if (!categoryIds.includes(gallery.categoryId) && gallery.id !== familyGalleryId(familyId)) continue;
      for (const src of gallerySrcs(gallery.id)) {
        if (isCatalogRecapOrTechnicalImage(src)) continue;
        const known = gallery.images.find((image) => image.src === src);
        push(src, known?.alt ?? "Photo");
      }
    }
    return photos;
  }

  function setFamilyCover(familyId: string, photo: FamilyPhotoChoice | null) {
    const galleryId = familyGalleryId(familyId);
    const previous = gallerySrcs(galleryId)[0];
    const nextOrders = { ...imageOrders, [galleryId]: photo ? [photo.src] : [] };
    setPublished(false);
    setError(null);
    setImageOrders(nextOrders);
    if (photo) {
      setPhotoAlts((current) => ({ ...current, [photo.src]: photo.alt || current[photo.src] || "Photo" }));
    }
    if (previous && previous !== photo?.src) forgetUnusedPhoto(previous, nextOrders, homeCarousel);
  }

  async function uploadFamilyPhoto(familyId: string, file: File) {
    setError(null);
    if (!data.canPublish) return;
    if (!file.type.startsWith("image/")) {
      setError("Choisissez une photo JPEG, PNG ou WebP.");
      return;
    }
    try {
      const compressed = await compressPhoto(file);
      const slug = familyId
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-|-$/g, "");
      const src = `/images/admin/famille-${slug}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.jpg`;
      if (!isAdminUploadSrc(src)) {
        setError("Cette photo ne peut pas être ajoutée.");
        return;
      }
      const alt = photoFileName(file.name);
      setPhotoAlts((current) => ({ ...current, [src]: alt }));
      setPhotoPreviews((current) => ({ ...current, [src]: compressed.preview }));
      setPhotoUploads((current) => ({ ...current, [src]: compressed.content }));
      setFamilyCover(familyId, { src, alt, preview: compressed.preview });
    } catch {
      setError("Cette photo est trop lourde ou illisible. Essayez une autre.");
    }
  }

  function carouselPhotoChoices(): HomeCarouselPhotoChoice[] {
    const seen = new Set<string>();
    const photos: HomeCarouselPhotoChoice[] = [];
    const push = (src: string | undefined, alt: string) => {
      if (!src || seen.has(src) || isCatalogRecapOrTechnicalImage(src)) return;
      seen.add(src);
      photos.push({ src, alt: photoAlts[src] ?? alt });
    };
    for (const slide of [...homeCarousel, ...savedHomeCarousel]) {
      push(slide.imageDesktop, slide.alt);
      push(slide.imageTablet, slide.alt);
      push(slide.imageMobile, slide.alt);
    }
    const poseGallery = data.galleries.find((gallery) => gallery.id === POSE_REALISATIONS_GALLERY_ID);
    for (const src of gallerySrcs(POSE_REALISATIONS_GALLERY_ID)) {
      const known = poseGallery?.images.find((image) => image.src === src);
      push(src, known?.alt ?? "Réalisation de clôture");
    }
    return photos;
  }

  function carouselCataloguePhotoChoices(): HomeCarouselPhotoChoice[] {
    const seen = new Set(carouselPhotoChoices().map((photo) => photo.src));
    const photos: HomeCarouselPhotoChoice[] = [];
    for (const gallery of data.galleries) {
      if (gallery.id === POSE_REALISATIONS_GALLERY_ID) continue;
      for (const image of gallery.images) {
        if (!image.src || seen.has(image.src) || isCatalogRecapOrTechnicalImage(image.src)) continue;
        seen.add(image.src);
        photos.push({ src: image.src, alt: photoAlts[image.src] ?? image.alt });
      }
    }
    return photos;
  }

  function applyCarouselSlides(slides: HomeCarouselSlide[]) {
    setPublished(false);
    setError(null);
    const previous = uniqueHomeCarouselSrcs(homeCarousel);
    setHomeCarousel(slides);
    for (const src of previous) forgetUnusedPhoto(src, imageOrders, slides);
  }

  async function uploadCarouselPhoto(request: HomeCarouselUploadRequest, file: File) {
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Choisissez une photo JPEG, PNG ou WebP.");
      return;
    }
    try {
      const compressed = await compressPhoto(file, { maxEdge: 1600 });
      const src = `/images/admin/home-carousel/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.jpg`;
      const alt = photoFileName(file.name);
      setPhotoPreviews((current) => ({ ...current, [src]: compressed.preview }));
      setPhotoUploads((current) => ({ ...current, [src]: compressed.content }));
      setPhotoAlts((current) => ({ ...current, [src]: alt }));
      if (request.slideId === null) {
        applyCarouselSlides([
          ...homeCarousel,
          {
            id: nextHomeCarouselSlideId(homeCarousel),
            alt: "Réalisation de clôture par Clôtures Morel",
            imageDesktop: src,
          },
        ]);
        return;
      }
      applyCarouselSlides(
        homeCarousel.map((slide) => {
          if (slide.id !== request.slideId) return slide;
          if (request.slot === "desktop") return { ...slide, imageDesktop: src };
          if (request.slot === "tablet") return { ...slide, imageTablet: src };
          return { ...slide, imageMobile: src };
        }),
      );
    } catch {
      setError("Cette photo est trop lourde ou illisible. Essayez une autre.");
    }
  }

  function removePhoto(galleryId: string, src: string) {
    const list = gallerySrcs(galleryId);
    const next = list.includes(src)
      ? list.filter((item) => item !== src)
      : isPoseFenceGallery(galleryId)
        ? []
        : list;
    setPublished(false);
    setError(null);
    const nextOrders = {
      ...imageOrders,
      [galleryId]: next,
    };
    setImageOrders(nextOrders);
    forgetUnusedPhoto(src, nextOrders, homeCarousel);
  }

  async function addPhoto(galleryId: string, file: File) {
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Choisissez une photo JPEG, PNG ou WebP.");
      return;
    }
    if (isAtelierGalleryId(galleryId) && gallerySrcs(galleryId).length >= MAX_ATELIER_GALLERY_PHOTOS) {
      setError("Une galerie de l'atelier peut contenir au maximum 35 photos.");
      return;
    }
    try {
      const compressed = await compressPhoto(file);
      const slug = galleryId
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 60);
      const src = `/images/admin/${slug}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.jpg`;
      const alt = photoFileName(file.name);
      setPublished(false);
      setImageOrders((current) => ({
        ...current,
        [galleryId]: [...(current[galleryId] ?? galleryCanonicalSrcs(galleryId) ?? []), src],
      }));
      setPhotoAlts((current) => ({ ...current, [src]: alt }));
      setPhotoPreviews((current) => ({ ...current, [src]: compressed.preview }));
      setPhotoUploads((current) => ({ ...current, [src]: compressed.content }));
    } catch {
      setError("Cette photo est trop lourde ou illisible. Essayez une autre.");
    }
  }

  function photosFor(galleryId: string): AdminPhoto[] {
    const gallery = data.galleries.find((item) => item.id === galleryId);
    const known = new Map(gallery?.images.map((image) => [image.src, image.alt]) ?? []);
    const photos = (imageOrders[galleryId] ?? galleryCanonicalSrcs(galleryId) ?? []).map((src) => ({
      src,
      alt: photoAlts[src] ?? known.get(src) ?? "Photo",
      preview: photoPreviews[src],
    }));
    if (!isPoseFenceGallery(galleryId)) return photos;
    const catalogueId = poseFenceCatalogueGalleryId(galleryId);
    if (!catalogueId) return photos;
    const catalogueGallery = data.galleries.find((item) => item.id === catalogueId);
    const catalogueKnown = new Map(catalogueGallery?.images.map((image) => [image.src, image.alt]) ?? []);
    const cataloguePhotos = (imageOrders[catalogueId] ?? galleryCanonicalSrcs(catalogueId) ?? []).map((src) => ({
      src,
      alt: photoAlts[src] ?? catalogueKnown.get(src) ?? "Photo",
      preview: photoPreviews[src],
    }));
    return relinkPosePhotos(galleryId, photos, cataloguePhotos).map((photo) => ({
      ...photo,
      preview: photoPreviews[photo.src],
    }));
  }

  function setPhotoAlt(_galleryId: string, src: string, alt: string) {
    setPublished(false);
    setError(null);
    setPhotoAlts((current) => ({ ...current, [src]: alt }));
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
      setDrafts((current) => ({
        ...current,
        [productId]: { ...(current[productId] ?? { label: "", mode: "amount", amount: "", truck: "" }), quantity: pieces },
      }));
    }
  }

  function onDenomination(row: AdminRow, value: string) {
    const draft = drafts[row.id] ?? initialDraft(row);
    if (row.format === "equestre") {
      const nextArticle = value.trim();
      const currentArticle = equestreDenominationOf(draft.label, row.article);
      const nextLabel =
        currentArticle && draft.label.startsWith(currentArticle)
          ? `${nextArticle}${draft.label.slice(currentArticle.length)}`
          : nextArticle;
      updateDraft(row.id, { label: nextLabel });
      return;
    }
    const dimension = draft.dimension ?? row.reference;
    const current = denominationOf(draft.label, dimension);
    updateDraft(row.id, {
      label: current.tied && dimension.trim() ? `${value.trim()} — ${dimension.trim()}` : value,
    });
  }

  function onDimension(row: AdminRow, value: string) {
    const draft = drafts[row.id] ?? initialDraft(row);
    const previous = draft.dimension ?? row.reference;
    const name = denominationOf(draft.label, previous);
    const nextLabel =
      name.tied && value.trim()
        ? `${name.text} — ${value.trim()}`
        : previous.trim() && draft.label.includes(previous)
          ? draft.label.replace(previous, value.trim())
          : draft.label;
    const structured = dimensions.some((article) =>
      article.lengths.some((length) => length.diameters.some((diameter) => diameter.productId === row.id)),
    );
    if (!structured) {
      setDimensionErrors((current) => ({ ...current, [row.id]: null }));
      updateDraft(row.id, { dimension: value, label: nextLabel });
      return;
    }
    const parsed = parsePiquetReference(value);
    if (!parsed) {
      setDimensionErrors((current) => ({
        ...current,
        [row.id]: "Écrivez la dimension comme 160 cm diamètre 10/12.",
      }));
      updateDraft(row.id, { dimension: value, label: nextLabel });
      return;
    }
    try {
      const longueur = normalizeLongueur(parsed.longueur);
      const diametre = normalizeDiametre(parsed.diametre);
      const reference = dimensionReference(longueur, diametre);
      setDimensionErrors((current) => ({ ...current, [row.id]: null }));
      setDimensions((current) => relocateProductDimension(current, row.id, longueur, diametre));
      let rows = baseline;
      let nextDrafts = {
        ...drafts,
        [row.id]: { ...draft, dimension: reference, label: name.tied ? `${name.text} — ${reference}` : nextLabel },
      };
      const synced = rewriteDimensionRow(rows, nextDrafts, row.id, longueur, diametre);
      rows = synced.rows;
      nextDrafts = synced.drafts;
      setBaseline(rows);
      setDrafts(nextDrafts);
      setPublished(false);
      setError(null);
    } catch (caught) {
      setDimensionErrors((current) => ({
        ...current,
        [row.id]: caught instanceof PricePatchError ? caught.message : "Dimension invalide.",
      }));
      updateDraft(row.id, { dimension: value, label: nextLabel });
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

  function updatePages(
    groupId: string,
    itemId: string,
    patch: Partial<Pick<PageCopyModel["poseProjects"][number], "title" | "text">>,
  ) {
    if (
      groupId !== "poseProjects" &&
      groupId !== "poseActivities" &&
      groupId !== "poseFences" &&
      groupId !== "materiel"
    ) {
      return;
    }
    setPublished(false);
    setError(null);
    setPages((current) => {
      const hiddenKey =
        groupId === "poseProjects" ? "poseProjectsHidden" : groupId === "poseActivities" ? "poseActivitiesHidden" : null;
      return {
        ...current,
        [groupId]: current[groupId].map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
        ...(hiddenKey
          ? {
              [hiddenKey]: current[hiddenKey].map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
            }
          : {}),
      };
    });
  }

  function hidePoseCard(groupId: string, itemId: string) {
    if (groupId !== "poseProjects" && groupId !== "poseActivities") return;
    setPublished(false);
    setError(null);
    setPages((current) => {
      const hiddenKey = groupId === "poseProjects" ? "poseProjectsHidden" : "poseActivitiesHidden";
      const item = current[groupId].find((entry) => entry.id === itemId);
      if (!item || current[groupId].length <= 1) return current;
      return {
        ...current,
        [groupId]: current[groupId].filter((entry) => entry.id !== itemId),
        [hiddenKey]: [...current[hiddenKey], item],
      };
    });
  }

  function showPoseCard(groupId: string, itemId: string) {
    if (groupId !== "poseProjects" && groupId !== "poseActivities") return;
    setPublished(false);
    setError(null);
    setPages((current) => {
      const hiddenKey = groupId === "poseProjects" ? "poseProjectsHidden" : "poseActivitiesHidden";
      const item = current[hiddenKey].find((entry) => entry.id === itemId);
      if (!item) return current;
      return {
        ...current,
        [groupId]: insertByDefaultOrder(
          current[groupId],
          item,
          (groupId === "poseProjects" ? POSE_PROJECTS : POSE_ACTIVITIES).map((entry) => entry.id),
        ),
        [hiddenKey]: current[hiddenKey].filter((entry) => entry.id !== itemId),
      };
    });
  }

  function movePages(groupId: string, index: number, direction: -1 | 1) {
    if (groupId !== "poseProjects" && groupId !== "poseActivities") return;
    setPublished(false);
    setError(null);
    setPages((current) => {
      const items = [...current[groupId]];
      const target = index + direction;
      if (target < 0 || target >= items.length) return current;
      const [moved] = items.splice(index, 1);
      if (!moved) return current;
      items.splice(target, 0, moved);
      return { ...current, [groupId]: items };
    });
  }

  async function onPublish() {
    if (pendingOutillageMessage) {
      setError(pendingOutillageMessage);
      return;
    }
    setPending(true);
    setError(null);
    let pageFile: ReturnType<typeof toPageCopyFile> | undefined;
    if (pagesDirty) {
      try {
        pageFile = toPageCopyFile(pages, fenceBaseline);
      } catch (caught) {
        setPending(false);
        setError(caught instanceof PricePatchError ? caught.message : "Texte invalide.");
        return;
      }
    }
    let result: Awaited<ReturnType<typeof publishPrices>>;
    try {
      result = await publishPrices({
      baseSha,
      changes: changes.map((entry) => entry.change),
      descriptions: descriptionChanges.map(({ categoryId, notes }) => ({ categoryId, notes })),
      dimensions: toDimensionChanges(savedDimensions, dimensions),
      articles: articles.map((item) => ({
        categoryId: item.categoryId,
        article: item.article,
        reference: item.reference,
        prixUnitaireHTVA: item.prixUnitaireHTVA,
        ...(item.prixCamionCompletHTVA != null ? { prixCamionCompletHTVA: item.prixCamionCompletHTVA } : {}),
        ...(item.metres ? { metresParRlx: item.metres } : {}),
        ...(item.disponibilite !== undefined
          ? { disponibilite: normalizeAvailability(item.disponibilite) }
          : {}),
        ...(item.packagingMode ? { packagingMode: item.packagingMode } : {}),
        ...(item.conditionnement ? { conditionnement: item.conditionnement } : {}),
        ...(item.contenu ? { contenu: item.contenu } : {}),
        ...(item.quantitePack != null ? { quantitePack: item.quantitePack } : {}),
        ...(item.quantiteCarton != null ? { quantiteCarton: item.quantiteCarton } : {}),
        ...(item.note ? { note: item.note } : {}),
      })),
      removals: removals.map((item) => ({ categoryId: item.categoryId, productId: item.id })),
      productOrders: orderDirty
        ? Object.entries(productOrders).flatMap(([orderCategoryId, keys]) => {
            const format =
              baseline.find((row) => row.categoryId === orderCategoryId)?.format ??
              data.categories.find((category) => category.id === orderCategoryId)?.format ??
              "";
            if (!canReorderProducts(orderCategoryId, format)) return [];
            if (JSON.stringify(keys) === JSON.stringify(savedProductOrders[orderCategoryId] ?? [])) return [];
            const items: Array<{ productId?: string; article?: string; reference?: string }> = [];
            for (const key of keys) {
              if (removedIds.has(key)) continue;
              const row = baseline.find((item) => item.id === key);
              if (row) {
                items.push({ productId: row.id });
                continue;
              }
              const pending = articles.find(
                (item) => (item.id ?? pendingOutillageId(item.article, item.reference)) === key,
              );
              if (pending) items.push({ article: pending.article, reference: pending.reference });
            }
            return items.length > 0 ? [{ categoryId: orderCategoryId, items }] : [];
          })
        : undefined,
      imageOrders: imageEdits.map((edit) => {
        const srcs = gallerySrcs(edit.id);
        return {
          id: edit.id,
          srcs,
          captions: srcs.flatMap((src) => {
            const alt = (photoAlts[src] ?? "").trim();
            return alt ? [{ src, alt }] : [];
          }),
          added: srcs
            .filter((src) => src.startsWith("/images/admin/"))
            .map((src) => ({ src, alt: photoAlts[src] || "Photo" })),
        };
      }),
      uploads: Object.entries(photoUploads)
        .filter(
          ([src]) =>
            Object.values(imageOrders).some((list) => list.includes(src)) ||
            uniqueHomeCarouselSrcs(homeCarousel).includes(src),
        )
        .map(([src, content]) => ({ src, content })),
      imageOrderSha,
      ...(equestreDirty ? { equestre, equestreSha } : {}),
      ...(pageFile ? { pages: pageFile, pagesSha } : {}),
      ...(carouselDirty ? { homeCarousel: { slides: homeCarousel }, homeCarouselSha } : {}),
    });
    } catch {
      setPending(false);
      setError("La publication n'a pas abouti. Réessayez avec moins de photos.");
      return;
    }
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
    if (pagesDirty && result.pagesSha != null) setPagesSha(result.pagesSha);
    if (pagesDirty) setSavedPages(pages);
    if (carouselDirty && result.homeCarouselSha != null) setHomeCarouselSha(result.homeCarouselSha);
    if (carouselDirty) setSavedHomeCarousel(homeCarousel);
    setSavedImageOrders(imageOrders);
    setSavedPhotoAlts(photoAlts);
    setPhotoUploads({});
    setPhotoPreviews({});
    const publishedBaseline = (() => {
      const next = baseline.map((row) => {
        const change = changes.find((entry) => entry.row.id === row.id)?.change;
        if (!change) return row;
        return {
          ...row,
          label: change.label,
          reference: change.reference ?? row.reference,
          piecesPerPalette:
            change.piecesPerPalette != null ? String(change.piecesPerPalette) : row.piecesPerPalette,
          quantitePack:
            change.packagingMode === "unit"
              ? null
              : change.packagingMode === "descriptive"
                ? change.contenu && change.contenu !== (row.contenu ?? "")
                  ? null
                  : row.quantitePack
                : change.quantitePack != null
                  ? String(change.quantitePack)
                  : row.quantitePack,
          quantiteCarton:
            change.quantiteCarton === null || change.packagingMode === "unit" || change.packagingMode === "descriptive"
              ? null
              : change.quantiteCarton != null
                ? String(change.quantiteCarton)
                : row.quantiteCarton,
          prixUnitaireHTVA: change.prixUnitaireHTVA,
          prixCamionCompletHTVA: change.prixCamionCompletHTVA ?? row.prixCamionCompletHTVA,
          disponibilite: change.disponibilite !== undefined ? change.disponibilite : row.disponibilite,
          conditionnement:
            change.conditionnement !== undefined
              ? change.conditionnement
              : change.contenu
                ? change.contenu
                : row.conditionnement,
          note: change.note !== undefined ? change.note : row.note,
          packagingMode: change.packagingMode ?? row.packagingMode,
          contenu: change.packagingMode === "descriptive" ? change.contenu ?? row.contenu : null,
        };
      });
      const ids = new Set(next.map((row) => row.id));
      const added = articles.map((item) => {
        const inCategory = next.filter((row) => row.categoryId === item.categoryId);
        const sibling =
          [...inCategory].reverse().find((row) => sameArticleIdentity(row.article, item.article)) ??
          inCategory.at(-1);
        const categoryFormat =
          data.categories.find((category) => category.id === item.categoryId)?.format ??
          sibling?.format ??
          "standard_note";
        const pieces = sibling?.piecesPerPalette ?? null;
        const pieceCount = pieces && /^\d+$/.test(pieces.trim()) ? Number(pieces) : null;
        const palette = pieceCount != null && pieceCount > 1;
        const outillage = isOutillageFormat(categoryFormat);
        const dedicated = usesDedicatedArticleAdmin(item.categoryId, categoryFormat);
        const packPrice = typeof item.prixUnitaireHTVA === "number" ? item.prixUnitaireHTVA : null;
        const row: AdminRow = {
          id: articleProductId(item.categoryId, item.article, item.reference, ids),
          categoryId: item.categoryId,
          categoryTitle: item.categoryTitle,
          format: categoryFormat,
          article: item.article,
          label: `${item.article} — ${item.reference}`,
          reference: item.reference,
          prixUnitaireHTVA: item.prixUnitaireHTVA,
          truckEnabled: Boolean(sibling?.truckEnabled) && !dedicated,
          prixCamionCompletHTVA: sibling?.truckEnabled && !dedicated ? item.prixCamionCompletHTVA ?? null : null,
          piecesPerPalette: dedicated ? null : sibling?.piecesPerPalette ?? null,
          quantitePack: outillage
            ? item.packagingMode === "pack" && item.quantitePack != null
              ? String(item.quantitePack)
              : null
            : dedicated
              ? null
              : sibling?.quantitePack ?? null,
          quantiteCarton: outillage
            ? item.packagingMode === "pack" && item.quantiteCarton != null
              ? String(item.quantiteCarton)
              : null
            : dedicated
              ? null
              : sibling?.quantiteCarton ?? null,
          customerUnitPrice:
            palette && pieceCount != null && packPrice != null
              ? roundCents(packPrice * pieceCount)
              : packPrice,
          customerUnitLabel: outillage
            ? item.packagingMode === "pack"
              ? "sachet"
              : "unité"
            : dedicated
              ? "unité"
              : palette
                ? "palette"
                : sibling?.customerUnitLabel || "unité",
          parentTitle: sibling?.parentTitle ?? null,
          subParentTitle: sibling?.subParentTitle ?? null,
          taille: sibling?.taille ?? null,
          tailleRouleau: sibling?.tailleRouleau ?? null,
          modele: sibling?.modele ?? null,
          details: sibling?.details ?? null,
          disponibilite:
            item.disponibilite !== undefined
              ? normalizeAvailability(item.disponibilite)
              : sibling?.disponibilite ?? "En stock",
          photoKey: null,
          conditionnement: outillage ? item.conditionnement || item.contenu || null : dedicated ? null : sibling?.conditionnement ?? null,
          note: outillage ? item.note || null : dedicated ? null : sibling?.note ?? null,
          packagingMode: outillage ? item.packagingMode ?? "unit" : dedicated ? null : sibling?.packagingMode ?? null,
          contenu: outillage && item.packagingMode === "descriptive" ? item.contenu || null : null,
        };
        ids.add(row.id);
        return row;
      });
      const remaining = [...next, ...added].filter((row) => !removedIds.has(row.id));
      const categoryIds = [...new Set(remaining.map((row) => row.categoryId))];
      return categoryIds.flatMap((id) => {
        const rows = remaining.filter((row) => row.categoryId === id);
        const keys = productOrders[id];
        if (!keys) return rows;
        const leftover = [...rows];
        const ordered: AdminRow[] = [];
        for (const key of keys) {
          const pending = articles.find(
            (item) => (item.id ?? pendingOutillageId(item.article, item.reference)) === key,
          );
          const index = leftover.findIndex((row) =>
            pending
              ? sameArticleIdentity(row.article, pending.article) &&
                sameArticleIdentity(row.reference, pending.reference)
              : row.id === key,
          );
          if (index < 0) continue;
          ordered.push(leftover.splice(index, 1)[0]!);
        }
        return [...ordered, ...leftover];
      });
    })();
    setBaseline(publishedBaseline);
    const publishedOrders = ordersFromRows(publishedBaseline);
    setProductOrders(publishedOrders);
    setSavedProductOrders(publishedOrders);
    setDrafts((current) => {
      const next = { ...current };
      const previousIds = new Set(baseline.map((row) => row.id));
      for (const row of publishedBaseline) {
        if (!previousIds.has(row.id) || !next[row.id]) next[row.id] = initialDraft(row);
      }
      return next;
    });
    setArticles([]);
    setRemovals([]);
    setDescriptions((current) =>
      current.map((item) => {
        const next = descriptionChanges.find((entry) => entry.categoryId === item.categoryId);
        return next ? { ...item, notes: next.notes } : item;
      }),
    );
    const publishedDimensions = dimensions.flatMap((article) => {
      const lengths = article.lengths
        .map((length) => ({
          ...length,
          error: null,
          diameters: length.diameters
            .filter((diameter) => !removedIds.has(diameter.productId))
            .map((diameter) => ({
              ...diameter,
              isNew: false,
              templateProductId: null,
              error: null,
            })),
        }))
        .filter((length) => length.diameters.length > 0);
      return lengths.length > 0 ? [{ ...article, lengths }] : [];
    });
    setDimensions(publishedDimensions);
    setSavedDimensions(publishedDimensions);
    setConfirming(false);
    setPublished(true);
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 pb-[calc(16rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:pb-[calc(13rem+env(safe-area-inset-bottom,0px))] lg:px-8 [&_a]:scroll-mb-56 [&_button]:scroll-mb-56 [&_input]:scroll-mb-56 [&_select]:scroll-mb-56 [&_textarea]:scroll-mb-56">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-forest-dark">Administration</h1>
          <p className="mt-2 max-w-2xl text-bark-muted">
            Choisissez Accueil, Catalogue, Pose ou Matériel. La publication met le site à jour en une à deux minutes.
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

      <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Sections du site">
        {(
          [
            ["accueil", "Accueil"],
            ["catalogue", "Catalogue"],
            ["pose", "Pose"],
            ["materiel", "Matériel"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={area === id}
            className={cn(
              "min-h-11 rounded-full px-4 text-sm font-semibold",
              area === id ? "bg-forest-dark text-white" : "border border-sand-300 bg-white text-forest-dark",
            )}
            onClick={() => setArea(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {area === "catalogue" && section === "prix" && (
        <p className="mt-4 text-sm">
          <a href="/catalogue" target="_blank" rel="noreferrer" className="font-medium text-forest underline-offset-2 hover:underline">
            Voir la page Catalogue
          </a>
        </p>
      )}

      {area === "catalogue" && (
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Rubriques">
        {(
          [
            ["prix", "Prix"],
            ["familles", "Photos des familles"],
            ["equestre", "Clôtures équestres"],
            ["pdf", "PDF du devis"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={section === id}
            className={cn(
              "min-h-11 rounded-full px-4 text-sm font-medium",
              section === id ? "bg-forest text-white" : "border border-sand-300 bg-white text-forest-dark",
            )}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </div>
      )}

      {area === "catalogue" && section === "prix" && (
        <div className="mt-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_16rem]">
          <div>
            <label htmlFor="admin-search" className="mb-1.5 block text-sm font-medium text-forest-dark">
              Rechercher
            </label>
            <input
              id="admin-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Gamme, article ou référence"
              className={fieldClass}
            />
          </div>
          <div>
            <label htmlFor="admin-category" className="mb-1.5 block text-sm font-medium text-forest-dark">
              Gamme
            </label>
            <select
              id="admin-category"
              value={activeCategory?.categoryId ?? ""}
              onChange={(event) => setCategoryId(event.target.value)}
              className={fieldClass}
            >
              {(() => {
                const families: { title: string; items: typeof groups }[] = [];
                for (const group of groups) {
                  const title = group.parentTitle || "Autres gammes";
                  const family = families.find((item) => item.title === title);
                  if (family) family.items.push(group);
                  else families.push({ title, items: [group] });
                }
                families.sort((left, right) => {
                  if (left.title === "Autres gammes") return 1;
                  if (right.title === "Autres gammes") return -1;
                  return 0;
                });
                return families.map((family) => (
                  <optgroup key={family.title} label={family.title}>
                    {family.items.map((group) => (
                      <option key={group.categoryId} value={group.categoryId}>
                        {adminCategoryOptionLabel(group)}
                      </option>
                    ))}
                  </optgroup>
                ));
              })()}
            </select>
            {gammeDraftNotice && (
              <p role="status" className="mt-2 text-xs text-terracotta">
                {gammeDraftNotice}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="mt-8">
        {area === "accueil" ? (
          <HomeCarouselEditor
            slides={homeCarousel}
            onChange={applyCarouselSlides}
            existingPhotos={carouselPhotoChoices()}
            cataloguePhotos={carouselCataloguePhotoChoices()}
            previews={photoPreviews}
            onUpload={data.canPublish ? uploadCarouselPhoto : undefined}
            homepageHref="/"
          />
        ) : area === "catalogue" && section === "familles" ? (
          <>
            <p className="mb-4 text-sm">
              <a href="/catalogue" target="_blank" rel="noreferrer" className="font-medium text-forest underline-offset-2 hover:underline">
                Voir la page Catalogue
              </a>
            </p>
            <FamilyPhotosAdmin
              families={data.families.map((family) => ({ id: family.id, label: family.label }))}
              covers={Object.fromEntries(data.families.map((family) => [family.id, familyCover(family.id)]))}
              choices={Object.fromEntries(
                data.families.map((family) => [family.id, familyChoicesFor(family.id, family.categoryIds)]),
              )}
              canPublish={data.canPublish}
              onPick={(familyId, photo) => setFamilyCover(familyId, photo)}
              onUpload={uploadFamilyPhoto}
              onClear={(familyId) => setFamilyCover(familyId, null)}
              onAlt={(_familyId, src, alt) => setPhotoAlt(familyGalleryId(_familyId), src, alt)}
            />
          </>
        ) : area === "pose" ? (
          <>
          <p className="text-sm">
            <a href="/pose" target="_blank" rel="noreferrer" className="font-medium text-forest underline-offset-2 hover:underline">
              Voir la page Pose
            </a>
            {" · "}
            <a href="#admin-pose-pdf" className="font-medium text-forest underline-offset-2 hover:underline">
              PDF du devis
            </a>
          </p>
          <section className="mt-4 rounded-xl border border-sand-300 bg-white p-4">
            <h2 className="font-display text-xl font-semibold text-forest-dark">Haut de la page Pose</h2>
            <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="pose-hero-title">
              Titre
              <input
                id="pose-hero-title"
                value={pages.posePage.heroTitle}
                onChange={(event) => {
                  setPublished(false);
                  setError(null);
                  setPages((current) => ({ ...current, posePage: { ...current.posePage, heroTitle: event.target.value } }));
                }}
                className="mt-1 w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30"
              />
            </label>
            <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="pose-hero-text">
              Texte d’introduction
              <textarea
                id="pose-hero-text"
                rows={4}
                value={pages.posePage.heroText}
                onChange={(event) => {
                  setPublished(false);
                  setError(null);
                  setPages((current) => ({ ...current, posePage: { ...current.posePage, heroText: event.target.value } }));
                }}
                className="mt-1 w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30"
              />
            </label>
          </section>
          <div className="mt-8">
          <PageCopyEditor
            intro="Modifiez les cartes de la page Pose et changez leur ordre. Le premier de chaque liste apparaît en premier. Masquer sur le site retire la carte sans l’effacer. Le parcours du devis se règle juste en dessous, étape par étape."
            groups={[
              {
                id: "poseProjects",
                title: "Domaines d'intervention",
                hint: "Les cartes de la page Pose.",
                items: pages.poseProjects,
                hiddenItems: pages.poseProjectsHidden,
              },
              {
                id: "poseActivities",
                title: "Services complémentaires",
                hint: "Les autres activités affichées sous les réalisations.",
                items: pages.poseActivities,
                hiddenItems: pages.poseActivitiesHidden,
              },
            ]}
            onChange={updatePages}
            onMove={movePages}
            onHide={hidePoseCard}
            onShow={showPoseCard}
          />
          <section className="mt-8 rounded-xl border border-sand-300 bg-white p-4">
            <h2 className="font-display text-xl font-semibold text-forest-dark">Galerie des réalisations</h2>
            <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="pose-gallery-title">
              Titre
              <input
                id="pose-gallery-title"
                value={pages.posePage.galleryTitle}
                onChange={(event) => {
                  setPublished(false);
                  setError(null);
                  setPages((current) => ({ ...current, posePage: { ...current.posePage, galleryTitle: event.target.value } }));
                }}
                className="mt-1 w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30"
              />
            </label>
            <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="pose-gallery-text">
              Texte
              <textarea
                id="pose-gallery-text"
                rows={3}
                value={pages.posePage.galleryText}
                onChange={(event) => {
                  setPublished(false);
                  setError(null);
                  setPages((current) => ({ ...current, posePage: { ...current.posePage, galleryText: event.target.value } }));
                }}
                className="mt-1 w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30"
              />
            </label>
            <div className="mt-4">
              <PhotoGalleryEditor
                galleries={[{ id: "pose::realisations", categoryId: "page-pose", label: "Réalisations", coverIndex: 0, images: [] }]}
                photos={{ "pose::realisations": photosFor("pose::realisations") }}
                onAdd={addPhoto}
                onMove={moveImage}
                onRemove={removePhoto}
                onAlt={setPhotoAlt}
              />
            </div>
          </section>
          <div className="mt-8">
            <PoseJourneyAdmin
              journey={pages.poseJourney}
              photosFor={photosFor}
              onAddPhoto={addPhoto}
              onRemovePhoto={removePhoto}
              onAltPhoto={setPhotoAlt}
              onChange={(poseJourney) => {
                setPublished(false);
                setError(null);
                setPages((current) => ({ ...current, poseJourney }));
              }}
            />
          </div>
          <div className="mt-8" id="admin-pose-pdf">
          <PdfLayoutAdmin
            documentId="pose"
            zones={pages.pdfDocuments.pose}
            onChange={(pose) => {
              setPublished(false);
              setError(null);
              setPages((current) => ({ ...current, pdfDocuments: { ...current.pdfDocuments, pose } }));
            }}
          />
          </div>
          </div>
          </>
        ) : area === "materiel" ? (
          <MaterielAdmin
            machines={pages.materiel}
            hidden={pages.materielHidden}
            page={pages.materielPage}
            groups={pages.materielGroups}
            photosFor={(machineId) => photosFor(materielGalleryId(machineId))}
            photosForGallery={photosFor}
            onChange={onMaterielChange}
            onPageChange={(materielPage) => {
              setPublished(false);
              setError(null);
              setPages((current) => ({ ...current, materielPage }));
            }}
            onGroupsChange={(materielGroups) => {
              const previousIds = new Set(
                pages.materielGroups.flatMap((group) =>
                  [...group.subsections, ...(group.hiddenSubsections ?? [])].map((item) => item.id),
                ),
              );
              const nextIds = new Set(
                materielGroups.flatMap((group) =>
                  [...group.subsections, ...(group.hiddenSubsections ?? [])].map((item) => item.id),
                ),
              );
              const removed = [...previousIds].filter((id) => !nextIds.has(id) && !isBuiltinMaterielSubsection(id));
              if (removed.length > 0) {
                setImageOrders((current) => {
                  const next = { ...current };
                  for (const id of removed) next[materielGalleryId(materielSubsectionGalleryKey(id))] = [];
                  return next;
                });
              }
              setPublished(false);
              setError(null);
              setPages((current) => ({ ...current, materielGroups }));
            }}
            onAddPhoto={addPhoto}
            onMovePhoto={moveImage}
            onRemovePhoto={removePhoto}
            onAltPhoto={setPhotoAlt}
          />
        ) : section === "pdf" ? (
          <PdfLayoutAdmin
            documentId="catalogue"
            zones={pages.pdfDocuments.catalogue}
            onChange={(catalogue) => {
              setPublished(false);
              setError(null);
              setPages((current) => ({ ...current, pdfDocuments: { ...current.pdfDocuments, catalogue } }));
            }}
          />
        ) : section === "equestre" ? (
          <EquestreAdmin
            model={equestre}
            photosFor={photosFor}
            onAddPhoto={addPhoto}
            onRemovePhoto={removePhoto}
            onAltPhoto={setPhotoAlt}
            onClearPhotos={(galleryIds) => {
              setPublished(false);
              setError(null);
              setImageOrders((current) => {
                const next = { ...current };
                for (const id of galleryIds) next[id] = [];
                return next;
              });
            }}
            onChange={(next) => {
              setPublished(false);
              setError(null);
              setEquestre(next);
            }}
          />
        ) : !activeCategory ? (
          <p className="text-bark-muted">Aucun article ne correspond.</p>
        ) : usesDedicatedArticleAdmin(activeCategory.categoryId, activeCategory.format) ? (
          <OutillageAdmin
            key={activeCategory.categoryId}
            title={activeCategory.title}
            categoryId={activeCategory.categoryId}
            simple={usesSimpleArticleAdmin(activeCategory.categoryId, activeCategory.format)}
            rows={baseline.filter(
              (row) => row.categoryId === activeCategory.categoryId && !removedIds.has(row.id),
            )}
            searchQuery={search}
            parentTitle={activeCategory.parentTitle}
            subParentTitle={activeCategory.subParentTitle}
            visibleRowIds={
              adminSearchIsActive(search)
                ? activeCategory.rows.filter((row) => !removedIds.has(row.id)).map((row) => row.id)
                : undefined
            }
            suggestedFamily={suggestedAdminFamily(
              [
                ...activeCategory.rows.filter((row) => !removedIds.has(row.id)).map((row) => row.article),
                ...articles
                  .filter(
                    (item) =>
                      item.categoryId === activeCategory.categoryId &&
                      adminPendingMatchesSearch(item, activeCategory, search),
                  )
                  .map((item) => item.article),
              ],
              [...new Set(baseline.filter((row) => row.categoryId === activeCategory.categoryId).map((row) => row.article))],
            )}
            pending={articles
              .filter((item) => item.categoryId === activeCategory.categoryId)
              .map((item) => ({ ...item, id: item.id ?? pendingOutillageId(item.article, item.reference) }))}
            pendingRemovals={removals.filter((item) => item.categoryId === activeCategory.categoryId)}
            drafts={drafts}
            dirtyIds={new Set(changes.map((entry) => entry.row.id))}
            description={descriptionDrafts[activeCategory.categoryId] ?? ""}
            descriptionError={descriptionEvaluations.get(activeCategory.categoryId)?.error ?? null}
            families={[...new Set(baseline.filter((row) => row.categoryId === activeCategory.categoryId).map((row) => row.article))]}
            order={dedicatedCategoryOrderKeys({
              order: productOrders[activeCategory.categoryId] ?? [],
              pendingIds: articles
                .filter((item) => item.categoryId === activeCategory.categoryId)
                .map((item) => item.id ?? pendingOutillageId(item.article, item.reference)),
              rowIds: baseline
                .filter((row) => row.categoryId === activeCategory.categoryId && !removedIds.has(row.id))
                .map((row) => row.id),
            })}
            photosFor={photosFor}
            onDescriptionChange={(value) => {
              setPublished(false);
              setError(null);
              setDescriptionDrafts((current) => ({ ...current, [activeCategory.categoryId]: value }));
            }}
            onChange={updateDraft}
            onPendingChange={(id, patch) => {
              setPublished(false);
              setError(null);
              const currentItem = articles.find(
                (item) => (item.id ?? pendingOutillageId(item.article, item.reference)) === id,
              );
              const nextPatch =
                patch.disponibilite !== undefined
                  ? { ...patch, disponibilite: normalizeAvailability(patch.disponibilite) }
                  : patch;
              if (currentItem && nextPatch.reference && nextPatch.reference !== currentItem.reference) {
                setImageOrders((orders) =>
                  movePendingGalleryOrders(
                    orders,
                    currentItem.categoryId,
                    currentItem.reference,
                    nextPatch.reference ?? currentItem.reference,
                  ),
                );
              }
              setArticles((current) =>
                current.map((item) => {
                  const itemId = item.id ?? pendingOutillageId(item.article, item.reference);
                  if (itemId !== id) return item;
                  return { ...item, ...nextPatch, id: itemId };
                }),
              );
            }}
            onMoveItem={(key, direction) => {
              if (adminSearchIsActive(search)) return;
              setPublished(false);
              setError(null);
              const pendingItems = articles
                .filter((item) => item.categoryId === activeCategory.categoryId)
                .map((item) => ({ ...item, id: item.id ?? pendingOutillageId(item.article, item.reference) }));
              const categoryRows = baseline.filter(
                (row) => row.categoryId === activeCategory.categoryId && !removedIds.has(row.id),
              );
              const familyOf = (itemKey: string) => {
                const pendingItem = pendingItems.find((item) => item.id === itemKey);
                if (pendingItem) return pendingItem.article;
                const row = categoryRows.find((item) => item.id === itemKey);
                if (!row) return "";
                return denominationOf(drafts[row.id]?.label ?? row.label, drafts[row.id]?.dimension ?? row.reference).text;
              };
              setProductOrders((current) => {
                const keys = dedicatedCategoryOrderKeys({
                  order: current[activeCategory.categoryId] ?? [],
                  pendingIds: pendingItems.map((item) => item.id),
                  rowIds: categoryRows.map((row) => row.id),
                });
                return {
                  ...current,
                  [activeCategory.categoryId]: moveItemInFamily(keys, familyOf, key, direction),
                };
              });
            }}
            onMoveFamily={(family, direction) => {
              if (adminSearchIsActive(search)) return;
              setPublished(false);
              setError(null);
              const pendingItems = articles
                .filter((item) => item.categoryId === activeCategory.categoryId)
                .map((item) => ({ ...item, id: item.id ?? pendingOutillageId(item.article, item.reference) }));
              const categoryRows = baseline.filter(
                (row) => row.categoryId === activeCategory.categoryId && !removedIds.has(row.id),
              );
              const familyOf = (itemKey: string) => {
                const pendingItem = pendingItems.find((item) => item.id === itemKey);
                if (pendingItem) return pendingItem.article;
                const row = categoryRows.find((item) => item.id === itemKey);
                if (!row) return "";
                return denominationOf(drafts[row.id]?.label ?? row.label, drafts[row.id]?.dimension ?? row.reference).text;
              };
              setProductOrders((current) => {
                const keys = dedicatedCategoryOrderKeys({
                  order: current[activeCategory.categoryId] ?? [],
                  pendingIds: pendingItems.map((item) => item.id),
                  rowIds: categoryRows.map((row) => row.id),
                });
                return {
                  ...current,
                  [activeCategory.categoryId]: moveFamilyOrder(keys, familyOf, family, direction),
                };
              });
            }}
            onAdd={(item) => {
              setPublished(false);
              setError(null);
              const galleryId = outillageGalleryId(activeCategory.categoryId, item.reference);
              setImageOrders((current) => ({ ...current, [galleryId]: current[galleryId] ?? [] }));
              setArticles((current) => [
                ...current,
                {
                  ...item,
                  categoryId: activeCategory.categoryId,
                  categoryTitle: activeCategory.title,
                },
              ]);
              setProductOrders((current) => ({
                ...current,
                [activeCategory.categoryId]: syncItemOrder(current[activeCategory.categoryId] ?? [], [
                  ...(current[activeCategory.categoryId] ?? []),
                  item.id,
                ]),
              }));
            }}
            onCancelPending={(id) => {
              const item = articles.find(
                (entry) => (entry.id ?? pendingOutillageId(entry.article, entry.reference)) === id,
              );
              if (item) {
                const galleryId = outillageGalleryId(item.categoryId, item.reference);
                setImageOrders((current) => {
                  const next = { ...current };
                  delete next[galleryId];
                  return next;
                });
              }
              setArticles((current) =>
                current.filter((entry) => (entry.id ?? pendingOutillageId(entry.article, entry.reference)) !== id),
              );
              if (item) {
                setProductOrders((current) => {
                  const nextKeys = (current[item.categoryId] ?? []).filter((key) => key !== id);
                  const saved = savedProductOrders[item.categoryId];
                  if (saved == null && nextKeys.length === 0) {
                    const next = { ...current };
                    delete next[item.categoryId];
                    return next;
                  }
                  return { ...current, [item.categoryId]: nextKeys };
                });
              }
            }}
            onRemoveRow={(row) => {
              setPublished(false);
              setError(null);
              setRemovals((current) =>
                current.some((item) => item.id === row.id)
                  ? current
                  : [
                      ...current,
                      {
                        id: row.id,
                        categoryId: row.categoryId,
                        categoryTitle: row.categoryTitle,
                        label: row.label,
                      },
                    ],
              );
            }}
            onUndoRemoval={(id) => setRemovals((current) => current.filter((item) => item.id !== id))}
            onAddPhoto={addPhoto}
            onMovePhoto={moveImage}
            onRemovePhoto={removePhoto}
            onAltPhoto={setPhotoAlt}
          />
        ) : (
          <CategoryTable
            title={activeCategory.title}
            categoryId={activeCategory.categoryId}
            format={activeCategory.format}
            subParentTitle={activeCategory.subParentTitle}
            rows={activeCategory.rows.filter((row) => !removedIds.has(row.id))}
            pendingRemovals={removals.filter((item) => item.categoryId === activeCategory.categoryId)}
            onRemoveRow={(row) => {
              setPublished(false);
              setError(null);
              setRemovals((current) =>
                current.some((item) => item.id === row.id)
                  ? current
                  : [
                      ...current,
                      {
                        id: row.id,
                        categoryId: row.categoryId,
                        categoryTitle: row.categoryTitle,
                        label: row.label,
                      },
                    ],
              );
            }}
            onUndoRemoval={(id) => setRemovals((current) => current.filter((item) => item.id !== id))}
            description={descriptionDrafts[activeCategory.categoryId] ?? ""}
            descriptionError={descriptionEvaluations.get(activeCategory.categoryId)?.error ?? null}
            onDescriptionChange={(value) => {
              setPublished(false);
              setError(null);
              setDescriptionDrafts((current) => ({ ...current, [activeCategory.categoryId]: value }));
            }}
            drafts={drafts}
            dirtyIds={new Set(changes.map((entry) => entry.row.id))}
            errors={evaluations}
            onChange={updateDraft}
            onDenomination={onDenomination}
            onDimension={onDimension}
            dimensionErrors={dimensionErrors}
            structuredPieces={dimensions}
            onCarton={(row, value) => updateDraft(row.id, { carton: value })}
            onStructuredQuantity={(productId, value) => {
              for (const article of dimensions) {
                for (const length of article.lengths) {
                  const diameter = length.diameters.find((item) => item.productId === productId);
                  if (!diameter) continue;
                  onPiecesInput(article.categoryId, article.article, length.key, diameter.key, value);
                  return;
                }
              }
            }}
            galleries={[
              ...data.galleries.filter((gallery) => gallery.categoryId === activeCategory.categoryId),
              ...articles
                .filter(
                  (item) =>
                    item.categoryId === activeCategory.categoryId &&
                    categoryUsesSelectionGalleries(item.categoryId),
                )
                .flatMap((item) => {
                  const id = selectionGalleryId(item.categoryId, item.reference);
                  if (data.galleries.some((gallery) => gallery.id === id)) return [];
                  return [
                    {
                      id,
                      categoryId: item.categoryId,
                      label: item.reference,
                      coverIndex: 0,
                      images: [],
                    } satisfies AdminGallery,
                  ];
                }),
            ]}
            photosFor={photosFor}
            onAddPhoto={addPhoto}
            onMovePhoto={moveImage}
            onRemovePhoto={removePhoto}
            onAltPhoto={setPhotoAlt}
            dimensionEditor={
              <DimensionEditor
                articles={dimensions.filter((item) => {
                  if (item.categoryId !== activeCategory.categoryId) return false;
                  if (!adminSearchIsActive(search)) return true;
                  const query = search.trim().toLowerCase();
                  return (
                    item.article.toLowerCase().includes(query) ||
                    item.lengths.some(
                      (length) =>
                        length.input.toLowerCase().includes(query) ||
                        length.committed.toLowerCase().includes(query) ||
                        length.diameters.some(
                          (diameter) =>
                            diameter.input.toLowerCase().includes(query) || diameter.committed.toLowerCase().includes(query),
                        ),
                    )
                  );
                })}
                onLengthInput={onLengthInput}
                onDiameterInput={onDiameterInput}
                onPiecesInput={onPiecesInput}
                onAddDiameter={onAddDiameter}
                onRemoveDiameter={onRemoveDiameter}
                onAddLength={onAddLength}
                onRemoveLength={onRemoveLength}
              />
            }
            addition={
              dimensions.some(
                (item) => item.categoryId === activeCategory.categoryId && item.lengths.length > 0,
              )
                ? undefined
                : {
              pending: articles.filter((item) => item.categoryId === activeCategory.categoryId),
              taken: baseline
                .filter((row) => row.categoryId === activeCategory.categoryId)
                .map((row) => ({
                  article: row.article,
                  reference: drafts[row.id]?.dimension ?? row.reference,
                })),
              templates: baseline
                .filter((row) => row.categoryId === activeCategory.categoryId)
                .map((row) => ({ article: row.article, truckEnabled: row.truckEnabled })),
              suggestedArticle: activeCategory.rows.at(-1)?.article ?? "",
              referencePlaceholder: activeCategory.rows.at(-1)?.reference || "Référence",
              rollLength: activeCategory.format === "grillage",
              onAdd: (item) => {
                setPublished(false);
                setError(null);
                if (categoryUsesSelectionGalleries(activeCategory.categoryId)) {
                  registerSelectionGallery(activeCategory.categoryId, item.reference);
                  const galleryId = selectionGalleryId(activeCategory.categoryId, item.reference);
                  setImageOrders((current) => ({ ...current, [galleryId]: current[galleryId] ?? [] }));
                }
                setArticles((current) => [
                  ...current,
                  {
                    ...item,
                    categoryId: activeCategory.categoryId,
                    categoryTitle: activeCategory.title,
                  },
                ]);
              },
              onRemove: (article, reference) => {
                if (categoryUsesSelectionGalleries(activeCategory.categoryId)) {
                  const galleryId = selectionGalleryId(activeCategory.categoryId, reference);
                  const known = data.galleries.some((gallery) => gallery.id === galleryId);
                  if (!known) {
                    setImageOrders((current) => {
                      const next = { ...current };
                      delete next[galleryId];
                      return next;
                    });
                  }
                }
                setArticles((current) =>
                  current.filter(
                    (item) =>
                      item.categoryId !== activeCategory.categoryId ||
                      !sameArticleIdentity(item.article, article) ||
                      !sameArticleIdentity(item.reference, reference),
                  ),
                );
              },
            }}
          />
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-sand-300 bg-sand/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <p className={blocked ? "text-sm text-terracotta" : "text-sm text-forest-dark"}>
            {blocked
              ? blockMessage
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
                ? "Le site, la page d’accueil, les pages Pose et Matériel et les devis reprendront ces textes, photos, dimensions, quantités et prix après le prochain déploiement."
                : "La publication n’est pas encore configurée. Ces modifications ne seront pas enregistrées."}
            </Dialog.Description>
            <ul className="mt-4 space-y-3">
              {carouselDirty && (
                <li className="rounded-lg bg-white px-3 py-2 text-sm">
                  <p className="font-medium text-forest-dark">Page d’accueil</p>
                  <p className="text-bark-muted">Photos du carrousel modifiées</p>
                </li>
              )}
              {pagesDirty && (
                <li className="rounded-lg bg-white px-3 py-2 text-sm">
                  <p className="font-medium text-forest-dark">Pose et matériel</p>
                  <p className="text-bark-muted">Textes, points, ordre, visibilité des fiches ou galerie modifiés</p>
                </li>
              )}
              {equestreDirty && (
                <li className="rounded-lg bg-white px-3 py-2 text-sm">
                  <p className="font-medium text-forest-dark">Clôtures équestres</p>
                  <p className="text-bark-muted">Essences, traitements, poteaux, lisses ou rangs modifiés</p>
                </li>
              )}
              {imageEdits.map((edit) => (
                <li key={edit.id} className="rounded-lg bg-white px-3 py-2 text-sm">
                  <p className="font-medium text-forest-dark">
                    {edit.id.startsWith("famille::")
                      ? `Photo de famille — ${edit.label}`
                      : `Photos${edit.label !== "Photos" ? ` — ${edit.label}` : ""}`}
                  </p>
                  <p className="text-bark-muted">Photos ou légendes modifiées</p>
                </li>
              ))}
              {removals.map((item) => (
                <li key={item.id} className="rounded-lg bg-white px-3 py-2 text-sm">
                  <p className="font-medium text-forest-dark">Retrait — {item.categoryTitle}</p>
                  <p className="text-bark-muted">{item.label}</p>
                </li>
              ))}
              {articles.map((item) => (
                <li key={`${item.categoryId}-${item.article}-${item.reference}`} className="rounded-lg bg-white px-3 py-2 text-sm">
                  <p className="font-medium text-forest-dark">Nouvel article — {item.categoryTitle}</p>
                  <p className="text-bark-muted">
                    {item.article} — {item.reference} · {formatPrice(item.prixUnitaireHTVA)} HTVA
                    {item.prixCamionCompletHTVA != null ? ` · camion ${formatPrice(item.prixCamionCompletHTVA)}` : ""}
                    {item.metres ? ` · ${item.metres}` : ""}
                  </p>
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
                    {change.reference != null && change.reference !== row.reference && (
                      <>
                        {adminIdentityFieldLabel(row.format, [row.reference, row.taille ?? ""])} :{" "}
                        {displayAdminIdentity(row.reference, row.taille) || "—"} → {change.reference}
                        <br />
                      </>
                    )}
                    {change.piecesPerPalette != null && (
                      <>
                        Palette : {row.piecesPerPalette} → {change.piecesPerPalette} pièces
                        <br />
                      </>
                    )}
                    {change.quantitePack != null && (
                      <>
                        Sachet : {row.quantitePack} → {change.quantitePack} pièces
                        <br />
                      </>
                    )}
                    {change.quantiteCarton != null && (
                      <>
                        Carton : {row.quantiteCarton} → {change.quantiteCarton} pièces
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
                    {change.disponibilite !== undefined && (
                      <>
                        <br />
                        Disponibilité : {row.disponibilite || "Non indiqué"} → {change.disponibilite || "Non indiqué"}
                      </>
                    )}
                  </p>
                </li>
              ))}
            </ul>
            {error && (
              <p role="alert" className="mt-4 text-sm text-terracotta">
                {error}
              </p>
            )}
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

function insertByDefaultOrder<T extends { id: string }>(items: T[], item: T, defaults: string[]): T[] {
  const defaultIndex = defaults.indexOf(item.id);
  if (defaultIndex < 0) return [...items, item];
  const later = items.findIndex((entry) => defaults.indexOf(entry.id) > defaultIndex);
  const next = [...items];
  next.splice(later === -1 ? next.length : later, 0, item);
  return next;
}

function materielSubsectionGalleryIds(groups: MaterielGroup[]): string[] {
  return groups.flatMap((group) =>
    [...group.subsections, ...(group.hiddenSubsections ?? [])].map((item) =>
      materielGalleryId(materielSubsectionGalleryKey(item.id)),
    ),
  );
}

function galleryForKeys(categoryId: string, keys: string[], galleries: AdminGallery[]): AdminGallery | undefined {
  for (const key of keys) {
    const gallery = galleries.find((item) => item.id === selectionGalleryId(categoryId, key));
    if (gallery) return gallery;
  }
  return undefined;
}

function CategoryTable({
  title,
  categoryId,
  format,
  subParentTitle,
  rows,
  pendingRemovals,
  onRemoveRow,
  onUndoRemoval,
  description,
  descriptionError,
  onDescriptionChange,
  drafts,
  dirtyIds,
  errors,
  onChange,
  onDenomination,
  onDimension,
  dimensionErrors,
  structuredPieces,
  onCarton,
  onStructuredQuantity,
  dimensionEditor,
  addition,
  galleries,
  photosFor,
  onAddPhoto,
  onMovePhoto,
  onRemovePhoto,
  onAltPhoto,
}: {
  title: string;
  categoryId: string;
  format: string;
  subParentTitle: string | null;
  rows: AdminRow[];
  pendingRemovals: { id: string; label: string }[];
  onRemoveRow: (row: AdminRow) => void;
  onUndoRemoval: (id: string) => void;
  description: string;
  descriptionError: string | null;
  onDescriptionChange: (value: string) => void;
  drafts: Record<string, PriceDraft>;
  dirtyIds: Set<string>;
  errors: Map<string, { error: string | null; labelError: string | null; unitError: string | null; truckError: string | null }>;
  onChange: (id: string, patch: Partial<PriceDraft>) => void;
  onDenomination: (row: AdminRow, value: string) => void;
  onDimension: (row: AdminRow, value: string) => void;
  dimensionErrors: Record<string, string | null>;
  structuredPieces: ArticleDimensionDraft[];
  onCarton: (row: AdminRow, value: string) => void;
  onStructuredQuantity: (productId: string, value: string) => void;
  dimensionEditor?: ReactNode;
  addition?: {
    pending: ArticleDraft[];
    taken: { article: string; reference: string }[];
    templates: { article: string; truckEnabled: boolean }[];
    suggestedArticle: string;
    referencePlaceholder: string;
    rollLength: boolean;
    onAdd: (item: ArticleDraft) => void;
    onRemove: (article: string, reference: string) => void;
  };
  galleries: AdminGallery[];
  photosFor: (galleryId: string) => AdminPhoto[];
  onAddPhoto: (galleryId: string, file: File) => void;
  onMovePhoto: (galleryId: string, index: number, direction: -1 | 1) => void;
  onRemovePhoto: (galleryId: string, src: string) => void;
  onAltPhoto: (galleryId: string, src: string, alt: string) => void;
}) {
  const pending = addition?.pending ?? [];
  const showTruck = rows.some((row) => row.truckEnabled);
  const identityLabel = adminIdentityFieldLabel(format, [
    ...rows.map((row) => displayAdminIdentity(drafts[row.id]?.dimension ?? row.reference, row.taille)),
    ...pending.map((item) => item.reference),
  ]);
  const matchCounts = new Map<string, number>();
  const rowGalleries = new Map<string, AdminGallery>();
  const pendingGalleries = new Map<string, AdminGallery>();
  for (const row of rows) {
    const gallery = galleryForKeys(categoryId, rowSelectionGalleryKeys(row), galleries);
    if (!gallery) continue;
    matchCounts.set(gallery.id, (matchCounts.get(gallery.id) ?? 0) + 1);
    rowGalleries.set(row.id, gallery);
  }
  for (const item of pending) {
    const gallery = galleries.find((entry) => entry.id === selectionGalleryId(categoryId, item.reference));
    if (!gallery) continue;
    matchCounts.set(gallery.id, (matchCounts.get(gallery.id) ?? 0) + 1);
    pendingGalleries.set(`${item.article}\u0000${item.reference}`, gallery);
  }
  const attachedGalleryIds = new Set(
    [...rowGalleries.values(), ...pendingGalleries.values()]
      .filter((gallery) => matchCounts.get(gallery.id) === 1)
      .map((gallery) => gallery.id),
  );
  const leftoverGalleries = galleries.filter((gallery) => !attachedGalleryIds.has(gallery.id));
  const columnCount = showTruck ? 4 : 3;
  const selectionGalleries = categoryUsesSelectionGalleries(categoryId);

  function attachedGallery(gallery: AdminGallery | undefined): AdminGallery | undefined {
    if (!gallery || matchCounts.get(gallery.id) !== 1) return undefined;
    return gallery;
  }

  function photoEditor(gallery: AdminGallery) {
    return (
      <PhotoGalleryEditor
        galleries={[{ ...gallery, label: "Photos" }]}
        photos={{ [gallery.id]: photosFor(gallery.id) }}
        onMove={onMovePhoto}
        onRemove={onRemovePhoto}
        onAdd={onAddPhoto}
        onAlt={onAltPhoto}
      />
    );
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
        <p className="mt-1 text-xs text-bark-muted">
          Une ligne devient une information sur le site.
        </p>
        {descriptionError && <p className="mt-1 text-xs text-terracotta">{descriptionError}</p>}
      </div>
      {addition && (
        <ArticleAdder
          key={categoryId}
          pending={addition.pending}
          taken={addition.taken}
          templates={addition.templates}
          suggestedArticle={addition.suggestedArticle}
          referencePlaceholder={addition.referencePlaceholder}
          rollLength={addition.rollLength}
          onAdd={addition.onAdd}
          onRemove={addition.onRemove}
          showPendingList={false}
        />
      )}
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
      {leftoverGalleries.length > 0 && (
        <div className="mt-6">
          <h3 className="font-display text-lg font-semibold text-forest-dark">
            {leftoverGalleries.length === 1 && leftoverGalleries[0]?.id === categoryId
              ? `Photos de la gamme ${title}`
              : `Photos de ${title}`}
          </h3>
          <p className="mt-1 text-xs text-bark-muted">
            {leftoverGalleries.length === 1 && leftoverGalleries[0]?.id === categoryId
              ? `Ces photos appartiennent à la gamme ${title}.`
              : `Ces photos appartiennent aux articles ou options de la gamme ${title}.`}
          </p>
          <div className="mt-3">
            <PhotoGalleryEditor
              galleries={leftoverGalleries}
              photos={Object.fromEntries(leftoverGalleries.map((gallery) => [gallery.id, photosFor(gallery.id)]))}
              onMove={onMovePhoto}
              onRemove={onRemovePhoto}
              onAdd={onAddPhoto}
              onAlt={onAltPhoto}
            />
          </div>
        </div>
      )}
      {dimensionEditor}
      {rows.length === 0 ? (
        <p className="mt-4 rounded-lg bg-sand-200 px-4 py-3 text-sm text-forest-dark">
          Les prix de {adminCategoryOptionLabel({ title, subParentTitle })} ne sont pas encore dans le
          catalogue. Cette gamme n’a pas d’article à modifier ici.
        </p>
      ) : (
        <>
      <p className="mt-4 text-sm text-bark-muted">
        Pour chaque article, vous pouvez modifier la dénomination, la {identityLabel.toLowerCase()}, le prix
        et la disponibilité. Un nouvel article apparaît dans la liste avant publication ; Annuler le retire.
        Masqué le retire du site et des devis. Retirer du catalogue le supprime.
      </p>
      <div className="mt-3 overflow-x-auto rounded-xl border border-sand-300 bg-white">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <caption className="sr-only">Intitulés et prix de {title}</caption>
          <thead className="bg-sand-200/70 text-forest-dark">
            <tr>
              <th className="px-3 py-2 font-medium">Article</th>
              <th className="px-3 py-2 font-medium">Prix HTVA</th>
              {showTruck && <th className="px-3 py-2 font-medium">Prix camion HTVA</th>}
              <th className="px-3 py-2 font-medium">Prix client</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const draft = drafts[row.id] ?? initialDraft(row);
              const fieldErrors = errors.get(row.id);
              const onRequest = draft.mode !== "amount";
              const storedDimension = draft.dimension ?? row.reference;
              const showingTaille = adminShowsFallbackTaille(row.reference, row.taille);
              const dimension = showingTaille ? storedDimension : displayAdminIdentity(storedDimension, row.taille);
              const name =
                row.format === "equestre"
                  ? { text: equestreDenominationOf(draft.label, row.article), tied: false }
                  : denominationOf(draft.label, storedDimension);
              const detailsLine = equestreDetailsLine(row);
              const rowGallery = attachedGallery(rowGalleries.get(row.id));
              const located = structuredPieces
                .flatMap((article) => article.lengths)
                .flatMap((length) => length.diameters.map((diameter) => ({ length, diameter })))
                .find((item) => item.diameter.productId === row.id);
              const numericPalette = row.piecesPerPalette != null && /^\d+$/.test(row.piecesPerPalette.trim());
              const numericPack = row.quantitePack != null && /^\d+$/.test(row.quantitePack.trim());
              const quantityLabel = located || numericPalette
                ? "Pièces par palette"
                : numericPack
                  ? "Pièces par sachet"
                  : null;
              const quantityValue = located
                ? located.diameter.pieces
                : (draft.quantity ?? row.piecesPerPalette ?? row.quantitePack ?? "");
              const dimensionError = dimensionErrors[row.id] || located?.diameter.error || located?.length.error;
              return (
                <Fragment key={row.id}>
                <tr
                  className={cn("border-t border-sand-300", dirtyIds.has(row.id) && "bg-terracotta/10")}
                >
                  <td className="min-w-64 px-3 py-3 align-top">
                    <label className="block text-xs font-medium text-forest-dark" htmlFor={`label-${row.id}`}>
                      Dénomination
                      <input
                        id={`label-${row.id}`}
                        autoComplete="off"
                        value={name.text}
                        onChange={(event) => onDenomination(row, event.target.value)}
                        className={cn(fieldClass, "mt-1 min-w-56", fieldErrors?.labelError && "border-terracotta")}
                      />
                    </label>
                    {fieldErrors?.labelError && (
                      <p className="mt-1 text-xs text-terracotta">{fieldErrors.labelError}</p>
                    )}
                    {detailsLine && <p className="mt-2 text-xs text-bark-muted">{detailsLine}</p>}
                    <button
                      type="button"
                      onClick={() => onRemoveRow(row)}
                      className="mt-3 text-sm font-medium text-terracotta hover:underline"
                    >
                      Retirer du catalogue
                    </button>
                    {showingTaille && (
                      <>
                        <label className="mt-2 block text-xs font-medium text-forest-dark" htmlFor={`taille-${row.id}`}>
                          Dimension
                          <input
                            id={`taille-${row.id}`}
                            autoComplete="off"
                            readOnly
                            value={row.taille ?? ""}
                            className={cn(fieldClass, "mt-1")}
                          />
                        </label>
                        <p className="mt-1 text-xs text-bark-muted">
                          Taille indiquée sur la fiche. La référence catalogue reste vide.
                        </p>
                      </>
                    )}
                    <label className="mt-2 block text-xs font-medium text-forest-dark" htmlFor={`dimension-${row.id}`}>
                      {showingTaille ? "Référence" : identityLabel}
                      <input
                        id={`dimension-${row.id}`}
                        autoComplete="off"
                        value={dimension}
                        onChange={(event) => onDimension(row, event.target.value)}
                        className={cn(fieldClass, "mt-1", dimensionError && "border-terracotta")}
                      />
                    </label>
                    {dimensionError && <p className="mt-1 text-xs text-terracotta">{dimensionError}</p>}
                    {quantityLabel && located && (
                      <label className="mt-2 block text-xs font-medium text-forest-dark" htmlFor={`qty-${row.id}`}>
                        {quantityLabel}
                        <input
                          id={`qty-${row.id}`}
                          inputMode="numeric"
                          autoComplete="off"
                          value={quantityValue}
                          onChange={(event) => onStructuredQuantity(row.id, event.target.value)}
                          className={fieldClass + " mt-1"}
                        />
                      </label>
                    )}
                    {quantityLabel && !located && (
                      <label className="mt-2 block text-xs font-medium text-forest-dark" htmlFor={`qty-${row.id}`}>
                        {quantityLabel}
                        <input
                          id={`qty-${row.id}`}
                          inputMode="numeric"
                          autoComplete="off"
                          value={quantityValue}
                          onChange={(event) => onChange(row.id, { quantity: event.target.value })}
                          className={cn(fieldClass, "mt-1", fieldErrors?.error && "border-terracotta")}
                        />
                      </label>
                    )}
                    {row.quantiteCarton != null && (
                      <label className="mt-2 block text-xs font-medium text-forest-dark" htmlFor={`carton-${row.id}`}>
                        Pièces par carton
                        <input
                          id={`carton-${row.id}`}
                          inputMode="numeric"
                          autoComplete="off"
                          value={draft.carton ?? row.quantiteCarton}
                          onChange={(event) => onCarton(row, event.target.value)}
                          className={fieldClass + " mt-1"}
                        />
                      </label>
                    )}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <label className="sr-only" htmlFor={`price-mode-${row.id}`}>
                      Type de prix de {row.label}
                    </label>
                    <select
                      id={`price-mode-${row.id}`}
                      value={onRequest ? draft.mode : "amount"}
                      onChange={(event) =>
                        onChange(row.id, {
                          mode: event.target.value === "amount" ? "amount" : (event.target.value as PriceLabel),
                        })
                      }
                      className={fieldClass}
                    >
                      <option value="amount">Indiquer un prix</option>
                      <option value="Sur demande">Sur demande</option>
                      <option value="À convenir">À convenir</option>
                    </select>
                    {onRequest ? (
                      <p className="mt-2 text-xs text-bark-muted">Le client verra « {draft.mode} ».</p>
                    ) : (
                      <>
                        <label className="sr-only" htmlFor={`price-${row.id}`}>
                          Prix unitaire de {row.label}
                        </label>
                        <input
                          id={`price-${row.id}`}
                          inputMode="decimal"
                          autoComplete="off"
                          value={draft.amount}
                          onChange={(event) => onChange(row.id, { amount: event.target.value, mode: "amount" })}
                          placeholder="5,29"
                          className={cn(fieldClass, "mt-2", fieldErrors?.unitError && "border-terracotta")}
                        />
                        {fieldErrors?.unitError && (
                          <p className="mt-1 text-xs text-terracotta">{fieldErrors.unitError}</p>
                        )}
                      </>
                    )}
                    <label className="mt-3 block text-xs font-medium text-forest-dark" htmlFor={`availability-${row.id}`}>
                      Disponibilité
                      <select
                        id={`availability-${row.id}`}
                        value={draft.availability ?? ""}
                        onChange={(event) => onChange(row.id, { availability: event.target.value })}
                        className={cn(fieldClass, "mt-1")}
                      >
                        <option value="">Non indiqué</option>
                        {AVAILABILITY_VALUES.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    </label>
                  </td>
                  {showTruck && (
                    <td className="px-3 py-3 align-top">
                      {row.truckEnabled && !onRequest ? (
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
                  <td className="px-3 py-3 align-top text-forest-dark">{previewCustomer(row, draft, quantityValue)}</td>
                </tr>
                {rowGallery && (
                  <tr className="border-t border-sand-200 bg-sand-200/30">
                    <td className="px-3 py-3" colSpan={columnCount}>
                      <p className="mb-2 text-xs font-medium text-forest-dark">Photos de cet article</p>
                      {photoEditor(rowGallery)}
                    </td>
                  </tr>
                )}
                </Fragment>
              );
            })}
            {pending.map((item) => {
              const pendingKey = `${item.article}\u0000${item.reference}`;
              const pendingGallery = attachedGallery(pendingGalleries.get(pendingKey));
              return (
                <Fragment key={`pending-${pendingKey}`}>
                  <tr className="border-t border-sand-300 bg-forest/5">
                    <td className="min-w-64 px-3 py-3 align-top">
                      <p className="text-xs font-medium text-forest-dark">Nouvel article, pas encore publié</p>
                      <p className="mt-1 text-sm text-forest-dark">{item.article}</p>
                      <p className="mt-2 text-xs font-medium text-forest-dark">{identityLabel}</p>
                      <p className="mt-1 text-sm text-forest-dark">{item.reference}</p>
                      {item.metres ? <p className="mt-1 text-xs text-bark-muted">{item.metres}</p> : null}
                      <button
                        type="button"
                        onClick={() => addition?.onRemove(item.article, item.reference)}
                        className="mt-3 text-sm font-medium text-terracotta hover:underline"
                      >
                        Annuler
                      </button>
                    </td>
                    <td className="px-3 py-3 align-top text-forest-dark">{formatPrice(item.prixUnitaireHTVA)}</td>
                    {showTruck && (
                      <td className="px-3 py-3 align-top text-forest-dark">
                        {item.prixCamionCompletHTVA != null ? formatPrice(item.prixCamionCompletHTVA) : "—"}
                      </td>
                    )}
                    <td className="px-3 py-3 align-top text-bark-muted">Visible après publication</td>
                  </tr>
                  <tr className="border-t border-sand-200 bg-sand-200/30">
                    <td className="px-3 py-3" colSpan={columnCount}>
                      {pendingGallery ? (
                        <>
                          <p className="mb-2 text-xs font-medium text-forest-dark">Photos de cet article</p>
                          {photoEditor(pendingGallery)}
                        </>
                      ) : selectionGalleries ? (
                        <p className="text-sm text-bark-muted">Aucune photo pour cet article. Ajoutez-en après publication si besoin.</p>
                      ) : (
                        <p className="text-sm text-bark-muted">
                          Les photos de cet article pourront être ajoutées après la publication. Les photos de la
                          gamme restent celles déjà présentes.
                        </p>
                      )}
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
        </>
      )}
    </section>
  );
}
