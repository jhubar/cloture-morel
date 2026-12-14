"use client";

import {
  Ban,
  CircleDashed,
  DoorOpen,
  HelpCircle,
  Minus,
  Mountain,
  TrendingUp,
  Truck,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { TextAreaField, TextField } from "@/components/forms/FormField";
import { OptionCardGroup } from "@/components/forms/installation/OptionCardGroup";
import type { InstallationFormState } from "@/components/forms/installation/types";
import { getPoseJourney } from "@/lib/pose-journey";

interface StepTerrainProps {
  state: InstallationFormState;
  errors: Record<string, string>;
  onChange: (patch: Partial<InstallationFormState>) => void;
}

const OPTION_ICONS: Record<string, LucideIcon> = {
  oui: DoorOpen,
  non: Ban,
  facile: Truck,
  difficile: TriangleAlert,
  inconnu: HelpCircle,
  partiel: CircleDashed,
  plat: Minus,
  leger: TrendingUp,
  important: Mountain,
};

export function StepTerrain({ state, errors, onChange }: StepTerrainProps) {
  const set = (key: keyof InstallationFormState, value: string) =>
    onChange({ [key]: value });
  const journey = getPoseJourney();
  const intro = journey.steps.find((step) => step.id === "terrain")?.intro;

  return (
    <fieldset className="space-y-7">
      <legend className="sr-only">État du terrain</legend>
      {intro && <p className="text-sm text-bark-muted">{intro}</p>}
      {journey.questions.map((item) => (
        <div key={item.id} className="space-y-3">
          <OptionCardGroup
            name={item.id}
            legend={item.legend}
            helper={item.helper || undefined}
            options={item.options.map((option) => ({
              value: option.value,
              label: option.label,
              icon: OPTION_ICONS[option.value] ?? HelpCircle,
            }))}
            columnsClassName={item.options.length === 2 ? "sm:grid-cols-2" : undefined}
            value={String(state[item.id as keyof InstallationFormState] ?? "")}
            onChange={(value) => set(item.id as keyof InstallationFormState, value)}
          />
          {item.id === "hasBarriers" && state.hasBarriers === "oui" && (
            <TextField
              label="Précisions sur les barrières"
              name="barriersDetails"
              placeholder="Ex. 2 barrières de 3 m — galvanisées, 1 portail bois de 4 m…"
              value={state.barriersDetails}
              onChange={(event) => set("barriersDetails", event.target.value)}
              error={errors.barriersDetails}
            />
          )}
        </div>
      ))}
      <TextAreaField
        label="Présence d'objets sensibles dans le sol (optionnel)"
        name="undergroundHazards"
        placeholder="Ex. tuyaux d'eau, câbles électriques, drains… Indiquez leur emplacement approximatif."
        rows={2}
        value={state.undergroundHazards}
        onChange={(event) => set("undergroundHazards", event.target.value)}
        error={errors.undergroundHazards}
      />
    </fieldset>
  );
}
