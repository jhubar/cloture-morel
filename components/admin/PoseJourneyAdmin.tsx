"use client";

import { useState } from "react";
import type { AdminPhoto } from "@/components/admin/PhotoGalleryEditor";
import {
  nextPoseId,
  poseFenceCatalogueGalleryId,
  poseFenceGalleryId,
  poseJourneyModel,
  type PoseAnimal,
  type PoseFence,
  type PoseGoal,
  type PoseJourneyModel,
  type PoseQuestion,
} from "@/lib/pose-journey";

const fieldClass =
  "w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30";

function restoreByOrder<T extends { id: string }>(items: T[], item: T, defaults: string[]): T[] {
  const defaultIndex = defaults.indexOf(item.id);
  if (defaultIndex < 0) return [...items, item];
  const later = items.findIndex((entry) => defaults.indexOf(entry.id) > defaultIndex);
  const next = [...items];
  next.splice(later === -1 ? next.length : later, 0, item);
  return next;
}

interface PoseJourneyAdminProps {
  journey: PoseJourneyModel;
  photosFor: (galleryId: string) => AdminPhoto[];
  onAddPhoto: (galleryId: string, file: File) => void;
  onRemovePhoto: (galleryId: string, src: string) => void;
  onAltPhoto: (galleryId: string, src: string, alt: string) => void;
  onChange: (journey: PoseJourneyModel) => void;
}

export function PoseJourneyAdmin({ journey, photosFor, onAddPhoto, onRemovePhoto, onAltPhoto, onChange }: PoseJourneyAdminProps) {
  const fences = journey.fences;
  const usedGoalIds = new Set([...journey.goals, ...journey.hiddenGoals].map((item) => item.id));
  const usedAnimalIds = new Set([...journey.animals, ...journey.hiddenAnimals].map((item) => item.id));
  const usedFenceIds = new Set([...journey.fences, ...journey.hiddenFences].map((item) => item.id));

  return (
    <div className="space-y-6">
      <p className="text-sm text-bark-muted">
        Réglez ici le parcours du devis pose, étape par étape : questions, propositions, photos et matériel annoncé au client.
        Utilisez Monter et Descendre pour changer l’ordre d’affichage. Le premier de chaque liste apparaît en premier.
      </p>
      <details open className="rounded-2xl border border-sand-300 bg-white p-4">
        <summary className="cursor-pointer text-lg font-semibold text-forest-dark">1. Projet</summary>
        <div className="mt-4 space-y-4">
          <StepFields journey={journey} stepId="projet" onChange={onChange} />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-bark-muted">Questions de guidage</h3>
          {journey.goals.map((goal, index) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              fences={fences}
              index={index}
              total={journey.goals.length}
              onMove={(direction) => onChange({ ...journey, goals: moveItem(journey.goals, index, direction) })}
              onChange={(next) => onChange({ ...journey, goals: journey.goals.map((item) => (item.id === goal.id ? next : item)) })}
              onHide={() => onChange({ ...journey, goals: journey.goals.filter((item) => item.id !== goal.id), hiddenGoals: [...journey.hiddenGoals, goal] })}
            />
          ))}
          <Adder
            label="Ajouter une question"
            placeholder="Ex. Protéger un potager"
            onAdd={(label) => {
              const id = nextPoseId("pose-goal", label, usedGoalIds);
              const goal: PoseGoal = { id, label, helper: "", needsAnimal: false, builtin: false, fenceTypeIds: [], reason: "", usageHint: "" };
              onChange({ ...journey, goals: [...journey.goals, goal] });
            }}
          />
          <RestoreList
            title="Questions masquées"
            items={journey.hiddenGoals.map((goal) => ({ id: goal.id, label: goal.label }))}
            onRestore={(id) => {
              const goal = journey.hiddenGoals.find((item) => item.id === id);
              if (!goal) return;
              onChange({
                ...journey,
                hiddenGoals: journey.hiddenGoals.filter((item) => item.id !== id),
                goals: restoreByOrder(journey.goals, goal, poseJourneyModel().goals.map((item) => item.id)),
              });
            }}
          />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-bark-muted">Animaux</h3>
          {journey.animals.map((animal, index) => (
            <AnimalCard
              key={animal.id}
              animal={animal}
              fences={fences}
              index={index}
              total={journey.animals.length}
              onMove={(direction) => onChange({ ...journey, animals: moveItem(journey.animals, index, direction) })}
              onChange={(next) => onChange({ ...journey, animals: journey.animals.map((item) => (item.id === animal.id ? next : item)) })}
              onHide={() => onChange({ ...journey, animals: journey.animals.filter((item) => item.id !== animal.id), hiddenAnimals: [...journey.hiddenAnimals, animal] })}
            />
          ))}
          <Adder
            label="Ajouter un animal"
            placeholder="Ex. Cervidés"
            onAdd={(label) => {
              const id = nextPoseId("pose-animal", label, usedAnimalIds);
              const animal: PoseAnimal = { id, label, builtin: false, fenceTypeIds: [], reason: "", usageHint: "" };
              onChange({ ...journey, animals: [...journey.animals, animal] });
            }}
          />
          <RestoreList
            title="Animaux masqués"
            items={journey.hiddenAnimals.map((animal) => ({ id: animal.id, label: animal.label }))}
            onRestore={(id) => {
              const animal = journey.hiddenAnimals.find((item) => item.id === id);
              if (!animal) return;
              onChange({
                ...journey,
                hiddenAnimals: journey.hiddenAnimals.filter((item) => item.id !== id),
                animals: restoreByOrder(journey.animals, animal, poseJourneyModel().animals.map((item) => item.id)),
              });
            }}
          />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-bark-muted">Propositions de clôture</h3>
          {journey.fences.map((fence, index) => (
            <FenceCard
              key={fence.id}
              fence={fence}
              photos={photosFor(poseFenceGalleryId(fence.id))}
              index={index}
              total={journey.fences.length}
              onMove={(direction) => onChange({ ...journey, fences: moveItem(journey.fences, index, direction) })}
              onAddPhoto={onAddPhoto}
              onRemovePhoto={onRemovePhoto}
              onAltPhoto={onAltPhoto}
              onChange={(next) => onChange({ ...journey, fences: journey.fences.map((item) => (item.id === fence.id ? next : item)) })}
              onHide={() => onChange({ ...journey, fences: journey.fences.filter((item) => item.id !== fence.id), hiddenFences: [...journey.hiddenFences, fence] })}
            />
          ))}
          <Adder
            label="Ajouter une proposition"
            placeholder="Ex. Clôture de jardin"
            onAdd={(label) => {
              const id = nextPoseId("pose-fence", label, usedFenceIds);
              const fence: PoseFence = { id, label, helper: "", forWhom: "", materials: "", measureKind: "linear", asksHeight: false, advisory: false, builtin: false, image: null };
              onChange({ ...journey, fences: [...journey.fences, fence] });
            }}
          />
          <RestoreList
            title="Propositions masquées"
            items={journey.hiddenFences.map((fence) => ({ id: fence.id, label: fence.label }))}
            onRestore={(id) => {
              const fence = journey.hiddenFences.find((item) => item.id === id);
              if (!fence) return;
              onChange({
                ...journey,
                hiddenFences: journey.hiddenFences.filter((item) => item.id !== id),
                fences: restoreByOrder(journey.fences, fence, poseJourneyModel().fences.map((item) => item.id)),
              });
            }}
          />
        </div>
      </details>
      <details className="rounded-2xl border border-sand-300 bg-white p-4">
        <summary className="cursor-pointer text-lg font-semibold text-forest-dark">2. Terrain</summary>
        <div className="mt-4 space-y-4">
          <StepFields journey={journey} stepId="terrain" onChange={onChange} />
          {journey.questions.map((question, index) => (
            <QuestionCard
              key={question.id}
              question={question}
              index={index}
              total={journey.questions.length}
              onMove={(direction) => onChange({ ...journey, questions: moveItem(journey.questions, index, direction) })}
              onChange={(next) => onChange({ ...journey, questions: journey.questions.map((item) => (item.id === question.id ? next : item)) })}
            />
          ))}
        </div>
      </details>
      <details className="rounded-2xl border border-sand-300 bg-white p-4">
        <summary className="cursor-pointer text-lg font-semibold text-forest-dark">3. Photos</summary>
        <div className="mt-4 grid gap-3">
          <StepFields journey={journey} stepId="photos" onChange={onChange} />
          <Field label="Texte au-dessus des photos" value={journey.photoIntro} multiline onChange={(photoIntro) => onChange({ ...journey, photoIntro })} />
          <Field label="Titre de la vue aérienne" value={journey.aerialTitle} onChange={(aerialTitle) => onChange({ ...journey, aerialTitle })} />
          <Field label="Consigne de la vue aérienne" value={journey.aerialText} multiline onChange={(aerialText) => onChange({ ...journey, aerialText })} />
          <Field label="Titre des photos du terrain" value={journey.terrainTitle} onChange={(terrainTitle) => onChange({ ...journey, terrainTitle })} />
          <Field label="Consigne des photos du terrain" value={journey.terrainText} multiline onChange={(terrainText) => onChange({ ...journey, terrainText })} />
          <label className="block text-sm font-medium text-forest-dark">
            Délais proposés
            <textarea
              className={`${fieldClass} mt-1 min-h-24`}
              value={journey.timingOptions.join("\n")}
              onChange={(event) => onChange({ ...journey, timingOptions: event.target.value.split("\n") })}
            />
          </label>
          <p className="text-xs text-bark-muted">Une ligne correspond à un délai. Le client en choisit un.</p>
        </div>
      </details>
      <details className="rounded-2xl border border-sand-300 bg-white p-4">
        <summary className="cursor-pointer text-lg font-semibold text-forest-dark">4. Coordonnées</summary>
        <div className="mt-4 grid gap-3">
          <StepFields journey={journey} stepId="contact" onChange={onChange} />
          <Field label="Texte au-dessus du formulaire" value={journey.contactIntro} multiline onChange={(contactIntro) => onChange({ ...journey, contactIntro })} />
        </div>
      </details>
    </div>
  );
}

function StepFields({ journey, stepId, onChange }: { journey: PoseJourneyModel; stepId: string; onChange: (journey: PoseJourneyModel) => void }) {
  const step = journey.steps.find((item) => item.id === stepId);
  if (!step) return null;
  const update = (patch: Partial<typeof step>) =>
    onChange({ ...journey, steps: journey.steps.map((item) => (item.id === stepId ? { ...item, ...patch } : item)) });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Nom de l'étape" value={step.label} onChange={(label) => update({ label })} />
      <Field label="Texte d’étape" value={step.intro} multiline onChange={(intro) => update({ intro })} />
    </div>
  );
}

function GoalCard({
  goal,
  fences,
  index,
  total,
  onMove,
  onChange,
  onHide,
}: {
  goal: PoseGoal;
  fences: PoseFence[];
  index: number;
  total: number;
  onMove: (direction: -1 | 1) => void;
  onChange: (goal: PoseGoal) => void;
  onHide: () => void;
}) {
  return (
    <article className="space-y-3 rounded-xl border border-sand-200 p-3">
      <MoveButtons label={goal.label} index={index} total={total} onMove={onMove} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <Field label="Intitulé" value={goal.label} onChange={(label) => onChange({ ...goal, label })} />
        <button type="button" className="min-h-11 self-start text-sm text-terracotta-dark underline sm:mt-6" onClick={onHide}>Masquer</button>
      </div>
      <Field label="Aide" value={goal.helper} multiline onChange={(helper) => onChange({ ...goal, helper })} />
      {!goal.needsAnimal && (
        <>
          <FenceChecks selected={goal.fenceTypeIds} fences={fences} onChange={(fenceTypeIds) => onChange({ ...goal, fenceTypeIds })} />
          <Field label="Phrase affichée au client" value={goal.reason} multiline onChange={(reason) => onChange({ ...goal, reason })} />
          <Field label="Usage prérempli" value={goal.usageHint} onChange={(usageHint) => onChange({ ...goal, usageHint })} />
        </>
      )}
      {goal.needsAnimal && <p className="text-xs text-bark-muted">Cette question ouvre ensuite le choix de l&apos;animal.</p>}
    </article>
  );
}

function AnimalCard({
  animal,
  fences,
  index,
  total,
  onMove,
  onChange,
  onHide,
}: {
  animal: PoseAnimal;
  fences: PoseFence[];
  index: number;
  total: number;
  onMove: (direction: -1 | 1) => void;
  onChange: (animal: PoseAnimal) => void;
  onHide: () => void;
}) {
  return (
    <article className="space-y-3 rounded-xl border border-sand-200 p-3">
      <MoveButtons label={animal.label} index={index} total={total} onMove={onMove} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <Field label="Animal" value={animal.label} onChange={(label) => onChange({ ...animal, label })} />
        <button type="button" className="min-h-11 self-start text-sm text-terracotta-dark underline sm:mt-6" onClick={onHide}>Masquer</button>
      </div>
      <FenceChecks selected={animal.fenceTypeIds} fences={fences} onChange={(fenceTypeIds) => onChange({ ...animal, fenceTypeIds })} />
      <Field label="Phrase affichée au client" value={animal.reason} multiline onChange={(reason) => onChange({ ...animal, reason })} />
      <Field label="Usage prérempli" value={animal.usageHint} onChange={(usageHint) => onChange({ ...animal, usageHint })} />
    </article>
  );
}

function FenceCard({
  fence,
  photos,
  index,
  total,
  onMove,
  onAddPhoto,
  onRemovePhoto,
  onAltPhoto,
  onChange,
  onHide,
}: {
  fence: PoseFence;
  photos: AdminPhoto[];
  index: number;
  total: number;
  onMove: (direction: -1 | 1) => void;
  onAddPhoto: (galleryId: string, file: File) => void;
  onRemovePhoto: (galleryId: string, src: string) => void;
  onAltPhoto: (galleryId: string, src: string, alt: string) => void;
  onChange: (fence: PoseFence) => void;
  onHide: () => void;
}) {
  const galleryId = poseFenceGalleryId(fence.id);
  const photo = photos[0];
  return (
    <article className="grid gap-3 rounded-xl border border-sand-200 p-3 sm:grid-cols-[8rem_1fr]">
      <div className="sm:col-span-2">
        <MoveButtons label={fence.label} index={index} total={total} onMove={onMove} />
      </div>
      <div className="space-y-2">
        {photo?.src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.preview || photo.src} alt={photo.alt} className="h-24 w-full rounded-lg object-cover" />
        ) : (
          <div className="grid h-24 place-items-center rounded-lg border border-dashed border-sand-300 text-xs text-bark-muted">Photo</div>
        )}
        {photo && poseFenceCatalogueGalleryId(fence.id) && !photo.src.startsWith("/images/admin/") ? (
          <p className="text-center text-[11px] text-bark-muted">Photo du catalogue</p>
        ) : null}
        <label className="block cursor-pointer text-center text-sm text-forest underline">
          {photo ? "Remplacer" : "Ajouter une photo"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              if (photo) onRemovePhoto(galleryId, photo.src);
              onAddPhoto(galleryId, file);
            }}
          />
        </label>
        {photo && (
          <label className="block text-xs font-medium text-forest-dark">
            Légende
            <input
              value={photo.alt}
              maxLength={240}
              onChange={(event) => onAltPhoto(galleryId, photo.src, event.target.value)}
              className={`${fieldClass} mt-1`}
            />
          </label>
        )}
      </div>
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <Field label="Nom" value={fence.label} onChange={(label) => onChange({ ...fence, label })} />
          <button type="button" className="min-h-11 self-start text-sm text-terracotta-dark underline sm:mt-6" onClick={onHide}>Masquer</button>
        </div>
        <Field label="Aide" value={fence.helper} multiline onChange={(helper) => onChange({ ...fence, helper })} />
        <Field label="Pour qui" value={fence.forWhom} onChange={(forWhom) => onChange({ ...fence, forWhom })} />
        <label className="block text-sm font-medium text-forest-dark">
          Matériel annoncé
          <textarea className={`${fieldClass} mt-1 min-h-20`} value={fence.materials} onChange={(event) => onChange({ ...fence, materials: event.target.value })} />
        </label>
        <label className="block text-sm font-medium text-forest-dark">
          Mesure demandée
          <select
            className={`${fieldClass} mt-1`}
            value={fence.asksHeight && fence.measureKind === "linear" ? "height" : fence.measureKind}
            onChange={(event) => {
              const value = event.target.value;
              if (value === "quantity") onChange({ ...fence, measureKind: "quantity", asksHeight: false });
              else if (value === "height") onChange({ ...fence, measureKind: "linear", asksHeight: true });
              else onChange({ ...fence, measureKind: "linear", asksHeight: false });
            }}
          >
            <option value="linear">Longueur</option>
            <option value="height">Longueur et hauteur</option>
            <option value="quantity">Quantité</option>
          </select>
        </label>
      </div>
    </article>
  );
}

function QuestionCard({
  question,
  index,
  total,
  onMove,
  onChange,
}: {
  question: PoseQuestion;
  index: number;
  total: number;
  onMove: (direction: -1 | 1) => void;
  onChange: (question: PoseQuestion) => void;
}) {
  const used = new Set(question.options.map((option) => option.value));
  return (
    <article className="space-y-3 rounded-xl border border-sand-200 p-3">
      <MoveButtons label={question.legend} index={index} total={total} onMove={onMove} />
      <Field label="Question" value={question.legend} onChange={(legend) => onChange({ ...question, legend })} />
      <Field label="Aide" value={question.helper} onChange={(helper) => onChange({ ...question, helper })} />
      <div className="space-y-2">
        {question.options.map((option, optionIndex) => (
          <div key={option.value} className="flex flex-wrap items-center gap-2">
            <input
              className={fieldClass}
              value={option.label}
              onChange={(event) => onChange({ ...question, options: question.options.map((item) => (item.value === option.value ? { ...item, label: event.target.value } : item)) })}
            />
            <button
              type="button"
              className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
              disabled={optionIndex === 0}
              aria-label={`Monter ${option.label}`}
              onClick={() => onChange({ ...question, options: moveItem(question.options, optionIndex, -1) })}
            >
              Monter
            </button>
            <button
              type="button"
              className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
              disabled={optionIndex === question.options.length - 1}
              aria-label={`Descendre ${option.label}`}
              onClick={() => onChange({ ...question, options: moveItem(question.options, optionIndex, 1) })}
            >
              Descendre
            </button>
            <button
              type="button"
              className="text-sm text-terracotta-dark underline"
              onClick={() => onChange({ ...question, options: question.options.filter((item) => item.value !== option.value) })}
            >
              Retirer
            </button>
          </div>
        ))}
      </div>
      <Adder
        label="Ajouter une réponse"
        placeholder="Ex. Accès par un chemin"
        onAdd={(label) => {
          const value = nextPoseId("option", label, used);
          onChange({ ...question, options: [...question.options, { value, label, builtin: false }] });
        }}
      />
      <RestoreOptions question={question} onChange={onChange} />
    </article>
  );
}

function RestoreOptions({ question, onChange }: { question: PoseQuestion; onChange: (question: PoseQuestion) => void }) {
  const origin = poseJourneyModel().questions.find((item) => item.id === question.id);
  const missing = origin?.options.filter((option) => !question.options.some((item) => item.value === option.value)) ?? [];
  if (missing.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {missing.map((option) => (
        <button
          key={option.value}
          type="button"
          className="rounded-full border border-sand-300 px-3 py-1 text-sm"
          onClick={() => onChange({ ...question, options: [...question.options, option] })}
        >
          Remettre {option.label}
        </button>
      ))}
    </div>
  );
}

function FenceChecks({ selected, fences, onChange }: { selected: string[]; fences: PoseFence[]; onChange: (ids: string[]) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-forest-dark">Propositions liées</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {fences.filter((fence) => !fence.advisory).map((fence) => {
          const checked = selected.includes(fence.id);
          return (
            <label key={fence.id} className="inline-flex items-center gap-2 rounded-full border border-sand-300 px-3 py-1 text-sm">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onChange(checked ? selected.filter((id) => id !== fence.id) : [...selected, fence.id])}
              />
              {fence.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block flex-1 text-sm font-medium text-forest-dark">
      {label}
      {multiline ? (
        <textarea className={`${fieldClass} mt-1`} rows={3} value={value} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input className={`${fieldClass} mt-1`} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </label>
  );
}

function Adder({ label, placeholder, onAdd }: { label: string; placeholder: string; onAdd: (value: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const next = value.trim();
        if (!next) return;
        onAdd(next);
        setValue("");
      }}
    >
      <label className="min-w-60 flex-1 text-sm font-medium text-forest-dark">
        {label}
        <input className={`${fieldClass} mt-1`} value={value} placeholder={placeholder} onChange={(event) => setValue(event.target.value)} />
      </label>
      <button type="submit" className="rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-white">Ajouter</button>
    </form>
  );
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(index, 1);
  if (!moved) return items;
  next.splice(target, 0, moved);
  return next;
}

function MoveButtons({
  label,
  index,
  total,
  onMove,
}: {
  label: string;
  index: number;
  total: number;
  onMove: (direction: -1 | 1) => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <button
        type="button"
        className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
        disabled={index === 0}
        aria-label={`Monter ${label}`}
        onClick={() => onMove(-1)}
      >
        Monter
      </button>
      <button
        type="button"
        className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
        disabled={index === total - 1}
        aria-label={`Descendre ${label}`}
        onClick={() => onMove(1)}
      >
        Descendre
      </button>
    </div>
  );
}

function RestoreList({ title, items, onRestore }: { title: string; items: { id: string; label: string }[]; onRestore: (id: string) => void }) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-bark-muted">{title}</span>
      {items.map((item) => (
        <button key={item.id} type="button" className="rounded-full border border-sand-300 px-3 py-1 text-sm" onClick={() => onRestore(item.id)}>
          Remettre {item.label}
        </button>
      ))}
    </div>
  );
}
