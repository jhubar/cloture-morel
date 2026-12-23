"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Check, Info, Lock, Plus } from "lucide-react";
import type { Category, Product } from "@/lib/types";
import {
  findMatchingVariant,
  getAvailableValues,
  getVariantAxesForGroup,
  groupCategoryProducts,
  type ProductGroup,
} from "@/lib/product-variants";
import {
  RAIL_COUNT_CHOICES,
  getRailMaxLengthCm,
  estimateFence,
  getEquestreEssences,
  getEssence,
  getTreatments,
  getSelectableRailOptions,
  getPostOptions,
  getRailOptions,
  getRailCounts,
  isEssenceAvailable,
  resolvePostCategory,
  type HeadStyleRule,
  resolveRailCategory,
  type EquestreBuildResult,
  type EssenceConfig,
  type PartOption,
} from "@/lib/equestre-builder";
import { equestrePostKey, equestreRailKey, readEquestreFile } from "@/lib/equestre-config";
import { equestreOptionPhoto, type EquestreOptionPhoto } from "@/lib/equestre-photos";
import { getCategoryImages } from "@/lib/assets";
import {
  buildVariantSummary,
} from "@/lib/installation-project";
import { OptionPicker } from "@/components/catalog/OptionPicker";
import { useCartStore } from "@/lib/cart-store";
import { cn } from "@/lib/utils";

function parseDimensionCm(value: string): number {
  const match = value.match(/(\d+)/);
  return match ? Number.parseInt(match[1], 10) : 0;
}

function filterDimensionOptions(options: string[], maxCm?: number): string[] {
  if (maxCm == null) return options;
  return options.filter((opt) => parseDimensionCm(opt) <= maxCm);
}

/** Self-contained variant option picker reporting its resolved product upward. */
function VariantPicker({
  category,
  group,
  onResolve,
  labelOverrides,
  maxDimensionCm,
}: {
  category: Category;
  group: ProductGroup;
  onResolve: (product: Product | null, summary: string) => void;
  /** Override axis labels by key (e.g. rail "dimension" → "Longueur"). */
  labelOverrides?: Record<string, string>;
  /** Cap rail length options (sans mortaise → 600 cm, avec mortaises → 500 cm). */
  maxDimensionCm?: number;
}) {
  const format = category.format;
  const axes = useMemo(
    () => getVariantAxesForGroup(group.variants, format),
    [group, format],
  );

  const axisOptions = useCallback(
    (axisKey: string, sel: Partial<Record<string, string>>) => {
      const raw = getAvailableValues(group.variants, axisKey, sel, format);
      return axisKey === "dimension"
        ? filterDimensionOptions(raw, maxDimensionCm)
        : raw;
    },
    [group, format, maxDimensionCm],
  );

  const buildSelection = useCallback(() => {
    const sel: Record<string, string> = {};
    for (const axis of axes) {
      const av = axisOptions(axis.key, sel);
      if (av[0]) sel[axis.key] = av[0];
    }
    return sel;
  }, [axes, axisOptions]);

  const [selection, setSelection] = useState<Record<string, string>>(buildSelection);

  useEffect(() => {
    setSelection(buildSelection());
  }, [buildSelection]);

  const product = useMemo(
    () =>
      findMatchingVariant(group.variants, selection, format) ??
      group.variants[0] ??
      null,
    [group, selection, format],
  );

  useEffect(() => {
    onResolve(product, buildVariantSummary(category, group, selection));
  }, [product, selection, category, group, onResolve]);

  const handleChange = (key: string, value: string) => {
    const next = { ...selection, [key]: value };
    const axisIndex = axes.findIndex((a) => a.key === key);
    for (let i = axisIndex + 1; i < axes.length; i += 1) {
      const axis = axes[i];
      const available = axisOptions(axis.key, next);
      if (!available.includes(next[axis.key] ?? "")) {
        next[axis.key] = available[0] ?? "";
      }
    }
    setSelection(next);
  };

  if (axes.length === 0) return null;

  return (
    <div className={cn("grid gap-4", axes.length > 2 ? "sm:grid-cols-2" : "grid-cols-1")}>
      {axes.map((axis) => (
        <OptionPicker
          key={`${group.article}-${axis.key}`}
          label={labelOverrides?.[axis.key] ?? axis.label}
          name={`equestre-${category.id}-${axis.key}`}
          value={selection[axis.key] ?? null}
          options={axisOptions(axis.key, selection)}
          onChange={(value) => handleChange(axis.key, value)}
        />
      ))}
    </div>
  );
}

function ChoicePhoto({ photo }: { photo: EquestreOptionPhoto }) {
  return (
    <figure className="w-full max-w-[18rem] overflow-hidden rounded-card border border-sand-300 bg-sand-50">
      <div className="relative aspect-[4/3] w-full">
        <Image
          src={photo.src}
          alt={photo.alt}
          fill
          className="object-cover"
          sizes="(max-width: 640px) 100vw, 288px"
        />
      </div>
      <figcaption className="border-t border-sand-200 px-3 py-2 text-xs text-bark-muted">{photo.alt}</figcaption>
    </figure>
  );
}

const POST_POINTE = "Avec pointes";
const MORTAISE_COUNT_OPTIONS = ["2", "3"];
const MORTAISE_MODE_OPTIONS = ["Sans mortaise", "Avec mortaises"];
// Core (price-defining) post axes resolved from real references, in order.
const POST_CORE_AXES = ["tete", "section", "dimension"] as const;

export interface PostResolve {
  product: Product | null;
  summary: string;
  mortiseCount: number | null;
  /** True when the chosen tête × mortaises combo has no priced SKU yet. */
  priceTBD: boolean;
}

/**
 * Dedicated post configurator: tête, section, longueur come from real
 * references (cascaded). Mortaises are configurable; pointes are always
 * présentes. Combos without a priced reference resolve to the nearest base
 * variant and flag `priceTBD` so the UI can show "tarif à confirmer".
 */
function PostConfigurator({
  category,
  group,
  onResolve,
  mortaiseCountOptions = MORTAISE_COUNT_OPTIONS,
  mortisePostsOnly = false,
  mortisedConstraints,
  headStyleRules,
  dimensionByMortiseCount,
  usesPiquetDimensions = false,
  photoForHead,
}: {
  category: Category;
  group: ProductGroup;
  onResolve: (payload: PostResolve) => void;
  mortaiseCountOptions?: string[];
  mortisePostsOnly?: boolean;
  mortisedConstraints?: { tete?: string; section?: string };
  headStyleRules?: { options: HeadStyleRule[] };
  dimensionByMortiseCount?: Record<string, string>;
  usesPiquetDimensions?: boolean;
  photoForHead?: (label: string) => EquestreOptionPhoto | null;
}) {
  const format = category.format;
  const variants = group.variants;

  const headStyleOptions = headStyleRules?.options ?? [];
  const [headStyleId, setHeadStyleId] = useState(headStyleOptions[0]?.id ?? "");
  const selectedHeadStyle = useMemo(
    () => headStyleOptions.find((o) => o.id === headStyleId) ?? headStyleOptions[0],
    [headStyleOptions, headStyleId],
  );

  const requiresMortises = Boolean(selectedHeadStyle?.requiresMortises);
  const sansMortaiseOnly = Boolean(selectedHeadStyle?.sansMortaiseOnly);
  const effectiveMortisePostsOnly = mortisePostsOnly || requiresMortises;
  const effectiveMortaiseCountOptions =
    selectedHeadStyle?.mortaiseCountOptions ?? mortaiseCountOptions;
  const effectiveMortisedConstraints = useMemo(() => {
    if (requiresMortises && selectedHeadStyle?.mortisedConstraints) {
      return selectedHeadStyle.mortisedConstraints;
    }
    return mortisedConstraints;
  }, [requiresMortises, selectedHeadStyle, mortisedConstraints]);

  const [mortaiseMode, setMortaiseMode] = useState(
    effectiveMortisePostsOnly ? "Avec mortaises" : "Sans mortaise",
  );
  const [mortaiseCount, setMortaiseCount] = useState(
    effectiveMortaiseCountOptions[0] ?? "2",
  );

  useEffect(() => {
    if (requiresMortises) setMortaiseMode("Avec mortaises");
    else if (sansMortaiseOnly) setMortaiseMode("Sans mortaise");
    setMortaiseCount(effectiveMortaiseCountOptions[0] ?? "2");
  }, [headStyleId, requiresMortises, sansMortaiseOnly, effectiveMortaiseCountOptions]);

  const mortaise = mortaiseMode === "Sans mortaise" ? "Sans" : mortaiseCount;
  const isMortised = mortaise !== "Sans";

  const effectiveDimensionConstraint = useMemo(() => {
    if (!isMortised) return undefined;
    return (
      selectedHeadStyle?.dimensionByMortiseCount?.[mortaiseCount] ??
      dimensionByMortiseCount?.[mortaiseCount]
    );
  }, [isMortised, selectedHeadStyle, mortaiseCount, dimensionByMortiseCount]);

  const activeVariants = useMemo(() => {
    let pool = variants;
    if (selectedHeadStyle) {
      pool = pool.filter((v) => v.details?.tete === selectedHeadStyle.tete);
    }
    if (!isMortised) {
      return pool.filter((v) => v.details?.mortaises === "Sans");
    }
    return pool.filter((v) => v.details?.mortaises === mortaise);
  }, [variants, selectedHeadStyle, mortaise, isMortised]);

  const variantPool = activeVariants.length > 0 ? activeVariants : variants;

  const buildCore = useCallback(() => {
    const s: Record<string, string> = {};
    for (const key of POST_CORE_AXES) {
      const av = getAvailableValues(variantPool, key, s, format);
      if (av[0]) s[key] = av[0];
    }
    if (isMortised && effectiveMortisedConstraints) {
      if (effectiveMortisedConstraints.tete) s.tete = effectiveMortisedConstraints.tete;
      if (effectiveMortisedConstraints.section) s.section = effectiveMortisedConstraints.section;
    }
    if (effectiveDimensionConstraint) s.dimension = effectiveDimensionConstraint;
    return s;
  }, [variantPool, format, isMortised, effectiveMortisedConstraints, effectiveDimensionConstraint]);

  const [core, setCore] = useState<Record<string, string>>(buildCore);

  useEffect(() => {
    setCore(buildCore());
  }, [buildCore]);

  const effectiveCore = useMemo(() => {
    const locked = {
      ...(isMortised && effectiveMortisedConstraints?.tete
        ? { tete: effectiveMortisedConstraints.tete }
        : {}),
      ...(isMortised && effectiveMortisedConstraints?.section
        ? { section: effectiveMortisedConstraints.section }
        : {}),
      ...(effectiveDimensionConstraint ? { dimension: effectiveDimensionConstraint } : {}),
    };
    return Object.keys(locked).length > 0 ? { ...core, ...locked } : core;
  }, [core, isMortised, effectiveMortisedConstraints, effectiveDimensionConstraint]);

  const handleCore = (key: string, value: string) => {
    if (
      isMortised &&
      effectiveMortisedConstraints &&
      key in effectiveMortisedConstraints &&
      effectiveMortisedConstraints[key as keyof typeof effectiveMortisedConstraints]
    ) {
      return;
    }
    if (key === "dimension" && effectiveDimensionConstraint) return;
    const next = { ...core, [key]: value };
    const idx = POST_CORE_AXES.indexOf(key as (typeof POST_CORE_AXES)[number]);
    for (let i = idx + 1; i < POST_CORE_AXES.length; i += 1) {
      const axis = POST_CORE_AXES[i];
      const av = getAvailableValues(variantPool, axis, next, format);
      if (!av.includes(next[axis] ?? "")) next[axis] = av[0] ?? "";
    }
    setCore(next);
  };

  const base = useMemo(
    () => findMatchingVariant(variantPool, effectiveCore, format) ?? variantPool[0] ?? null,
    [variantPool, effectiveCore, format],
  );
  const exact = useMemo(
    () =>
      findMatchingVariant(
        variantPool,
        { ...effectiveCore, mortaises: mortaise, info: POST_POINTE },
        format,
      ),
    [variantPool, effectiveCore, mortaise, format],
  );

  const product = exact ?? base;
  const priceTBD = !exact || Boolean(product?.id.startsWith("equestre-"));
  const mortiseCount = mortaise === "Sans" ? null : Number(mortaise);

  const summary = useMemo(
    () =>
      [
        selectedHeadStyle?.label ?? effectiveCore.tete,
        effectiveCore.section,
        effectiveCore.dimension,
        mortaise === "Sans" ? null : `${mortaise} mortaises`,
      ]
        .filter(Boolean)
        .join(" · "),
    [selectedHeadStyle, effectiveCore, mortaise],
  );

  useEffect(() => {
    onResolve({ product, summary, mortiseCount, priceTBD });
  }, [product, summary, mortiseCount, priceTBD, onResolve]);

  const sectionOptions = getAvailableValues(
    variantPool,
    "section",
    { tete: effectiveCore.tete },
    format,
  );
  const showLockedMortiseSpecs =
    isMortised &&
    Boolean(
      effectiveMortisedConstraints?.tete ||
        effectiveMortisedConstraints?.section ||
        effectiveDimensionConstraint ||
        selectedHeadStyle?.label,
    );
  const showMortaiseModePicker =
    !effectiveMortisePostsOnly && !requiresMortises && !sansMortaiseOnly;

  const headLabel = headStyleOptions.length > 0 ? (selectedHeadStyle?.label ?? "") : (effectiveCore.tete ?? "");
  const headPhoto = headLabel ? photoForHead?.(headLabel) : null;

  return (
    <div className="space-y-4">
      {headStyleOptions.length > 1 && (
        <OptionPicker
          label="Tête"
          name={`equestre-${category.id}-head-style`}
          value={selectedHeadStyle?.label ?? null}
          options={headStyleOptions.map((o) => o.label)}
          onChange={(label) => {
            const next = headStyleOptions.find((o) => o.label === label);
            if (next) setHeadStyleId(next.id);
          }}
        />
      )}
      {showMortaiseModePicker && (
        <OptionPicker
          label="Mortaises"
          name={`equestre-${category.id}-mortaise-mode`}
          value={mortaiseMode}
          options={MORTAISE_MODE_OPTIONS}
          onChange={setMortaiseMode}
        />
      )}
      {(effectiveMortisePostsOnly || mortaiseMode === "Avec mortaises") && (
        <OptionPicker
          label="Nombre de mortaises"
          name={`equestre-${category.id}-mortaise-count`}
          value={mortaiseCount}
          options={effectiveMortaiseCountOptions}
          onChange={setMortaiseCount}
        />
      )}
      {showLockedMortiseSpecs && (
        <div className="flex items-start gap-2 rounded-lg border border-terracotta/30 bg-terracotta/5 px-3 py-2 text-sm text-bark">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" aria-hidden="true" />
          <span>
            Poteau à mortaises :{" "}
            <strong>{selectedHeadStyle?.label ?? effectiveMortisedConstraints?.tete}</strong>
            {effectiveMortisedConstraints?.section && (
              <>
                {" "}
                · {usesPiquetDimensions ? "diamètre" : "section"}{" "}
                <strong>{effectiveMortisedConstraints.section}</strong>
              </>
            )}
            {effectiveDimensionConstraint && (
              <>
                {" "}
                · hauteur <strong>{effectiveDimensionConstraint}</strong>
              </>
            )}
            .
          </span>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {!(headStyleOptions.length > 1) &&
          getAvailableValues(variantPool, "tete", {}, format).length > 1 &&
          !(isMortised && effectiveMortisedConstraints?.tete) && (
            <OptionPicker
              label="Tête"
              name={`equestre-${category.id}-tete`}
              value={effectiveCore.tete ?? null}
              options={getAvailableValues(variantPool, "tete", {}, format)}
              onChange={(v) => handleCore("tete", v)}
            />
          )}
        {!(isMortised && effectiveMortisedConstraints?.section) && (
          <OptionPicker
            label={usesPiquetDimensions ? "Diamètre" : "Section"}
            name={`equestre-${category.id}-section`}
            value={effectiveCore.section ?? null}
            options={sectionOptions}
            onChange={(v) => handleCore("section", v)}
          />
        )}
        {!effectiveDimensionConstraint && (
          <OptionPicker
            label={usesPiquetDimensions ? "Longueur" : "Hauteur"}
            name={`equestre-${category.id}-dimension`}
            value={effectiveCore.dimension ?? null}
            options={getAvailableValues(
              variantPool,
              "dimension",
              { tete: effectiveCore.tete, section: effectiveCore.section },
              format,
            )}
            onChange={(v) => handleCore("dimension", v)}
          />
        )}
      </div>
      {headPhoto?.src && <ChoicePhoto photo={headPhoto} />}
    </div>
  );
}

interface EquestreFenceBuilderProps {
  /** "cart" adds posts+rails to the cart; "quote" reports project lines. */
  mode: "cart" | "quote";
  onQuoteAdd?: (result: EquestreBuildResult) => void;
  className?: string;
}

export function EquestreFenceBuilder({
  mode,
  onQuoteAdd,
  className,
}: EquestreFenceBuilderProps) {
  const addItem = useCartStore((s) => s.addItem);

  // All essences are shown; those without references yet display a notice
  // instead of the post/rail steps.
  const essences = getEquestreEssences();
  const firstAvailable = essences.find((item) => isEssenceAvailable(item));

  const [essenceKey, setEssenceKey] = useState<string>(
    firstAvailable?.key ?? essences[0]?.key ?? "",
  );
  const essence: EssenceConfig | undefined = getEssence(essenceKey);
  const treatments = essence ? getTreatments(essence.key) : [];
  const [treatmentId, setTreatmentId] = useState("");
  const treatment = treatments.find((item) => item.id === treatmentId) ?? treatments[0];
  const essenceAvailable = essence ? isEssenceAvailable(essence) : false;

  const postOptions = useMemo(
    () => (essence ? getPostOptions(essence) : []),
    [essence],
  );
  const railOptions = useMemo(
    () => (essence ? getRailOptions(essence) : []),
    [essence],
  );

  const [postIndex, setPostIndex] = useState(0);
  const [railIndex, setRailIndex] = useState(0);
  const [railCountManual, setRailCountManual] = useState(3);
  const [lengthStr, setLengthStr] = useState("");
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const [postProduct, setPostProduct] = useState<Product | null>(null);
  const [postSummary, setPostSummary] = useState("");
  const [postMortiseCount, setPostMortiseCount] = useState<number | null>(null);
  const [postPriceTBD, setPostPriceTBD] = useState(false);
  const [railProduct, setRailProduct] = useState<Product | null>(null);
  const [railSummary, setRailSummary] = useState("");

  useEffect(() => {
    setTreatmentId(getTreatments(essenceKey)[0]?.id ?? "");
  }, [essenceKey]);

  // Reset dependent selections when essence changes.
  useEffect(() => {
    setPostIndex(0);
    setRailIndex(0);
    setConfirmation(null);
  }, [essenceKey]);

  const postOption = postOptions[postIndex] ?? postOptions[0];
  const postCategory =
    postOption && essence
      ? resolvePostCategory(postOption, essence)
      : undefined;

  const mortiseCount = postMortiseCount;
  const forcesMortisePosts = Boolean(essence?.mortisePostsOnly);
  const isMortise = mortiseCount !== null || forcesMortisePosts;

  const postPreviewImage = useMemo(() => {
    if (!postOption || !essence) return undefined;
    const uploaded = equestreOptionPhoto(
      "post",
      equestrePostKey(essence.key, postOption.categoryId, postOption.group.article),
    );
    if (uploaded) return uploaded;
    if (isMortise && postOption.imageMortise?.src) return postOption.imageMortise;
    return postOption.image?.src ? postOption.image : undefined;
  }, [postOption, essence, isMortise]);

  // Reset rail when mortise mode changes (subset of rail options may differ).
  useEffect(() => {
    setRailIndex(0);
  }, [isMortise]);

  const selectableRailOptions = useMemo(() => {
    if (!essence) return [];
    return getSelectableRailOptions(essence, railOptions, {
      isMortise,
      forcesMortisePosts,
    });
  }, [essence, isMortise, forcesMortisePosts, railOptions]);

  // Rail option: mortise posts pick among compatible rails; otherwise full list.
  const effectiveRailOption = useMemo(
    () => selectableRailOptions[railIndex] ?? selectableRailOptions[0],
    [selectableRailOptions, railIndex],
  );
  const railCounts = useMemo(() => {
    if (!essence || !effectiveRailOption) return RAIL_COUNT_CHOICES;
    return getRailCounts(
      essence.key,
      readEquestreFile(),
      equestreRailKey(essence.key, effectiveRailOption.categoryId, effectiveRailOption.group.article),
    );
  }, [essence, effectiveRailOption]);

  useEffect(() => {
    setRailCountManual((current) => (railCounts.includes(current) ? current : (railCounts[0] ?? 2)));
  }, [railCounts]);

  const railMaxDimensionCm = useMemo(
    () =>
      getRailMaxLengthCm(
        isMortise || forcesMortisePosts,
        effectiveRailOption?.group.article,
      ),
    [isMortise, forcesMortisePosts, effectiveRailOption],
  );

  const railPreviewImage = useMemo(() => {
    if (!effectiveRailOption || !essence) return null;
    const uploaded = equestreOptionPhoto(
      "rail",
      equestreRailKey(essence.key, effectiveRailOption.categoryId, effectiveRailOption.group.article),
    );
    if (uploaded) return uploaded;
    const fallback = getCategoryImages(effectiveRailOption.categoryId).find((image) => image.src);
    return fallback?.src ? { src: fallback.src, alt: fallback.alt } : null;
  }, [effectiveRailOption, essence]);

  const railCategory =
    effectiveRailOption && essence
      ? resolveRailCategory(effectiveRailOption, essence)
      : undefined;

  const effectiveMortiseCount = mortiseCount ?? (forcesMortisePosts ? 2 : null);
  const railCount = effectiveMortiseCount !== null ? effectiveMortiseCount : railCountManual;

  const lengthM = Number(lengthStr.replace(",", "."));
  const validLength = !Number.isNaN(lengthM) && lengthM > 0;

  const estimate = useMemo(
    () => estimateFence(validLength ? lengthM : 0, railProduct, railCount),
    [validLength, lengthM, railProduct, railCount],
  );

  const postStep = treatments.length > 0 ? 3 : 2;
  const railStep = postStep + 1;
  const lengthStep = railStep + 1;
  const syntheticPost = Boolean(postProduct?.id.startsWith("equestre-"));
  const syntheticRail = Boolean(railProduct?.id.startsWith("equestre-"));
  const canEstimate =
    Boolean(essence && postProduct && railProduct) &&
    validLength &&
    estimate.postCount !== null &&
    estimate.railPieces !== null;
  const canSubmit = canEstimate && !syntheticPost && !syntheticRail;

  const handlePostResolve = useCallback((payload: PostResolve) => {
    setPostProduct(payload.product);
    setPostSummary(payload.summary);
    setPostMortiseCount(payload.mortiseCount);
    setPostPriceTBD(payload.priceTBD);
  }, []);

  const handleRailResolve = useCallback((product: Product | null, summary: string) => {
    setRailProduct(product);
    setRailSummary(summary);
  }, []);

  const buildResult = (): EquestreBuildResult | null => {
    if (
      !essence ||
      !postOption ||
      !postProduct ||
      !effectiveRailOption ||
      !railProduct ||
      estimate.postCount === null ||
      estimate.railPieces === null
    ) {
      return null;
    }
    return {
      essence,
      treatmentLabel: treatment?.label,
      post: {
        product: postProduct,
        categoryId: postOption.categoryId,
        categoryTitle: postOption.categoryTitle,
        article: postOption.group.article,
        summary: postSummary,
      },
      rail: {
        product: railProduct,
        categoryId: effectiveRailOption.categoryId,
        categoryTitle: effectiveRailOption.categoryTitle,
        article: effectiveRailOption.group.article,
        summary: railSummary,
      },
      railCount,
      lengthM,
      estimate,
    };
  };

  const handleSubmit = () => {
    const result = buildResult();
    if (!result) return;

    if (mode === "cart") {
      addItem(result.post.product.id, result.estimate.postCount!);
      addItem(result.rail.product.id, result.estimate.railPieces!);
      setConfirmation(
        `Ajouté : ${result.estimate.postCount} poteaux + ${result.estimate.railPieces} lisses${
          result.treatmentLabel ? ` · traitement ${result.treatmentLabel}` : ""
        }`,
      );
      setLengthStr("");
    } else {
      onQuoteAdd?.(result);
      setConfirmation("Clôture ajoutée à votre projet.");
      setLengthStr("");
    }
  };

  if (!essence || essences.length === 0) {
    return (
      <p className={cn("text-sm text-bark-muted", className)}>
        Le configurateur équestre sera disponible dès l&apos;ajout des références.
      </p>
    );
  }

  return (
    <div
      className={cn(
        "space-y-6 rounded-card border border-sand-300 bg-white p-5 shadow-card sm:p-6",
        className,
      )}
    >
      <div>
        <h3 className="text-lg font-semibold text-forest-dark">
          Composez votre clôture équestre
        </h3>
        <p className="mt-1 text-sm text-bark-muted">
          Choisissez le poteau, puis les lisses. La photo de l’option choisie s’affiche à
          chaque étape. Les quantités sont estimées à partir de la longueur (espacement =
          longueur de la lisse).
        </p>
      </div>

      {/* Step 1 — Essence */}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-forest-dark">
          1. Essence du bois
        </legend>
        <div className="flex flex-wrap gap-2">
          {essences.map((e) => {
            const soon = !isEssenceAvailable(e);
            return (
              <button
                key={e.key}
                type="button"
                onClick={() => setEssenceKey(e.key)}
                className={cn(
                  "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer",
                  essenceKey === e.key
                    ? "border-terracotta bg-terracotta text-white"
                    : "border-sand-300 bg-white text-bark hover:border-terracotta/40",
                )}
              >
                {e.label}
                {soon && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide",
                      essenceKey === e.key
                        ? "bg-white/25 text-white"
                        : "bg-sand-200 text-bark-muted",
                    )}
                  >
                    Bientôt
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </fieldset>

      {treatments.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-forest-dark">2. Traitement</legend>
          <div className="flex flex-wrap gap-2">
            {treatments.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={treatment?.id === item.id}
                onClick={() => setTreatmentId(item.id)}
                className={cn(
                  "inline-flex min-h-10 items-center rounded-full border px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer",
                  treatment?.id === item.id
                    ? "border-forest bg-forest text-white"
                    : "border-sand-300 bg-white text-bark hover:border-forest/40",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-bark-muted">Traitement appliqué sur cette essence.</p>
        </fieldset>
      )}

      {!essenceAvailable ? (
        <div className="rounded-lg border border-onorder/30 bg-onorder/10 px-4 py-3 text-sm text-bark">
          Les références <strong>{essence.label}</strong> sont en cours
          d&apos;intégration.{" "}
          {mode === "cart"
            ? "Demandez un devis pour cette gamme, ou choisissez une autre essence."
            : "Décrivez votre besoin dans le message ci-dessous, ou choisissez une autre essence."}
        </div>
      ) : (
      <>
      {/* Step 2 — Post */}
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-forest-dark">
          {postStep}. Type de poteau
        </legend>
        {postOptions.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {postOptions.map((option, index) => (
              <button
                key={`${option.categoryId}-${option.group.article}`}
                type="button"
                onClick={() => setPostIndex(index)}
                className={cn(
                  "inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-sm transition-colors cursor-pointer",
                  postIndex === index
                    ? "border-forest bg-forest text-white"
                    : "border-sand-300 bg-white text-bark hover:border-forest/50",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
        {postPreviewImage?.src && (
          <ChoicePhoto photo={{ src: postPreviewImage.src, alt: postPreviewImage.alt }} />
        )}
        {postCategory && postOption && essence && (
          <PostConfigurator
            key={`post-${postOption.categoryId}-${postOption.group.article}`}
            category={postCategory}
            group={postOption.group}
            onResolve={handlePostResolve}
            mortaiseCountOptions={
              postOption.mortaiseCountOptions ?? essence.mortaiseCountOptions
            }
            mortisePostsOnly={essence.mortisePostsOnly}
            mortisedConstraints={postOption.mortisedConstraints}
            headStyleRules={postOption.headStyleRules}
            dimensionByMortiseCount={postOption.dimensionByMortiseCount}
            usesPiquetDimensions={postOption.usesPiquetDimensions}
            photoForHead={(label) =>
              equestreOptionPhoto(
                "tete",
                `${equestrePostKey(essence.key, postOption.categoryId, postOption.group.article)}::${label}`,
              )
            }
          />
        )}
        {postPriceTBD && (
          <p className="flex items-start gap-2 rounded-lg border border-onorder/30 bg-onorder/10 px-3 py-2 text-sm text-bark">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-onorder" aria-hidden="true" />
            <span>
              Cette combinaison est réalisable mais son tarif n&apos;est pas
              encore renseigné : <strong>prix à confirmer</strong> lors de l&apos;étude.
              {syntheticPost ? " Elle ne peut pas encore être ajoutée au panier." : ""}
            </span>
          </p>
        )}
      </fieldset>

      {/* Step 3 — Rails */}
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-forest-dark">
          {railStep}. Lisses
        </legend>

        {isMortise || forcesMortisePosts ? (
          <>
            <div className="flex items-start gap-2 rounded-lg border border-terracotta/30 bg-terracotta/5 px-3 py-2 text-sm text-bark">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" aria-hidden="true" />
              <span>
                Poteau à <strong>{effectiveMortiseCount} mortaises</strong> : les lisses
                s&apos;emboîtent dans les mortaises, soit{" "}
                <strong>{effectiveMortiseCount} rangs</strong>.
                {selectableRailOptions.length === 1 && effectiveRailOption && (
                  <>
                    {" "}
                    Type : <strong>{effectiveRailOption.label}</strong>.
                  </>
                )}
              </span>
            </div>
            {selectableRailOptions.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {selectableRailOptions.map((option, index) => (
                  <button
                    key={`${option.categoryId}-${option.group.article}`}
                    type="button"
                    onClick={() => setRailIndex(index)}
                    className={cn(
                      "inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-sm transition-colors cursor-pointer",
                      railIndex === index
                        ? "border-forest bg-forest text-white"
                        : "border-sand-300 bg-white text-bark hover:border-forest/50",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            {selectableRailOptions.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {selectableRailOptions.map((option, index) => (
                  <button
                    key={`${option.categoryId}-${option.group.article}`}
                    type="button"
                    onClick={() => setRailIndex(index)}
                    className={cn(
                      "inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-sm transition-colors cursor-pointer",
                      railIndex === index
                        ? "border-forest bg-forest text-white"
                        : "border-sand-300 bg-white text-bark hover:border-forest/50",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
            <OptionPicker
              label="Nombre de rangs de lisses"
              name="equestre-rail-count"
              value={String(railCountManual)}
              options={railCounts.map(String)}
              onChange={(value) => setRailCountManual(Number(value))}
            />
          </>
        )}

        {railPreviewImage?.src && (
          <ChoicePhoto photo={{ src: railPreviewImage.src, alt: railPreviewImage.alt }} />
        )}
        {railCategory && effectiveRailOption && (
          <VariantPicker
            key={`rail-${effectiveRailOption.categoryId}-${effectiveRailOption.group.article}-${isMortise || forcesMortisePosts ? "m" : "f"}`}
            category={railCategory}
            group={effectiveRailOption.group}
            onResolve={handleRailResolve}
            labelOverrides={{ dimension: "Longueur" }}
            maxDimensionCm={railMaxDimensionCm}
          />
        )}
        {syntheticRail && (
          <p className="flex items-start gap-2 rounded-lg border border-onorder/30 bg-onorder/10 px-3 py-2 text-sm text-bark">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-onorder" aria-hidden="true" />
            <span>
              Cette longueur est réalisable mais son tarif n&apos;est pas encore renseigné :{" "}
              <strong>prix à confirmer</strong>. Elle ne peut pas encore être ajoutée au panier.
            </span>
          </p>
        )}
      </fieldset>

      {/* Step 4 — Length */}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-forest-dark">
          {lengthStep}. Longueur de la clôture (m)
        </legend>
        <input
          type="number"
          min={0}
          step="any"
          inputMode="decimal"
          placeholder="Ex. 120"
          value={lengthStr}
          onChange={(e) => {
            setLengthStr(e.target.value);
            setConfirmation(null);
          }}
          className="w-full max-w-[12rem] rounded-lg border border-sand-300 bg-white px-3 py-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
        />
      </fieldset>

      {/* Estimate */}
      {canEstimate && (
        <div className="rounded-lg bg-sage-soft/50 px-4 py-3 text-sm text-bark">
          <p className="flex items-center gap-1.5 font-medium text-forest-dark">
            <Info className="h-4 w-4" aria-hidden="true" />
            Estimation
          </p>
          <ul className="mt-2 space-y-1">
            {treatment && (
              <li>
                Traitement — <strong>{treatment.label}</strong>
              </li>
            )}
            <li>
              <strong>{estimate.postCount}</strong> poteaux — {postOption?.label}
              {postSummary && <span className="text-bark-muted"> ({postSummary})</span>}
            </li>
            <li>
              <strong>{estimate.railPieces}</strong> lisses — {effectiveRailOption?.label}
              {railSummary && <span className="text-bark-muted"> ({railSummary})</span>}
              {" · "}
              {railCount} rang{railCount > 1 ? "s" : ""}
            </li>
            <li className="text-xs text-bark-muted">
              Espacement des poteaux ≈ {estimate.railLengthM} m (longueur de la lisse) ·{" "}
              {estimate.spans} travées
            </li>
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleSubmit}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold transition-colors",
            canSubmit
              ? "bg-terracotta text-white hover:bg-terracotta-dark cursor-pointer"
              : "cursor-not-allowed bg-sand-300 text-bark-muted",
          )}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {mode === "cart" ? "Ajouter au panier" : "Ajouter à mon projet"}
        </button>
        {confirmation && (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-forest">
            <Check className="h-4 w-4" aria-hidden="true" />
            {confirmation}
          </span>
        )}
      </div>

      <p className="text-xs text-bark-muted">
        Estimation indicative, hors quincaillerie et découpes. Le devis final est
        établi après étude.
      </p>
      </>
      )}
    </div>
  );
}
