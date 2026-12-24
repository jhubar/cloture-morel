import { legendLooksLikeFilename } from "@/lib/admin/photo-legend";
import type { AdminGallery } from "@/lib/assets";

export interface AdminPhoto {
  src: string;
  alt: string;
  preview?: string;
}

interface PhotoGalleryEditorProps {
  galleries: AdminGallery[];
  photos: Record<string, AdminPhoto[]>;
  onMove: (galleryId: string, index: number, direction: -1 | 1) => void;
  onRemove: (galleryId: string, src: string) => void;
  onAdd: (galleryId: string, file: File) => void;
  onAlt: (galleryId: string, src: string, alt: string) => void;
}

export function PhotoGalleryEditor({ galleries, photos, onMove, onRemove, onAdd, onAlt }: PhotoGalleryEditorProps) {
  if (galleries.length === 0) {
    return <p className="text-bark-muted">Cette gamme n’a pas de photos à régler.</p>;
  }

  return (
    <div className="space-y-8">
      {galleries.map((gallery) => {
        const items = photos[gallery.id] ?? [];
        return (
          <section key={gallery.id}>
            {gallery.label !== "Photos" && (
              <h3 className="mb-3 text-base font-medium text-forest-dark">{gallery.label}</h3>
            )}
            {items.length === 0 ? (
              <p className="text-sm text-bark-muted">Aucune photo. Ajoutez-en une.</p>
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {items.map((image, index) => {
                  const shown = index === gallery.coverIndex;
                  return (
                    <li key={image.src} className="rounded-xl border border-sand-300 bg-white p-2">
                      <div className="relative h-28 overflow-hidden rounded-lg bg-sand-200">
                        <img
                          src={image.preview || image.src}
                          alt={image.alt}
                          className="h-full w-full object-cover"
                        />
                        {shown && (
                          <span className="absolute bottom-1 left-1 rounded bg-forest px-1.5 py-0.5 text-[10px] font-medium text-white">
                            Affichée
                          </span>
                        )}
                      </div>
                      <label className="mt-2 block text-xs font-medium text-forest-dark">
                        Légende
                        <input
                          value={image.alt}
                          maxLength={240}
                          onChange={(event) => onAlt(gallery.id, image.src, event.target.value)}
                          className="mt-1 w-full rounded-lg border border-sand-300 bg-white px-2 py-1.5 text-sm text-bark"
                        />
                      </label>
                      {legendLooksLikeFilename(image.alt) && (
                        <p className="mt-1 text-xs text-terracotta">
                          Cette légende ressemble à un nom de fichier. Elle est visible sur le site : réécrivez-la.
                        </p>
                      )}
                      <div className="mt-2 flex gap-1">
                        <button
                          type="button"
                          className="min-h-9 flex-1 rounded border border-sand-300 text-sm text-forest-dark disabled:opacity-40"
                          disabled={index === 0}
                          aria-label={`Avancer ${image.alt}`}
                          onClick={() => onMove(gallery.id, index, -1)}
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          className="min-h-9 flex-1 rounded border border-sand-300 text-sm text-forest-dark disabled:opacity-40"
                          disabled={index === items.length - 1}
                          aria-label={`Reculer ${image.alt}`}
                          onClick={() => onMove(gallery.id, index, 1)}
                        >
                          →
                        </button>
                        <button
                          type="button"
                          className="min-h-9 flex-1 rounded border border-terracotta/40 text-sm text-terracotta"
                          aria-label={`Retirer ${image.alt}`}
                          onClick={() => onRemove(gallery.id, image.src)}
                        >
                          Retirer
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-forest px-4 text-sm font-medium text-white">
              Ajouter une photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) onAdd(gallery.id, file);
                }}
              />
            </label>
          </section>
        );
      })}
    </div>
  );
}
