import Image from "next/image";
import clsx from "clsx";
import type { CatalogImage as CatalogImageData } from "@/lib/catalog-types";
import { ProductArt } from "./product-art";

/**
 * Fills its (aspect-ratio sized) parent with either a demo illustration or a
 * real photo. Parents must set position: relative and an aspect ratio.
 */
export function CatalogImage({
  image,
  sizes,
  className,
  eager = false,
}: {
  image: CatalogImageData;
  sizes: string;
  className?: string;
  eager?: boolean;
}) {
  if (image.kind === "demo") {
    return (
      <ProductArt
        motif={image.motif}
        palette={image.palette}
        title={image.alt}
        className={clsx("absolute inset-0 h-full w-full", className)}
      />
    );
  }
  return (
    <Image
      src={image.src}
      alt={image.alt}
      fill
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      className={clsx("object-cover", className)}
    />
  );
}
