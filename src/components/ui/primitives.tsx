import clsx from "clsx";
import type { ComponentProps, ReactNode } from "react";
import type { Badge as BadgeKind } from "@/lib/catalog-types";
import { discountPercent, formatINR, type Paise } from "@/lib/money";

export function Price({
  pricePaise,
  mrpPaise,
  from = false,
  size = "md",
  className,
}: {
  pricePaise: Paise;
  mrpPaise?: Paise;
  from?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const off = mrpPaise ? discountPercent(pricePaise, mrpPaise) : 0;
  return (
    <p className={clsx("flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span
        className={clsx(
          "font-bold text-espresso",
          size === "sm" && "text-sm",
          size === "md" && "text-base",
          size === "lg" && "text-2xl",
        )}
      >
        {from && <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-muted">From</span>}
        {formatINR(pricePaise)}
      </span>
      {off > 0 && mrpPaise ? (
        <>
          <span className={clsx("text-muted line-through", size === "lg" ? "text-base" : "text-sm")}>
            <span className="sr-only">MRP </span>
            {formatINR(mrpPaise)}
          </span>
          <span className={clsx("font-bold text-cherry", size === "lg" ? "text-base" : "text-sm")}>{off}% off</span>
        </>
      ) : null}
    </p>
  );
}

const badgeStyles: Record<BadgeKind, string> = {
  bestseller: "bg-berry text-white",
  new: "bg-pearl text-berry ring-1 ring-berry/25",
  sale: "bg-cherry text-white",
  "sold-out": "bg-espresso text-white",
};

const badgeLabels: Record<BadgeKind, string> = {
  bestseller: "Bestseller",
  new: "New",
  sale: "Offer",
  "sold-out": "Sold out",
};

export function Badge({ kind, className }: { kind: BadgeKind; className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[0.65rem] font-bold uppercase leading-none tracking-[0.12em]",
        badgeStyles[kind],
        className,
      )}
    >
      {badgeLabels[kind]}
    </span>
  );
}

export function DemoTag({ className }: { className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full bg-pearl/90 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.14em] text-muted ring-1 ring-line",
        className,
      )}
      title="Demonstration product: not a real listing yet"
    >
      Demo
    </span>
  );
}

export function IconButton({
  label,
  className,
  children,
  type = "button",
  ...rest
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      className={clsx(
        "relative inline-flex h-11 w-11 items-center justify-center rounded-full text-espresso transition-colors duration-200 hover:bg-blush-soft hover:text-berry disabled:opacity-50",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/** Visual count only; the parent control's accessible name carries the number. */
export function CountBubble({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden
      className="absolute right-0.5 top-0.5 inline-flex min-w-[1.15rem] items-center justify-center rounded-full bg-berry px-1 text-[0.65rem] font-bold leading-[1.15rem] text-white"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={clsx("skeleton", className)} />;
}

export function EmptyState({
  title,
  children,
  action,
  icon,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-14 text-center">
      {icon && <div className="text-gold">{icon}</div>}
      <h2 className="text-h3">{title}</h2>
      {children && <div className="text-muted">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  align = "left",
  id,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  align?: "left" | "center";
  id?: string;
}) {
  return (
    <div
      className={clsx(
        "mb-8 flex flex-col gap-4 md:mb-10",
        align === "center" ? "items-center text-center" : "md:flex-row md:items-end md:justify-between",
      )}
    >
      <div className={clsx("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h2 id={id} className="text-h2">
          {title}
        </h2>
        {description && <p className="mt-3 text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** Decorative divider: a tiny gold sparkle between two hairlines. */
export function SparkleRule({ className }: { className?: string }) {
  return (
    <div aria-hidden className={clsx("flex items-center justify-center gap-3 text-gold", className)}>
      <span className="h-px w-12 bg-gold/60" />
      <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
        <path d="M6 0l1.4 4.6L12 6l-4.6 1.4L6 12l-1.4-4.6L0 6l4.6-1.4z" />
      </svg>
      <span className="h-px w-12 bg-gold/60" />
    </div>
  );
}
