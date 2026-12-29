"use client";

import { useState } from "react";
import { PhotoGalleryEditor, type AdminPhoto } from "@/components/admin/PhotoGalleryEditor";
import { isPriceLabel, PRICE_LABELS } from "@/lib/admin/prices";
import type { AdminGallery } from "@/lib/assets";
import { materielGalleryId } from "@/lib/assets";
import {
  formatMaterielPrice,
  MATERIEL_GROUPS,
  materielSubsectionGalleryKey,
  MAX_MATERIEL_ITEM_DETAIL,
  MAX_MATERIEL_ITEM_NAME,
  MAX_MATERIEL_EXTRAS,
  MAX_MATERIEL_ITEMS,
  MAX_MATERIEL_SUBSECTIONS,
  MATERIEL_MACHINES,
  nextMaterielSubsectionId,
  normalizeMaterielItems,
  type MaterielGroup,
  type MaterielItem,
  type MaterielMachine,
  type MaterielPageCopy,
  type MaterielSubsection,
} from "@/lib/page-copy";
import { PricePatchError } from "@/lib/admin/prices";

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

function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(index, 1);
  if (moved === undefined) return items;
  next.splice(target, 0, moved);
  return next;
}

function PointsEditor({
  idPrefix,
  ownerLabel,
  items,
  onChange,
}: {
  idPrefix: string;
  ownerLabel: string;
  items: MaterielItem[];
  onChange: (items: MaterielItem[]) => void;
}) {
  return (
    <div className="mt-4">
      <h3 className="text-sm font-medium text-forest-dark">Points de la fiche</h3>
      <p className="mt-1 text-sm text-bark-muted">
        Ces lignes apparaissent sous la description, avec un point orange. L’intitulé est en gras, la précision suit après un tiret.
      </p>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-bark-muted">Aucun point pour l’instant. Ajoutez-en un si vous voulez une liste sous la description.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((item, itemIndex) => (
            <li key={`${idPrefix}-item-${itemIndex}`} className="rounded-lg border border-sand-300 bg-white p-3">
              <div className="mb-3 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  className="min-h-11 rounded-lg border border-sand-300 bg-white px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
                  disabled={itemIndex === 0}
                  aria-label={`Monter le point ${item.name || itemIndex + 1} de ${ownerLabel}`}
                  onClick={() => onChange(moveItem(items, itemIndex, -1))}
                >
                  Monter
                </button>
                <button
                  type="button"
                  className="min-h-11 rounded-lg border border-sand-300 bg-white px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
                  disabled={itemIndex === items.length - 1}
                  aria-label={`Descendre le point ${item.name || itemIndex + 1} de ${ownerLabel}`}
                  onClick={() => onChange(moveItem(items, itemIndex, 1))}
                >
                  Descendre
                </button>
                <button
                  type="button"
                  className="min-h-11 rounded-lg border border-terracotta/40 bg-white px-3 text-sm font-medium text-terracotta"
                  aria-label={`Retirer le point ${item.name || itemIndex + 1} de ${ownerLabel}`}
                  onClick={() => onChange(items.filter((_, current) => current !== itemIndex))}
                >
                  Retirer
                </button>
              </div>
              <label className="block text-sm font-medium text-forest-dark" htmlFor={`${idPrefix}-item-${itemIndex}-name`}>
                Intitulé
                <input
                  id={`${idPrefix}-item-${itemIndex}-name`}
                  value={item.name}
                  maxLength={MAX_MATERIEL_ITEM_NAME}
                  onChange={(event) =>
                    onChange(items.map((entry, index) => (index === itemIndex ? { ...entry, name: event.target.value } : entry)))
                  }
                  className={`${fieldClass} mt-1`}
                />
              </label>
              {!item.name.trim() && <p className="mt-1 text-sm text-terracotta">Indiquez un intitulé pour ce point.</p>}
              <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${idPrefix}-item-${itemIndex}-detail`}>
                Précision
                <input
                  id={`${idPrefix}-item-${itemIndex}-detail`}
                  value={item.detail}
                  maxLength={MAX_MATERIEL_ITEM_DETAIL}
                  onChange={(event) =>
                    onChange(items.map((entry, index) => (index === itemIndex ? { ...entry, detail: event.target.value } : entry)))
                  }
                  className={`${fieldClass} mt-1`}
                />
              </label>
              {(item.name.trim() || item.detail.trim()) && (
                <p className="mt-2 text-sm text-bark-muted">
                  Le client verra « {item.name.trim() || "…"}
                  {item.detail.trim() ? ` — ${item.detail.trim()}` : ""} ».
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="mt-3 min-h-11 rounded-lg border border-sand-300 bg-white px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
        disabled={items.length >= MAX_MATERIEL_ITEMS}
        onClick={() => onChange([...items, { name: "", detail: "" }])}
      >
        Ajouter un point
      </button>
    </div>
  );
}

export function MaterielAdmin({
  machines,
  hidden,
  page,
  groups,
  photosFor,
  photosForGallery,
  onChange,
  onPageChange,
  onGroupsChange,
  onAddPhoto,
  onMovePhoto,
  onRemovePhoto,
  onAltPhoto,
}: {
  machines: MaterielMachine[];
  hidden: MaterielMachine[];
  page: MaterielPageCopy;
  groups: MaterielGroup[];
  photosFor: (machineId: string) => AdminPhoto[];
  photosForGallery: (galleryId: string) => AdminPhoto[];
  onChange: (machines: MaterielMachine[], hidden: MaterielMachine[]) => void;
  onPageChange: (page: MaterielPageCopy) => void;
  onGroupsChange: (groups: MaterielGroup[]) => void;
  onAddPhoto: (galleryId: string, file: File) => void;
  onMovePhoto: (galleryId: string, index: number, direction: -1 | 1) => void;
  onRemovePhoto: (galleryId: string, src: string) => void;
  onAltPhoto: (galleryId: string, src: string, alt: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [subsectionTitle, setSubsectionTitle] = useState("");
  const [subsectionText, setSubsectionText] = useState("");
  const [subsectionError, setSubsectionError] = useState<string | null>(null);
  const [removedAt, setRemovedAt] = useState<Record<string, number>>({});
  const [amounts, setAmounts] = useState<Record<string, boolean>>({});

  function update(id: string, patch: Partial<Pick<MaterielMachine, "title" | "text" | "price" | "items">>) {
    onChange(
      machines.map((machine) => (machine.id === id ? { ...machine, ...patch } : machine)),
      hidden,
    );
  }

  function itemsError(items: MaterielItem[] | undefined): string | null {
    try {
      normalizeMaterielItems(items ?? []);
      return null;
    } catch (caught) {
      return caught instanceof PricePatchError ? caught.message : "Un point de la fiche est invalide.";
    }
  }

  function remove(machine: MaterielMachine) {
    if (machines.length <= 1) return;
    if (itemsError(machine.items)) return;
    onChange(
      machines.filter((item) => item.id !== machine.id),
      [...hidden, machine],
    );
  }

  function restore(machine: MaterielMachine) {
    const defaults = MATERIEL_MACHINES.map((item) => item.id);
    const defaultIndex = defaults.indexOf(machine.id);
    const next = [...machines];
    if (defaultIndex < 0) next.push(machine);
    else {
      const later = next.findIndex((item) => defaults.indexOf(item.id) > defaultIndex);
      next.splice(later === -1 ? next.length : later, 0, machine);
    }
    onChange(next, hidden.filter((item) => item.id !== machine.id));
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
    const extraCount = [...machines, ...hidden].filter((machine) => !machine.builtin).length;
    if (extraCount >= MAX_MATERIEL_EXTRAS) {
      setFormError("Il y a déjà trop de matériels ajoutés.");
      return;
    }
    const used = new Set([...machines, ...hidden].map((machine) => machine.id));
    onChange(
      [
        ...machines,
        { id: nextMachineId(name, used), title: name, text: description, price: "", items: [], builtin: false },
      ],
      hidden,
    );
    setTitle("");
    setText("");
    setFormError(null);
  }

  function updateGroup(groupId: string, patch: Partial<Pick<MaterielGroup, "title" | "subsections" | "hiddenSubsections">>) {
    onGroupsChange(groups.map((group) => (group.id === groupId ? { ...group, ...patch } : group)));
  }

  function updateSubsection(
    group: MaterielGroup,
    subsectionId: string,
    patch: Partial<Pick<MaterielSubsection, "title" | "text" | "items">>,
  ) {
    updateGroup(group.id, {
      subsections: group.subsections.map((item) => (item.id === subsectionId ? { ...item, ...patch } : item)),
      hiddenSubsections: (group.hiddenSubsections ?? []).map((item) =>
        item.id === subsectionId ? { ...item, ...patch } : item,
      ),
    });
  }

  function moveSubsection(group: MaterielGroup, index: number, direction: -1 | 1) {
    updateGroup(group.id, { subsections: moveItem(group.subsections, index, direction) });
  }

  function subsectionReady(subsection: MaterielSubsection): boolean {
    return Boolean(subsection.title.trim() && subsection.text.trim() && !itemsError(subsection.items));
  }

  function restoreIndex(group: MaterielGroup, subsection: MaterielSubsection): number {
    const remembered = removedAt[subsection.id];
    if (remembered != null) return Math.min(remembered, group.subsections.length);
    const defaults = MATERIEL_GROUPS.find((item) => item.id === group.id)?.subsections ?? [];
    const defaultIndex = defaults.findIndex((item) => item.id === subsection.id);
    if (defaultIndex < 0) return group.subsections.length;
    const later = group.subsections.findIndex((item) => defaults.findIndex((base) => base.id === item.id) > defaultIndex);
    return later === -1 ? group.subsections.length : later;
  }

  function removeSubsection(group: MaterielGroup, subsection: MaterielSubsection) {
    if (!subsectionReady(subsection)) return;
    const index = group.subsections.findIndex((item) => item.id === subsection.id);
    if (index >= 0) setRemovedAt((current) => ({ ...current, [subsection.id]: index }));
    updateGroup(group.id, {
      subsections: group.subsections.filter((item) => item.id !== subsection.id),
      hiddenSubsections: [...(group.hiddenSubsections ?? []), subsection],
    });
  }

  function restoreSubsection(group: MaterielGroup, subsection: MaterielSubsection) {
    if (group.subsections.length >= MAX_MATERIEL_SUBSECTIONS) return;
    const next = [...group.subsections];
    next.splice(restoreIndex(group, subsection), 0, subsection);
    updateGroup(group.id, {
      subsections: next,
      hiddenSubsections: (group.hiddenSubsections ?? []).filter((item) => item.id !== subsection.id),
    });
  }

  function addSubsection(group: MaterielGroup) {
    const name = subsectionTitle.trim();
    const description = subsectionText.trim();
    if (name.length < 2) {
      setSubsectionError("Indiquez un titre.");
      return;
    }
    if (description.length < 2) {
      setSubsectionError("Indiquez une description.");
      return;
    }
    if (group.subsections.length >= MAX_MATERIEL_SUBSECTIONS) {
      setSubsectionError("Il y a déjà trop de fiches dans cette section.");
      return;
    }
    const extraCount = [...group.subsections, ...(group.hiddenSubsections ?? [])].filter((item) =>
      item.id.startsWith("ferronnerie-"),
    ).length;
    if (extraCount >= MAX_MATERIEL_SUBSECTIONS) {
      setSubsectionError("Il y a déjà trop de fiches ajoutées dans cette section.");
      return;
    }
    const used = new Set([
      ...group.subsections.map((item) => item.id),
      ...(group.hiddenSubsections ?? []).map((item) => item.id),
    ]);
    updateGroup(group.id, {
      subsections: [...group.subsections, { id: nextMaterielSubsectionId(name, used), title: name, text: description, items: [] }],
    });
    setSubsectionTitle("");
    setSubsectionText("");
    setSubsectionError(null);
  }

  return (
    <div className="space-y-8">
      <p className="max-w-2xl text-sm text-bark-muted">
        Ajoutez un matériel, changez son ordre, son nom, sa description, les points de la fiche, ses photos et, si vous le souhaitez, son prix. Le bouton Masquer sur le site le retire de la page sans l’effacer.
        Le premier de la liste apparaît en haut de la page. Le prix vide n’apparaît pas sur le site.
        Une ligne vide dans la description crée un nouveau paragraphe.
        Les fiches Ferronnerie se trouvent sous l’atelier, ou via le lien Aller à la ferronnerie.
      </p>
      <p className="text-sm">
        <a href="/materiel" target="_blank" rel="noreferrer" className="font-medium text-forest underline-offset-2 hover:underline">
          Voir la page publiée
        </a>
        {groups.some((group) => group.id === "ferronnerie") && (
          <>
            {" · "}
            <a href="#admin-ferronnerie" className="font-medium text-forest underline-offset-2 hover:underline">
              Aller à la ferronnerie
            </a>
          </>
        )}
        {hidden.length > 0 && (
          <>
            {" · "}
            <a href="#admin-materiel-hidden" className="font-medium text-forest underline-offset-2 hover:underline">
              Voir les fiches masquées
            </a>
          </>
        )}
      </p>
      <section className="rounded-xl border border-sand-300 bg-white p-4">
        <h2 className="font-display text-xl font-semibold text-forest-dark">Haut de la page</h2>
        <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="materiel-intro-title">
          Titre
          <input
            id="materiel-intro-title"
            value={page.introTitle}
            onChange={(event) => onPageChange({ ...page, introTitle: event.target.value })}
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="materiel-intro-text">
          Texte d’introduction
          <textarea
            id="materiel-intro-text"
            rows={5}
            value={page.introText}
            onChange={(event) => onPageChange({ ...page, introText: event.target.value })}
            className={`${fieldClass} mt-1`}
          />
        </label>
      </section>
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
          <section key={machine.id} id={`admin-materiel-${machine.id}`} className="scroll-mt-24 rounded-xl border border-sand-300 bg-white p-4">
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
                  disabled={machines.length <= 1 || Boolean(itemsError(machine.items))}
                  onClick={() => remove(machine)}
                >
                  Masquer sur le site
                </button>
              </div>
            </div>
            {machines.length <= 1 && (
              <p className="mt-2 text-sm text-bark-muted">Il doit rester au moins une fiche visible.</p>
            )}
            {itemsError(machine.items) && (
              <p className="mt-2 text-sm text-terracotta">Corrigez d’abord les points de la fiche avant de la masquer.</p>
            )}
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
                rows={8}
                value={machine.text}
                onChange={(event) => update(machine.id, { text: event.target.value })}
                className={`${fieldClass} mt-1`}
              />
            </label>
            <PointsEditor
              idPrefix={machine.id}
              ownerLabel={machine.title}
              items={machine.items}
              onChange={(items) => update(machine.id, { items })}
            />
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
            {groups
              .filter((group) => group.machineId === machine.id)
              .map((group) => (
                <div key={group.id} id={`admin-${group.id}`} className="mt-6 scroll-mt-24 space-y-4 border-t border-sand-200 pt-4">
                  <h3 className="font-display text-lg font-semibold text-forest-dark">{group.title}</h3>
                  <p className="text-sm text-bark-muted">
                    Ces fiches apparaissent sous l’atelier, dans l’ordre ci-dessous. Vous pouvez en ajouter, en masquer ou changer l’ordre.
                  </p>
                  <label className="block text-sm font-medium text-forest-dark" htmlFor={`${group.id}-title`}>
                    Titre de la section
                    <input
                      id={`${group.id}-title`}
                      value={group.title}
                      maxLength={180}
                      onChange={(event) => updateGroup(group.id, { title: event.target.value })}
                      className={`${fieldClass} mt-1`}
                    />
                  </label>
                  {!group.title.trim() && (
                    <p className="text-sm text-terracotta">Indiquez un titre pour cette section.</p>
                  )}
                  {group.subsections.length === 0 ? (
                    <p className="text-sm text-bark-muted">Aucune fiche pour l’instant. Ajoutez-en une ci-dessous.</p>
                  ) : (
                    group.subsections.map((subsection, subsectionIndex) => {
                      const subsectionGalleryId = materielGalleryId(materielSubsectionGalleryKey(subsection.id));
                      const subsectionGallery: AdminGallery = {
                        id: subsectionGalleryId,
                        categoryId: "page-materiel",
                        label: "Photos",
                        coverIndex: 0,
                        images: [],
                      };
                      return (
                        <div key={subsection.id} className="rounded-lg border border-sand-300 bg-sand-200/30 p-3">
                          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                            <p className="text-sm font-medium text-forest-dark">{subsection.title.trim() || "Nouvelle fiche"}</p>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                className="min-h-11 rounded-lg border border-sand-300 bg-white px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
                                disabled={subsectionIndex === 0}
                                aria-label={`Monter ${subsection.title || "la fiche"}`}
                                onClick={() => moveSubsection(group, subsectionIndex, -1)}
                              >
                                Monter
                              </button>
                              <button
                                type="button"
                                className="min-h-11 rounded-lg border border-sand-300 bg-white px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
                                disabled={subsectionIndex === group.subsections.length - 1}
                                aria-label={`Descendre ${subsection.title || "la fiche"}`}
                                onClick={() => moveSubsection(group, subsectionIndex, 1)}
                              >
                                Descendre
                              </button>
                              <button
                                type="button"
                                className="min-h-11 rounded-lg border border-terracotta/40 bg-white px-3 text-sm font-medium text-terracotta disabled:opacity-40"
                                disabled={!subsectionReady(subsection)}
                                aria-label={`Retirer ${subsection.title || "la fiche"}`}
                                onClick={() => removeSubsection(group, subsection)}
                              >
                                Masquer sur le site
                              </button>
                            </div>
                          </div>
                          {itemsError(subsection.items) && (
                            <p className="mb-3 text-sm text-terracotta">Corrigez d’abord les points de la fiche avant de la masquer.</p>
                          )}
                          <label className="block text-sm font-medium text-forest-dark" htmlFor={`${subsection.id}-title`}>
                            Titre
                            <input
                              id={`${subsection.id}-title`}
                              value={subsection.title}
                              maxLength={180}
                              onChange={(event) => updateSubsection(group, subsection.id, { title: event.target.value })}
                              className={`${fieldClass} mt-1`}
                            />
                          </label>
                          {!subsection.title.trim() && (
                            <p className="mt-1 text-sm text-terracotta">Indiquez un titre pour cette fiche.</p>
                          )}
                          <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${subsection.id}-text`}>
                            Description
                            <textarea
                              id={`${subsection.id}-text`}
                              rows={4}
                              value={subsection.text}
                              maxLength={1200}
                              onChange={(event) => updateSubsection(group, subsection.id, { text: event.target.value })}
                              className={`${fieldClass} mt-1`}
                            />
                          </label>
                          {!subsection.text.trim() && (
                            <p className="mt-1 text-sm text-terracotta">Indiquez une description pour cette fiche.</p>
                          )}
                          {subsection.text.trim() === "Description à compléter." && (
                            <p className="mt-1 text-sm text-terracotta">Cette description est encore provisoire. Remplacez-la avant de publier.</p>
                          )}
                          <PointsEditor
                            idPrefix={subsection.id}
                            ownerLabel={subsection.title || "cette fiche"}
                            items={subsection.items ?? []}
                            onChange={(items) => updateSubsection(group, subsection.id, { items })}
                          />
                          <div className="mt-3">
                            <PhotoGalleryEditor
                              galleries={[subsectionGallery]}
                              photos={{ [subsectionGalleryId]: photosForGallery(subsectionGalleryId) }}
                              onAdd={onAddPhoto}
                              onMove={onMovePhoto}
                              onRemove={onRemovePhoto}
                              onAlt={onAltPhoto}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                  {(group.hiddenSubsections ?? []).length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-forest-dark">Masquées sur le site</h4>
                      <ul className="mt-2 space-y-3">
                        {(group.hiddenSubsections ?? []).map((subsection) => (
                          <li key={subsection.id} className="rounded-lg border border-sand-300 bg-white p-3">
                            <div className="flex items-center justify-end gap-3">
                              <button
                                type="button"
                                className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
                                disabled={group.subsections.length >= MAX_MATERIEL_SUBSECTIONS}
                                onClick={() => restoreSubsection(group, subsection)}
                              >
                                Afficher sur le site
                              </button>
                            </div>
                            <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${subsection.id}-hidden-title`}>
                              Titre
                              <input
                                id={`${subsection.id}-hidden-title`}
                                value={subsection.title}
                                maxLength={180}
                                onChange={(event) => updateSubsection(group, subsection.id, { title: event.target.value })}
                                className={`${fieldClass} mt-1`}
                              />
                            </label>
                            <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${subsection.id}-hidden-text`}>
                              Description
                              <textarea
                                id={`${subsection.id}-hidden-text`}
                                rows={4}
                                value={subsection.text}
                                maxLength={1200}
                                onChange={(event) => updateSubsection(group, subsection.id, { text: event.target.value })}
                                className={`${fieldClass} mt-1`}
                              />
                            </label>
                            <PointsEditor
                              idPrefix={`${subsection.id}-hidden`}
                              ownerLabel={subsection.title || "cette fiche"}
                              items={subsection.items ?? []}
                              onChange={(items) => updateSubsection(group, subsection.id, { items })}
                            />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="rounded-lg border border-dashed border-sand-300 bg-white p-3">
                    <h4 className="text-sm font-medium text-forest-dark">Ajouter une fiche</h4>
                    <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${group.id}-new-title`}>
                      Titre
                      <input
                        id={`${group.id}-new-title`}
                        value={subsectionTitle}
                        maxLength={180}
                        onChange={(event) => setSubsectionTitle(event.target.value)}
                        className={`${fieldClass} mt-1`}
                      />
                    </label>
                    <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${group.id}-new-text`}>
                      Description
                      <textarea
                        id={`${group.id}-new-text`}
                        rows={4}
                        value={subsectionText}
                        maxLength={1200}
                        onChange={(event) => setSubsectionText(event.target.value)}
                        className={`${fieldClass} mt-1`}
                      />
                    </label>
                    {subsectionError && <p className="mt-2 text-sm text-terracotta">{subsectionError}</p>}
                    <button
                      type="button"
                      onClick={() => addSubsection(group)}
                      disabled={group.subsections.length >= MAX_MATERIEL_SUBSECTIONS}
                      className="mt-4 min-h-11 rounded-lg bg-forest px-4 text-sm font-medium text-white disabled:opacity-40"
                    >
                      Ajouter cette fiche
                    </button>
                    <p className="mt-2 text-sm text-bark-muted">Vous pourrez ajouter les photos juste après.</p>
                  </div>
                </div>
              ))}
          </section>
        );
      })}

      {hidden.length > 0 && (
        <section id="admin-materiel-hidden" className="scroll-mt-24">
          <h2 className="font-display text-xl font-semibold text-forest-dark">Masquées sur le site</h2>
          <ul className="mt-3 space-y-3">
            {hidden.map((machine) => (
              <li key={machine.id} className="rounded-lg border border-sand-300 bg-white p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-forest-dark">{machine.title}</span>
                  <button
                    type="button"
                    className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark"
                    onClick={() => restore(machine)}
                  >
                    Afficher sur le site
                  </button>
                </div>
                <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${machine.id}-hidden-title`}>
                  Dénomination
                  <input
                    id={`${machine.id}-hidden-title`}
                    value={machine.title}
                    onChange={(event) =>
                      onChange(
                        machines,
                        hidden.map((item) => (item.id === machine.id ? { ...item, title: event.target.value } : item)),
                      )
                    }
                    className={`${fieldClass} mt-1`}
                  />
                </label>
                <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${machine.id}-hidden-text`}>
                  Description
                  <textarea
                    id={`${machine.id}-hidden-text`}
                    rows={4}
                    value={machine.text}
                    onChange={(event) =>
                      onChange(
                        machines,
                        hidden.map((item) => (item.id === machine.id ? { ...item, text: event.target.value } : item)),
                      )
                    }
                    className={`${fieldClass} mt-1`}
                  />
                </label>
                <PointsEditor
                  idPrefix={`${machine.id}-hidden`}
                  ownerLabel={machine.title}
                  items={machine.items}
                  onChange={(items) =>
                    onChange(
                      machines,
                      hidden.map((item) => (item.id === machine.id ? { ...item, items } : item)),
                    )
                  }
                />
                {itemsError(machine.items) && (
                  <p className="mt-2 text-sm text-terracotta">{itemsError(machine.items)}</p>
                )}
                <div className="mt-3">
                  <PhotoGalleryEditor
                    galleries={[{ id: materielGalleryId(machine.id), categoryId: "page-materiel", label: "Photos", coverIndex: 0, images: [] }]}
                    photos={{ [materielGalleryId(machine.id)]: photosFor(machine.id) }}
                    onAdd={onAddPhoto}
                    onMove={onMovePhoto}
                    onRemove={onRemovePhoto}
                    onAlt={onAltPhoto}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {hidden.some((machine) => machine.id === "atelier") &&
        groups
          .filter((group) => group.machineId === "atelier")
          .map((group) => (
            <section key={`hidden-${group.id}`} id={`admin-${group.id}`} className="scroll-mt-24 rounded-xl border border-sand-300 bg-white p-4">
              <h2 className="font-display text-xl font-semibold text-forest-dark">{group.title}</h2>
              <p className="mt-2 text-sm text-bark-muted">
                L’atelier est masqué sur le site. Vous pouvez encore modifier la Ferronnerie ici. Réaffichez l’atelier pour la montrer aux clients.
              </p>
              <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${group.id}-hidden-section-title`}>
                Titre de la section
                <input
                  id={`${group.id}-hidden-section-title`}
                  value={group.title}
                  maxLength={180}
                  onChange={(event) => updateGroup(group.id, { title: event.target.value })}
                  className={`${fieldClass} mt-1`}
                />
              </label>
              {group.subsections.map((subsection) => (
                <div key={subsection.id} className="mt-3 rounded-lg border border-sand-300 bg-sand-200/30 p-3">
                  <label className="block text-sm font-medium text-forest-dark" htmlFor={`${subsection.id}-hidden-atelier-title`}>
                    Titre
                    <input
                      id={`${subsection.id}-hidden-atelier-title`}
                      value={subsection.title}
                      maxLength={180}
                      onChange={(event) => updateSubsection(group, subsection.id, { title: event.target.value })}
                      className={`${fieldClass} mt-1`}
                    />
                  </label>
                  <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${subsection.id}-hidden-atelier-text`}>
                    Description
                    <textarea
                      id={`${subsection.id}-hidden-atelier-text`}
                      rows={4}
                      value={subsection.text}
                      maxLength={1200}
                      onChange={(event) => updateSubsection(group, subsection.id, { text: event.target.value })}
                      className={`${fieldClass} mt-1`}
                    />
                  </label>
                  <PointsEditor
                    idPrefix={`${subsection.id}-hidden-atelier`}
                    ownerLabel={subsection.title || "cette fiche"}
                    items={subsection.items ?? []}
                    onChange={(items) => updateSubsection(group, subsection.id, { items })}
                  />
                </div>
              ))}
            </section>
          ))}

      <section className="rounded-xl border border-sand-300 bg-white p-4">
        <h2 className="font-display text-xl font-semibold text-forest-dark">Bas de la page</h2>
        <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="materiel-cta-eyebrow">
          Petit titre
          <input
            id="materiel-cta-eyebrow"
            value={page.ctaEyebrow}
            onChange={(event) => onPageChange({ ...page, ctaEyebrow: event.target.value })}
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="materiel-cta-title">
          Titre
          <input
            id="materiel-cta-title"
            value={page.ctaTitle}
            onChange={(event) => onPageChange({ ...page, ctaTitle: event.target.value })}
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="materiel-cta-text">
          Texte
          <textarea
            id="materiel-cta-text"
            rows={4}
            value={page.ctaText}
            onChange={(event) => onPageChange({ ...page, ctaText: event.target.value })}
            className={`${fieldClass} mt-1`}
          />
        </label>
      </section>

      <section className="rounded-xl border border-dashed border-sand-300 bg-sand-200/40 p-4">
        <h2 className="font-display text-xl font-semibold text-forest-dark">Ajouter un matériel</h2>
        <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="new-materiel-title">
          Dénomination
          <input id="new-materiel-title" value={title} onChange={(event) => setTitle(event.target.value)} className={`${fieldClass} mt-1`} />
        </label>
        <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor="new-materiel-text">
          Description
          <textarea id="new-materiel-text" rows={5} value={text} onChange={(event) => setText(event.target.value)} className={`${fieldClass} mt-1`} />
        </label>
        {formError && <p className="mt-2 text-sm text-terracotta">{formError}</p>}
        <button type="button" onClick={add} className="mt-4 min-h-11 rounded-lg bg-forest px-4 text-sm font-medium text-white">
          Ajouter ce matériel
        </button>
      </section>
    </div>
  );
}
