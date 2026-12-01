import type { AdminGallery } from "@/lib/assets";

interface ImageOrderEditorProps {
  galleries: AdminGallery[];
  orders: Record<string, string[]>;
  onMove: (galleryId: string, index: number, direction: -1 | 1) => void;
}

export function ImageOrderEditor({ galleries, orders, onMove }: ImageOrderEditorProps) {
  if (galleries.length === 0) return null;

  return (
    <div className="mt-4 space-y-4">
      <div>
        <h3 className="text-sm font-medium text-forest-dark">Ordre des photos</h3>
        <p className="mt-1 text-xs text-bark-muted">
          La photo marquée « affichée » est celle du catalogue. Les suivantes s’ouvrent dans la
          galerie.
        </p>
      </div>
      {galleries.map((gallery) => {
        const order = orders[gallery.id] ?? gallery.images.map((image) => image.src);
        const bySrc = new Map(gallery.images.map((image) => [image.src, image]));
        return (
          <div key={gallery.id}>
            {gallery.label !== "Photos" && (
              <p className="mb-2 text-sm font-medium text-forest-dark">{gallery.label}</p>
            )}
            <ul className="flex gap-3 overflow-x-auto pb-1">
              {order.map((src, index) => {
                const image = bySrc.get(src);
                if (!image) return null;
                const shown = index === gallery.coverIndex;
                return (
                  <li key={src} className="w-28 shrink-0">
                    <div className="relative h-20 overflow-hidden rounded-lg border border-sand-300 bg-sand-200">
                      <img src={image.src} alt={image.alt} className="h-full w-full object-cover" />
                      {shown && (
                        <span className="absolute bottom-1 left-1 rounded bg-forest px-1.5 py-0.5 text-[10px] font-medium text-white">
                          Affichée
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex gap-1">
                      <button
                        type="button"
                        className="min-h-9 flex-1 rounded border border-sand-300 text-xs text-forest-dark disabled:opacity-40"
                        disabled={index === 0}
                        aria-label={`Avancer ${image.alt}`}
                        onClick={() => onMove(gallery.id, index, -1)}
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        className="min-h-9 flex-1 rounded border border-sand-300 text-xs text-forest-dark disabled:opacity-40"
                        disabled={index === order.length - 1}
                        aria-label={`Reculer ${image.alt}`}
                        onClick={() => onMove(gallery.id, index, 1)}
                      >
                        →
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
