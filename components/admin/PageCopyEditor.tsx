"use client";

import type { CopyItem } from "@/lib/page-copy";

const fieldClass =
  "w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-base text-bark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/30";

export function PageCopyEditor({
  intro,
  groups,
  onChange,
}: {
  intro: string;
  groups: { id: string; title: string; hint: string; items: CopyItem[] }[];
  onChange: (groupId: string, itemId: string, patch: Partial<Pick<CopyItem, "title" | "text">>) => void;
}) {
  return (
    <div className="space-y-8">
      <p className="max-w-2xl text-sm text-bark-muted">{intro}</p>
      {groups.map((group) => (
        <section key={group.id}>
          <h2 className="font-display text-xl font-semibold text-forest-dark">{group.title}</h2>
          <p className="mt-1 text-sm text-bark-muted">{group.hint}</p>
          <div className="mt-4 space-y-3">
            {group.items.map((item) => (
              <div key={item.id} className="rounded-xl border border-sand-300 bg-white p-4">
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
