interface ProductCharacteristicsProps {
  rows: { label: string; value: string }[];
  className?: string;
}

export function ProductCharacteristics({
  rows,
  className,
}: ProductCharacteristicsProps) {
  if (rows.length === 0) return null;

  return (
    <details
      className={
        className ??
        "mt-3 rounded-lg border border-sand-200 bg-sand/40 text-sm"
      }
    >
      <summary className="cursor-pointer px-3 py-2 font-medium text-forest-dark">
        Caractéristiques ({rows.length})
      </summary>
      <dl className="divide-y divide-sand-200 px-3 pb-2">
        {rows.map(({ label, value }) => (
          <div
            key={label}
            className="flex items-start justify-between gap-3 py-2 text-bark-muted"
          >
            <dt className="shrink-0">{label}</dt>
            <dd className="text-right font-medium text-bark">{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function ProductNote({
  note,
  className,
}: {
  note: string | null;
  className?: string;
}) {
  if (!note) return null;

  return (
    <p className={className ?? "mt-3 text-sm leading-relaxed text-bark"}>
      {note}
    </p>
  );
}
