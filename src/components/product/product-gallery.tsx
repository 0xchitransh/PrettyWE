"use client";

import clsx from "clsx";
import { ZoomIn } from "lucide-react";
import { useState, type PointerEvent } from "react";
import type { CatalogImage as CatalogImageData } from "@/lib/catalog-types";
import { Sheet } from "@/components/ui/sheet";
import { CatalogImage } from "./catalog-image";

export function ProductGallery({ images, name }: { images: CatalogImageData[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const current = images[index] ?? images[0];

  const track = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
  };

  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row md:gap-4">
      {images.length > 1 && (
        <ul className="flex gap-2 md:flex-col" aria-label="Product images">
          {images.map((img, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show image ${i + 1} of ${images.length}`}
                aria-current={i === index ? "true" : undefined}
                className={clsx(
                  "relative block aspect-[4/5] w-16 overflow-hidden rounded-xl ring-2 transition md:w-20",
                  i === index ? "ring-berry" : "ring-transparent hover:ring-line",
                )}
              >
                <CatalogImage image={img} sizes="80px" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative flex-1">
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          className="group relative block aspect-[4/5] w-full cursor-zoom-in overflow-hidden rounded-card bg-ivory-deep"
          aria-label={`Zoom image of ${name}`}
        >
          <CatalogImage image={current} sizes="(min-width: 1024px) 45vw, 100vw" eager />
          <span className="absolute bottom-3 right-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-pearl/90 text-berry shadow-soft">
            <ZoomIn aria-hidden className="h-5 w-5" />
          </span>
        </button>
      </div>

      <Sheet open={zoomOpen} onClose={() => { setZoomOpen(false); setZoomed(false); }} side="right" title={name} className="w-screen! md:w-[min(56rem,100vw)]!">
        <div className="p-4">
          <div
            role="button"
            tabIndex={0}
            aria-pressed={zoomed}
            aria-label={zoomed ? "Zoom out" : "Zoom in"}
            onClick={() => setZoomed((z) => !z)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setZoomed((z) => !z);
              }
            }}
            onPointerMove={track}
            className={clsx("relative mx-auto aspect-[4/5] max-h-[80dvh] overflow-hidden rounded-card bg-ivory-deep", zoomed ? "cursor-zoom-out" : "cursor-zoom-in")}
          >
            <div className="absolute inset-0 transition-transform duration-300 ease-soft" style={{ transform: zoomed ? "scale(2.2)" : "none", transformOrigin: origin }}>
              <CatalogImage image={current} sizes="100vw" />
            </div>
          </div>
          <p className="mt-3 text-center text-sm text-muted">Tap the image to {zoomed ? "zoom out" : "zoom in"}. Move to explore the detail.</p>
        </div>
      </Sheet>
    </div>
  );
}
