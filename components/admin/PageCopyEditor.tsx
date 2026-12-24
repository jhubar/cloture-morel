"use client";

import type { CopyItem } from "@/lib/page-copy";

const fieldClass =
  "w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30";

export function PageCopyEditor({
  intro,
  groups,
  onChange,
  onMove,
}: {
  intro: string;
  groups: { id: string; title: string; hint: string; items: CopyItem[] }[];
  onChange: (groupId: string, itemId: string, patch: Partial<Pick<CopyItem, "title" | "text">>) => void;
  onMove?: (groupId: string, index: number, direction: -1 | 1) => void;
}) {
  return (
    <div className="space-y-8">
      <p className="max-w-2xl text-sm text-bark-muted">{intro}</p>
      {groups.map((group) => (
        <section key={group.id}>
          <h2 className="font-display text-xl font-semibold text-forest-dark">{group.title}</h2>
          <p className="mt-1 text-sm text-bark-muted">{group.hint}</p>
          <div className="mt-4 space-y-3">
            {group.items.map((item, index) => (
              <div key={item.id} className="rounded-xl border border-sand-300 bg-white p-4">
                {onMove && (
                  <div className="mb-3 flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
                      disabled={index === 0}
                      aria-label={`Monter ${item.title}`}
                      onClick={() => onMove(group.id, index, -1)}
                    >
                      Monter
                    </button>
                    <button
                      type="button"
                      className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark disabled:opacity-40"
                      disabled={index === group.items.length - 1}
                      aria-label={`Descendre ${item.title}`}
                      onClick={() => onMove(group.id, index, 1)}
                    >
                      Descendre
                    </button>
                  </div>
                )}
                <label className="block text-sm font-medium text-forest-dark" htmlFor={`${group.id}-${item.id}-title`}>
                  Dénomination
                  <input
                    id={`${group.id}-${item.id}-title`}
                    value={item.title}
                    onChange={(event) => onChange(group.id, item.id, { title: event.target.value })}
                    className={`${fieldClass} mt-1`}
                  />
                </label>
                <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${group.id}-${item.id}-text`}>
                  Description
                  <textarea
                    id={`${group.id}-${item.id}-text`}
                    rows={3}
                    value={item.text}
                    onChange={(event) => onChange(group.id, item.id, { text: event.target.value })}
                    className={`${fieldClass} mt-1`}
                  />
                </label>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
