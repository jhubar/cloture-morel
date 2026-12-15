"use client";

import type { PdfField, PdfZone } from "@/lib/pdf-documents";
import { sampleValue } from "@/lib/pdf-documents";

interface PdfLayoutAdminProps {
  documentId: "catalogue" | "pose";
  zones: PdfZone[];
  onChange: (zones: PdfZone[]) => void;
}

export function PdfLayoutAdmin({ documentId, zones, onChange }: PdfLayoutAdminProps) {
  const updateZone = (zoneId: string, fields: PdfField[]) =>
    onChange(zones.map((zone) => (zone.id === zoneId ? { ...zone, fields } : zone)));

  return (
    <div className="space-y-4">
      <p className="text-sm text-bark-muted">
        Voici les informations reprises dans le PDF. Cochez celles à garder, renommez-les et changez leur ordre.
        Le document envoyé suit cette mise en page après publication.
      </p>
      <div className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-sand-300 bg-white p-4 shadow-sm sm:p-6">
        {zones.map((zone) => (
          <section key={zone.id} className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-forest">{zone.title}</h3>
            {zone.id === "lignes" || zone.id === "clotures" ? (
              <div className="overflow-x-auto rounded-lg border border-sand-200">
                <div className="flex min-w-max">
                  {zone.fields.filter((field) => field.enabled).map((field) => (
                    <div key={field.id} className="min-w-28 flex-1 bg-forest px-2 py-1 text-xs font-semibold text-white">
                      {field.label}
                    </div>
                  ))}
                </div>
                <div className="flex min-w-max">
                  {zone.fields.filter((field) => field.enabled).map((field) => (
                    <div key={field.id} className="min-w-28 flex-1 px-2 py-2 text-xs text-bark">
                      {sampleValue(documentId, field.id, zone.id)}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-1 text-sm text-bark">
                {zone.fields.filter((field) => field.enabled).map((field) => (
                  <p key={field.id}>
                    {field.id === "titre" ? (
                      <span className="font-semibold text-terracotta">{field.label}</span>
                    ) : (
                      <>
                        <span className="text-bark-muted">{field.label} : </span>
                        {sampleValue(documentId, field.id, zone.id)}
                      </>
                    )}
                  </p>
                ))}
              </div>
            )}
            <ul className="space-y-2">
              {zone.fields.map((field, index) => (
                <li key={field.id} className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={field.enabled}
                      onChange={() =>
                        updateZone(
                          zone.id,
                          zone.fields.map((item) => (item.id === field.id ? { ...item, enabled: !item.enabled } : item)),
                        )
                      }
                    />
                    Afficher
                  </label>
                  <input
                    className="min-w-40 flex-1 rounded-lg border border-sand-300 px-3 py-1.5 text-sm"
                    value={field.label}
                    aria-label={`Nom de ${field.label}`}
                    onChange={(event) =>
                      updateZone(
                        zone.id,
                        zone.fields.map((item) => (item.id === field.id ? { ...item, label: event.target.value } : item)),
                      )
                    }
                  />
                  <button type="button" className="text-sm underline" disabled={index === 0} onClick={() => updateZone(zone.id, move(zone.fields, index, -1))}>
                    Monter
                  </button>
                  <button
                    type="button"
                    className="text-sm underline"
                    disabled={index === zone.fields.length - 1}
                    onClick={() => updateZone(zone.id, move(zone.fields, index, 1))}
                  >
                    Descendre
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function move(fields: PdfField[], index: number, direction: -1 | 1): PdfField[] {
  const target = index + direction;
  if (target < 0 || target >= fields.length) return fields;
  const next = [...fields];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}
