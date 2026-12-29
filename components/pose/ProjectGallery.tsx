"use client";

import { useState } from "react";
import { Lightbox, GalleryThumb } from "@/components/ui/Lightbox";

/**
 * Grid of completed project photos.
 * Clicking any photo opens a full-screen lightbox with prev/next navigation.
 */
export function ProjectGallery({ images }: { images: { src: string; alt: string }[] }) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const open = (i: number) => {
    setActiveIndex(i);
    setLightboxOpen(true);
  };

  if (images.length === 0) {
    return <p className="mt-8 text-sm text-bark-muted">Photos à venir</p>;
  }

  return (
    <>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {images.map((img, i) => (
          <GalleryThumb
            key={img.src}
            images={images}
            index={i}
            onOpen={open}
            className="aspect-[4/3] rounded-card border border-sand-300 shadow-card"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          />
        ))}
      </div>

      <Lightbox
        images={images}
        initialIndex={activeIndex}
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
      />
    </>
  );
}
