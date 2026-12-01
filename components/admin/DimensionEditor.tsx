"use client";

import { useState, type FormEvent } from "react";
import { PricePatchError } from "@/lib/admin/prices";
import { normalizeDiametre, normalizeLongueur, type ArticleDimensionDraft } from "@/lib/admin/dimensions";

const fieldClass =
  "w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30";

interface DimensionEditorProps {
  articles: ArticleDimensionDraft[];
  onLengthInput: (categoryId: string, article: string, lengthKey: string, value: string) => void;
  onDiameterInput: (
    categoryId: string,
    article: string,
    lengthKey: string,
    diameterKey: string,
    value: string,
  ) => void;
  onPiecesInput: (
    categoryId: string,
    article: string,
    lengthKey: string,
    diameterKey: string,
    value: string,
  ) => void;
  onAddDiameter: (categoryId: string, article: string, lengthKey: string, diametre: string) => void;
  onRemoveDiameter: (categoryId: string, article: string, lengthKey: string, diameterKey: string) => void;
  onAddLength: (categoryId: string, article: string, longueur: string, diametre: string) => void;
  onRemoveLength: (categoryId: string, article: string, lengthKey: string) => void;
}

export function DimensionEditor({
  articles,
  onLengthInput,
  onDiameterInput,
  onPiecesInput,
  onAddDiameter,
  onRemoveDiameter,
  onAddLength,
  onRemoveLength,
}: DimensionEditorProps) {
  if (articles.length === 0) return null;

  return (
    <div className="mt-4 space-y-4">
      <div>
        <h3 className="text-sm font-medium text-forest-dark">Longueurs et diamètres</h3>
        <p className="mt-1 text-xs text-bark-muted">
          Toutes les longueurs sont proposées au client. Chaque longueur n’affiche que les diamètres
          indiqués ici.
        </p>
      </div>
      {articles.map((article) => (
        <ArticleDimensions
          key={`${article.categoryId}-${article.article}`}
          article={article}
          onLengthInput={onLengthInput}
          onDiameterInput={onDiameterInput}
          onPiecesInput={onPiecesInput}
          onAddDiameter={onAddDiameter}
          onRemoveDiameter={onRemoveDiameter}
          onAddLength={onAddLength}
          onRemoveLength={onRemoveLength}
        />
      ))}
    </div>
  );
}

function ArticleDimensions({
  article,
  onLengthInput,
  onDiameterInput,
  onPiecesInput,
  onAddDiameter,
  onRemoveDiameter,
  onAddLength,
  onRemoveLength,
}: {
  article: ArticleDimensionDraft;
} & Omit<DimensionEditorProps, "articles">) {
  const [lengthValue, setLengthValue] = useState("");
  const [diameterValue, setDiameterValue] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const onlyLength = article.lengths.length === 1;

  function addLength(event: FormEvent) {
    event.preventDefault();
    try {
      const longueur = normalizeLongueur(lengthValue);
      const diametre = normalizeDiametre(diameterValue);
      onAddLength(article.categoryId, article.article, longueur, diametre);
      setLengthValue("");
      setDiameterValue("");
      setFormError(null);
    } catch (error) {
      setFormError(error instanceof PricePatchError ? error.message : "Longueur ou diamètre invalide.");
    }
  }

  return (
    <div className="space-y-3">
      {article.lengths.map((length) => (
        <div key={length.key} className="rounded-xl border border-sand-300 bg-white p-3">
          <div className="flex flex-wrap items-start gap-3">
            <label className="block w-28 text-sm text-forest-dark">
              Longueur
              <input
                value={length.input}
                onChange={(event) =>
                  onLengthInput(article.categoryId, article.article, length.key, event.target.value)
                }
                className={`${fieldClass} mt-1 ${length.error ? "border-terracotta" : ""}`}
                aria-invalid={Boolean(length.error)}
              />
            </label>
            {length.diameters.map((diameter) => (
              <div key={diameter.key} className="block w-36 text-sm text-forest-dark">
                <label>
                  Diamètre
                  <input
                    value={diameter.input}
                    onChange={(event) =>
                      onDiameterInput(
                        article.categoryId,
                        article.article,
                        length.key,
                        diameter.key,
                        event.target.value,
                      )
                    }
                    className={`${fieldClass} mt-1 ${diameter.error ? "border-terracotta" : ""}`}
                    aria-invalid={Boolean(diameter.error)}
                  />
                </label>
                <label className="mt-2 block text-xs text-bark-muted">
                  Pièces / palette
                  <input
                    inputMode="numeric"
                    value={diameter.pieces}
                    onChange={(event) =>
                      onPiecesInput(
                        article.categoryId,
                        article.article,
                        length.key,
                        diameter.key,
                        event.target.value,
                      )
                    }
                    className={`${fieldClass} mt-1 ${diameter.error ? "border-terracotta" : ""}`}
                  />
                </label>
                <button
                  type="button"
                  className="mt-1 text-xs font-medium text-terracotta hover:underline"
                  onClick={() =>
                    onRemoveDiameter(article.categoryId, article.article, length.key, diameter.key)
                  }
                >
                  Retirer
                </button>
              </div>
            ))}
          </div>
          {(length.error || length.diameters.some((diameter) => diameter.error)) && (
            <p className="mt-2 text-xs text-terracotta">
              {length.error ?? length.diameters.find((diameter) => diameter.error)?.error}
            </p>
          )}
          <AddDiameterForm
            onAdd={(diametre) => onAddDiameter(article.categoryId, article.article, length.key, diametre)}
          />
          {!onlyLength && (
            <button
              type="button"
              className="mt-2 text-xs font-medium text-bark-muted hover:text-terracotta hover:underline"
              onClick={() => onRemoveLength(article.categoryId, article.article, length.key)}
            >
              Retirer cette longueur
            </button>
          )}
        </div>
      ))}
      <form onSubmit={addLength} className="flex flex-wrap items-end gap-2">
        <label className="block w-28 text-sm text-forest-dark">
          Nouvelle longueur
          <input
            value={lengthValue}
            onChange={(event) => setLengthValue(event.target.value)}
            placeholder="400"
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="block w-36 text-sm text-forest-dark">
          Diamètre
          <input
            value={diameterValue}
            onChange={(event) => setDiameterValue(event.target.value)}
            placeholder="10/12"
            className={`${fieldClass} mt-1`}
          />
        </label>
        <button
          type="submit"
          className="min-h-11 rounded-full border border-forest px-4 text-sm font-semibold text-forest hover:bg-forest/5"
        >
          Ajouter la longueur
        </button>
      </form>
      {formError && <p className="text-xs text-terracotta">{formError}</p>}
    </div>
  );
}

function AddDiameterForm({ onAdd }: { onAdd: (diametre: string) => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const diametre = normalizeDiametre(value);
      onAdd(diametre);
      setValue("");
      setError(null);
    } catch (caught) {
      setError(caught instanceof PricePatchError ? caught.message : "Diamètre invalide.");
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2">
      <label className="text-sm text-bark-muted">
        <span className="sr-only">Nouveau diamètre</span>
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="12/14"
          className={`${fieldClass} w-28`}
        />
      </label>
      <button type="submit" className="text-sm font-medium text-forest hover:underline">
        Ajouter ce diamètre
      </button>
      {error && <span className="text-xs text-terracotta">{error}</span>}
    </form>
  );
}
