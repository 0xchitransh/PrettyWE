import Link from "next/link";
import clsx from "clsx";
import type { ProductSummary } from "@/lib/catalog-types";
import { Badge, DemoTag, Price } from "@/components/ui/primitives";
import { CatalogImage } from "./catalog-image";
import { QuickAdd } from "./quick-add";
import { WishlistButton } from "./wishlist-button";

export function ProductCard({
  product,
  sizes = "(min-width: 1024px) 25vw, 50vw",
  eager = false,
  className,
}: {
  product: ProductSummary;
  sizes?: string;
  eager?: boolean;
  className?: string;
}) {
  const [primary, secondary] = product.images;
  const href = `/p/${product.slug}`;
  const visibleBadges = product.badges.filter((b) => b !== "sale").slice(0, 2);

  return (
    <article className={clsx("group relative flex flex-col", className)}>
      <div className="relative aspect-[4/5] overflow-hidden rounded-card bg-ivory-deep">
        <Link href={href} tabIndex={-1} aria-hidden className="absolute inset-0">
          <div
            className={clsx(
              "absolute inset-0 transition-[transform,opacity] duration-700 ease-soft group-hover:scale-[1.04]",
              secondary && "group-hover:opacity-0",
              !product.inStock && "opacity-70",
            )}
          >
            <CatalogImage image={primary} sizes={sizes} eager={eager} />
          </div>
          {secondary && (
            <div className="absolute inset-0 opacity-0 transition-opacity duration-700 ease-soft group-hover:opacity-100">
              <CatalogImage image={secondary} sizes={sizes} />
            </div>
          )}
        </Link>

        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {visibleBadges.map((b) => (
            <Badge key={b} kind={b} />
          ))}
        </div>
        {product.isDemo && <DemoTag className="pointer-events-none absolute bottom-3 left-3 md:group-hover:opacity-0" />}

        <div className="absolute right-2.5 top-2.5">
          <WishlistButton slug={product.slug} name={product.name} />
        </div>

        <div className="absolute inset-x-3 bottom-3 hidden transition-[opacity,transform] duration-300 ease-soft md:block md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100 md:group-focus-within:translate-y-0 md:group-focus-within:opacity-100">
          <QuickAdd sku={product.quickAddSku} slug={product.slug} name={product.name} inStock={product.inStock} />
        </div>
      </div>

      <div className="mt-3 flex flex-1 flex-col gap-1 px-0.5">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-muted">{product.categoryName}</p>
        <h3 className="font-sans text-[0.95rem] font-semibold leading-snug text-espresso">
          <Link href={href} className="hover:text-berry focus-visible:text-berry">
            {product.name}
          </Link>
        </h3>
        <Price pricePaise={product.pricePaise} mrpPaise={product.mrpPaise} from={product.priceVaries} size="sm" />
        <div className="mt-2 md:hidden">
          <QuickAdd sku={product.quickAddSku} slug={product.slug} name={product.name} inStock={product.inStock} />
        </div>
      </div>
    </article>
  );
}
