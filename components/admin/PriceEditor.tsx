"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { logout, publishPrices } from "@/lib/admin/actions";
import type { AdminEditorData, AdminRow } from "@/lib/admin/rows";
import {
  evaluateDraft,
  formatBelgianAmount,
  isPriceLabel,
  parseBelgianAmount,
  type PriceDraft,
  type PriceLabel,
} from "@/lib/admin/prices";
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
    return { mode: row.prixUnitaireHTVA, amount: "", truck };
  }
  return {
    mode: "amount",
    amount: typeof row.prixUnitaireHTVA === "number" ? formatBelgianAmount(row.prixUnitaireHTVA) : "",
    truck,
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
  const [baseSha, setBaseSha] = useState(data.baseSha);
  const [drafts, setDrafts] = useState<Record<string, PriceDraft>>(() =>
    Object.fromEntries(data.rows.map((row) => [row.id, initialDraft(row)])),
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

  useEffect(() => {
    if (changes.length === 0) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [changes.length]);

  const groups = useMemo(() => {
    const query = search.trim().toLowerCase();
    const grouped = new Map<string, AdminRow[]>();
    for (const row of baseline) {
      if (query) {
        const haystack = `${row.label} ${row.reference} ${row.categoryTitle}`.toLowerCase();
        if (!haystack.includes(query)) continue;
      }
      const list = grouped.get(row.categoryTitle) ?? [];
      list.push(row);
      grouped.set(row.categoryTitle, list);
    }
    return [...grouped.entries()];
  }, [baseline, search]);

  function updateDraft(id: string, patch: Partial<PriceDraft>) {
    setPublished(false);
    setError(null);
    setDrafts((current) => ({
      ...current,
      [id]: { ...(current[id] ?? initialDraft(baseline.find((row) => row.id === id)!)), ...patch },
    }));
  }

  async function onLogout() {
    if (changes.length > 0 && !window.confirm("Des prix ne sont pas publiés. Quitter quand même ?")) {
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
    });
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    if (result.sha) setBaseSha(result.sha);
    else router.refresh();
    setBaseline((current) =>
      current.map((row) => {
        const change = changes.find((entry) => entry.row.id === row.id)?.change;
        if (!change) return row;
        return {
          ...row,
          prixUnitaireHTVA: change.prixUnitaireHTVA,
          prixCamionCompletHTVA: change.prixCamionCompletHTVA ?? row.prixCamionCompletHTVA,
        };
      }),
    );
    setConfirming(false);
    setPublished(true);
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 pb-28 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-forest-dark">Prix du catalogue</h1>
          <p className="mt-2 text-bark-muted">
            {baseline.length} articles. Les prix sont HTVA. La publication met le site à jour en
            une à deux minutes.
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
        {groups.map(([title, rows]) => (
          <CategoryTable
            key={title}
            title={title}
            rows={rows}
            drafts={drafts}
            dirtyIds={new Set(changes.map((entry) => entry.row.id))}
            errors={evaluations}
            onChange={updateDraft}
          />
        ))}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-sand-300 bg-sand/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-forest-dark">
            {hasInvalid
              ? "Corrigez les prix en rouge avant de publier."
              : changes.length === 0
                ? "Aucune modification"
                : `${changes.length} prix modifié${changes.length > 1 ? "s" : ""}`}
          </p>
          <PrimaryButton
            type="button"
            disabled={changes.length === 0 || hasInvalid || pending}
            onClick={() => setConfirming(true)}
          >
            {changes.length > 0 ? `Publier ${changes.length} prix` : "Publier"}
          </PrimaryButton>
        </div>
      </div>

      <Dialog.Root open={confirming} onOpenChange={setConfirming}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-bark/40" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[80vh] w-[min(100%,36rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-sand p-6 shadow-xl">
            <Dialog.Title className="font-display text-xl font-semibold text-forest-dark">
              Publier ces prix ?
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-bark-muted">
              {data.canPublish
                ? "Le site public prendra ces montants après le prochain déploiement."
                : "La publication n’est pas encore configurée. Ces prix ne seront pas enregistrés."}
            </Dialog.Description>
            <ul className="mt-4 space-y-3">
              {changes.map(({ row, change }) => (
                <li key={row.id} className="rounded-lg bg-white px-3 py-2 text-sm">
                  <p className="font-medium text-forest-dark">{row.label}</p>
                  <p className="text-bark-muted">
                    {formatPrice(row.prixUnitaireHTVA)} → {formatPrice(change.prixUnitaireHTVA)}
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
  rows,
  drafts,
  dirtyIds,
  errors,
  onChange,
}: {
  title: string;
  rows: AdminRow[];
  drafts: Record<string, PriceDraft>;
  dirtyIds: Set<string>;
  errors: Map<string, { unitError: string | null; truckError: string | null }>;
  onChange: (id: string, patch: Partial<PriceDraft>) => void;
}) {
  const showTruck = rows.some((row) => row.truckEnabled);
  return (
    <section>
      <h2 className="font-display text-xl font-semibold text-forest-dark">{title}</h2>
      <div className="mt-3 overflow-x-auto rounded-xl border border-sand-300 bg-white">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <caption className="sr-only">Prix de {title}</caption>
          <thead className="bg-sand-200/70 text-forest-dark">
            <tr>
              <th className="px-3 py-2 font-medium">Article</th>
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
                  <td className="px-3 py-3 align-top">
                    <p className="font-medium text-forest-dark">{row.label}</p>
                    <p className="text-bark-muted">{row.reference}</p>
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
