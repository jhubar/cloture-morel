"use client";

import type { CopyItem } from "@/lib/page-copy";

const fieldClass =
  "w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30";

export function PageCopyEditor({
  intro,
  groups,
  onChange,
  onMove,
  onHide,
  onShow,
}: {
  intro: string;
  groups: { id: string; title: string; hint: string; items: CopyItem[]; hiddenItems?: CopyItem[] }[];
  onChange: (groupId: string, itemId: string, patch: Partial<Pick<CopyItem, "title" | "text">>) => void;
  onMove?: (groupId: string, index: number, direction: -1 | 1) => void;
  onHide?: (groupId: string, itemId: string) => void;
  onShow?: (groupId: string, itemId: string) => void;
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
                <div className="mb-3 flex flex-wrap justify-end gap-2">
                  {onMove && (
                    <>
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
                    </>
                  )}
                  {onHide && (
                    <button
                      type="button"
                      className="min-h-11 rounded-lg border border-terracotta/40 px-3 text-sm font-medium text-terracotta disabled:opacity-40"
                      disabled={group.items.length <= 1}
                      aria-label={`Masquer ${item.title} sur le site`}
                      onClick={() => onHide(group.id, item.id)}
                    >
                      Masquer sur le site
                    </button>
                  )}
                </div>
                {onHide && group.items.length <= 1 && (
                  <p className="mb-3 text-sm text-bark-muted">Il doit rester au moins une carte visible.</p>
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
                    rows={6}
                    value={item.text}
                    onChange={(event) => onChange(group.id, item.id, { text: event.target.value })}
                    className={`${fieldClass} mt-1`}
                  />
                </label>
              </div>
            ))}
          </div>
          {onShow && (group.hiddenItems ?? []).length > 0 && (
            <div className="mt-4">
              <h3 id={`${group.id}-hidden`} className="scroll-mt-24 text-sm font-medium text-forest-dark">
                Masquées sur le site
              </h3>
              <ul className="mt-2 space-y-2">
                {(group.hiddenItems ?? []).map((item) => (
                  <li key={item.id} className="rounded-lg border border-sand-300 bg-white px-3 py-2">
                    <div className="flex items-center justify-end gap-3">
                      <button
                        type="button"
                        className="min-h-11 rounded-lg border border-sand-300 px-3 text-sm font-medium text-forest-dark"
                        aria-label={`Afficher ${item.title} sur le site`}
                        onClick={() => onShow(group.id, item.id)}
                      >
                        Afficher sur le site
                      </button>
                    </div>
                    <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${group.id}-${item.id}-hidden-title`}>
                      Dénomination
                      <input
                        id={`${group.id}-${item.id}-hidden-title`}
                        value={item.title}
                        onChange={(event) => onChange(group.id, item.id, { title: event.target.value })}
                        className={`${fieldClass} mt-1`}
                      />
                    </label>
                    <label className="mt-3 block text-sm font-medium text-forest-dark" htmlFor={`${group.id}-${item.id}-hidden-text`}>
                      Description
                      <textarea
                        id={`${group.id}-${item.id}-hidden-text`}
                        rows={4}
                        value={item.text}
                        onChange={(event) => onChange(group.id, item.id, { text: event.target.value })}
                        className={`${fieldClass} mt-1`}
                      />
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
