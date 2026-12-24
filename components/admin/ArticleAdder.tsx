"use client";

import { useState, type FormEvent } from "react";
import {
  prepareArticleAddition,
  templateExpectsTruck,
  type PreparedArticle,
} from "@/lib/admin/article-additions";
import { PricePatchError } from "@/lib/admin/prices";
import { formatPrice } from "@/lib/format";

const fieldClass =
  "w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30";

export type ArticleDraft = PreparedArticle;

export function ArticleAdder({
  pending,
  taken,
  templates,
  suggestedArticle,
  referencePlaceholder,
  rollLength,
  onAdd,
  onRemove,
  showPendingList = true,
}: {
  pending: ArticleDraft[];
  taken: { article: string; reference: string }[];
  templates: { article: string; truckEnabled: boolean }[];
  suggestedArticle: string;
  referencePlaceholder: string;
  rollLength: boolean;
  onAdd: (item: ArticleDraft) => void;
  onRemove: (article: string, reference: string) => void;
  showPendingList?: boolean;
}) {
  const [article, setArticle] = useState(suggestedArticle);
  const [reference, setReference] = useState("");
  const [amount, setAmount] = useState("");
  const [truck, setTruck] = useState("");
  const [metres, setMetres] = useState("");
  const [error, setError] = useState<string | null>(null);
  const truckRequired = templateExpectsTruck(article, templates);

  function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const next = prepareArticleAddition(
        { article, reference, amount, truck: truckRequired ? truck : "", metres: rollLength ? metres : "" },
        [...taken, ...pending.map(({ article: name, reference: ref }) => ({ article: name, reference: ref }))],
        truckRequired,
      );
      onAdd(next);
      setReference("");
      setAmount("");
      setTruck("");
      setMetres("");
      setError(null);
    } catch (caught) {
      setError(caught instanceof PricePatchError ? caught.message : "Cet article ne peut pas être ajouté.");
    }
  }

  return (
    <div className="mt-6 rounded-xl border border-sand-300 bg-sand-200/40 p-4">
      <h3 className="text-sm font-medium text-forest-dark">Ajouter un article</h3>
      <p className="mt-1 text-xs text-bark-muted">
        Indiquez la dénomination, la référence et le prix HTVA. Après Ajouter, l&apos;article apparaît dans la
        liste des articles. Vous pouvez encore l&apos;annuler avant de publier. À la publication, les quantités
        et le conditionnement reprennent ceux de l&apos;article modèle de la catégorie.
      </p>
      <form onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <label className="text-xs font-medium text-forest-dark">
          Dénomination
          <input
            value={article}
            onChange={(event) => setArticle(event.target.value)}
            autoComplete="off"
            placeholder={suggestedArticle || "Article"}
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="text-xs font-medium text-forest-dark">
          Référence
          <input
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            autoComplete="off"
            placeholder={referencePlaceholder || "Référence"}
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="text-xs font-medium text-forest-dark">
          Prix HTVA
          <input
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            inputMode="decimal"
            autoComplete="off"
            placeholder="175,00"
            className={`${fieldClass} mt-1`}
          />
        </label>
        {truckRequired && (
          <label className="text-xs font-medium text-forest-dark">
            Prix camion HTVA
            <input
              value={truck}
              onChange={(event) => setTruck(event.target.value)}
              inputMode="decimal"
              autoComplete="off"
              placeholder="4,90"
              className={`${fieldClass} mt-1`}
            />
          </label>
        )}
        {rollLength && (
          <label className="text-xs font-medium text-forest-dark">
            Mètres par rouleau
            <input
              value={metres}
              onChange={(event) => setMetres(event.target.value)}
              autoComplete="off"
              placeholder="100 mètres"
              className={`${fieldClass} mt-1`}
            />
          </label>
        )}
        <button
          type="submit"
          className="min-h-11 rounded-full border border-forest px-4 text-sm font-semibold text-forest hover:bg-forest/5"
        >
          Ajouter
        </button>
      </form>
      {error && <p className="mt-2 text-xs text-terracotta">{error}</p>}
      {showPendingList && pending.length > 0 && (
        <ul className="mt-3 space-y-2">
          {pending.map((item) => (
            <li
              key={`${item.article}-${item.reference}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm"
            >
              <span className="text-forest-dark">
                {item.article} — {item.reference} · {formatPrice(item.prixUnitaireHTVA)}
                {item.prixCamionCompletHTVA != null ? ` · camion ${formatPrice(item.prixCamionCompletHTVA)}` : ""}
                {item.metres ? ` · ${item.metres}` : ""}
              </span>
              <button
                type="button"
                onClick={() => onRemove(item.article, item.reference)}
                className="text-sm font-medium text-terracotta hover:underline"
              >
                Annuler
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
