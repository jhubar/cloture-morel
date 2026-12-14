"use client";

import { useState } from "react";
import { PhotoGalleryEditor, type AdminPhoto } from "@/components/admin/PhotoGalleryEditor";
import { isPriceLabel, PRICE_LABELS } from "@/lib/admin/prices";
import type { AdminGallery } from "@/lib/assets";
import { materielGalleryId } from "@/lib/assets";
import { formatMaterielPrice, type MaterielMachine } from "@/lib/page-copy";

const fieldClass =
  "w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30";

function nextMachineId(title: string, used: Set<string>): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const base = `materiel-${slug || "machine"}`;
  let id = base;
  let count = 2;
  while (used.has(id)) {
    id = `${base}-${count}`;
    count += 1;
  }
  return id.slice(0, 68);
}

export function MaterielAdmin({
  machines,
  hidden,
  photosFor,
  onChange,
  onAddPhoto,
  onMovePhoto,
  onRemovePhoto,
  onAltPhoto,
}: {
  machines: MaterielMachine[];
  hidden: MaterielMachine[];
  photosFor: (machineId: string) => AdminPhoto[];
  onChange: (machines: MaterielMachine[], hidden: MaterielMachine[]) => void;
  onAddPhoto: (galleryId: string, file: File) => void;
  onMovePhoto: (galleryId: string, index: number, direction: -1 | 1) => void;
  onRemovePhoto: (galleryId: string, src: string) => void;
  onAltPhoto: (galleryId: string, src: string, alt: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [amounts, setAmounts] = useState<Record<string, boolean>>({});

  function update(id: string, patch: Partial<Pick<MaterielMachine, "title" | "text" | "price">>) {
    onChange(
      machines.map((machine) => (machine.id === id ? { ...machine, ...patch } : machine)),
      hidden,
    );
  }

  function remove(machine: MaterielMachine) {
    if (machines.length <= 1) return;
    if (machine.builtin) {
      onChange(
        machines.filter((item) => item.id !== machine.id),
        [...hidden, machine],
      );
      return;
    }
    onChange(
      machines.filter((item) => item.id !== machine.id),
      hidden,
    );
  }

  function restore(machine: MaterielMachine) {
    onChange([...machines, machine], hidden.filter((item) => item.id !== machine.id));
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= machines.length) return;
    const next = [...machines];
    const [machine] = next.splice(index, 1);
    if (!machine) return;
    next.splice(target, 0, machine);
    onChange(next, hidden);
  }

  function add() {
    const name = title.trim();
    const description = text.trim();
    if (name.length < 2 || description.length < 2) {
      setFormError("Indiquez un nom et une description.");
      return;
    }
    const used = new Set([...machines, ...hidden].map((machine) => machine.id));
    onChange(
      [
        ...machines,
        { id: nextMachineId(name, used), title: name, text: description, price: "", builtin: false },
      ],
      hidden,
    );
    setTitle("");
    setText("");
    setFormError(null);
  }

  return (
    <div className="space-y-8">
      <p className="max-w-2xl text-sm text-bark-muted">
        Ajoutez ou retirez un matériel, changez son ordre, son nom, sa description, ses photos et, si vous le souhaitez, son prix.
        Le premier de la liste apparaît en haut de la page. Le prix vide n’apparaît pas sur le site.
      </p>
      {machines.map((machine, index) => {
        const galleryId = materielGalleryId(machine.id);
        const gallery: AdminGallery = {
          id: galleryId,
          categoryId: "page-materiel",
          label: "Photos",
          coverIndex: 0,
          images: [],
        };
        const priceMode = isPriceLabel(machine.price)
          ? machine.price
          : machine.price || amounts[machine.id]
            ? "amount"
            : "none";
        return (
          <section key={machine.id} className="rounded-xl border border-sand-300 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-forest-dark">{machine.title}</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
                  disabled={index === 0}
                  aria-label={`Monter ${machine.title}`}
                  onClick={() => move(index, -1)}
                >
                  Monter
                </button>
                <button
                  type="button"
                  className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
                  disabled={index === machines.length - 1}
                  aria-label={`Descendre ${machine.title}`}
                  onClick={() => move(index, 1)}
                >
                  Descendre
                </button>
                <button
                  type="button"
                  className="min-h-11 rounded-lg border border-terracotta/40 px-3 text-sm font-medium text-terracotta disabled:opacity-40"
                  disabled={machines.length <= 1}
                  onClick={() => remove(machine)}
                >
                  Retirer
                </button>
              </div>
            </div>
            <label className="mt-4 block text-sm font-medium text-forest-dark" htmlFor={`${machine.id}-title`}>
              Dénomination
              <input
                id={`${machine.id}-title`}
                value={machine.title}
                onChange={(event) => update(machine.id, { title: event.target.value })}
                className={`${fieldClass} mt-1`}
              />
            </label>
            <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${machine.id}-text`}>
              Description
              <textarea
                id={`${machine.id}-text`}
                rows={3}
                value={machine.text}
                onChange={(event) => update(machine.id, { text: event.target.value })}
                className={`${fieldClass} mt-1`}
              />
            </label>
            <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${machine.id}-price`}>
              Prix
              <select
                id={`${machine.id}-price`}
                value={priceMode}
                onChange={(event) => {
                  const value = event.target.value;
                  setAmounts((current) => ({ ...current, [machine.id]: value === "amount" }));
                  if (value === "none") update(machine.id, { price: "" });
                  else if (value === "amount") {
                    update(machine.id, { price: isPriceLabel(machine.price) ? "" : machine.price });
                  } else update(machine.id, { price: value });
                }}
                className={`${fieldClass} mt-1`}
              >
                <option value="none">Aucun prix</option>
                <option value="amount">Indiquer un prix</option>
                {PRICE_LABELS.map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {priceMode === "amount" && (
              <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${machine.id}-amount`}>
                Montant HTVA
                <input
                  id={`${machine.id}-amount`}
                  inputMode="decimal"
                  value={machine.price}
                  onChange={(event) => update(machine.id, { price: event.target.value })}
                  placeholder="150 ou 150,00"
                  className={`${fieldClass} mt-1`}
                />
              </label>
            )}
            {machine.price.trim() && (
              <p className="mt-2 text-sm text-bark-muted">Le client verra « {formatMaterielPrice(machine.price) || machine.price} ».</p>
            )}
            <div className="mt-4">
              <PhotoGalleryEditor
                galleries={[gallery]}
                photos={{ [galleryId]: photosFor(machine.id) }}
                onAdd={onAddPhoto}
                onMove={onMovePhoto}
                onRemove={onRemovePhoto}
                onAlt={onAltPhoto}
              />
            </div>
          </section>
        );
      })}

      {hidden.length > 0 && (
        <section>
          <h2 className="font-display text-xl font-semibold text-forest-dark">Matériel retiré</h2>
          <ul className="mt-3 space-y-2">
            {hidden.map((machine) => (
              <li key={machine.id} className="flex items-center justify-between gap-3 rounded-lg border border-sand-300 bg-white px-3 py-2">
                <span className="text-sm text-forest-dark">{machine.title}</span>
                <button
                  type="button"
                  className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark"
                  onClick={() => restore(machine)}
                >
                  Remettre
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-xl border border-dashed border-sand-300 bg-sand-200/40 p-4">
        <h2 className="font-display text-xl font-semibold text-forest-dark">Ajouter un matériel</h2>
        <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="new-materiel-title">
          Dénomination
          <input id="new-materiel-title" value={title} onChange={(event) => setTitle(event.target.value)} className={`${fieldClass} mt-1`} />
        </label>
        <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="new-materiel-text">
          Description
          <textarea id="new-materiel-text" rows={3} value={text} onChange={(event) => setText(event.target.value)} className={`${fieldClass} mt-1`} />
        </label>
        {formError && <p className="mt-2 text-sm text-terracotta">{formError}</p>}
        <button type="button" onClick={add} className="mt-4 min-h-11 rounded-lg bg-forest px-4 text-sm font-medium text-white">
          Ajouter ce matériel
        </button>
      </section>
    </div>
  );
}
