import Link from "next/link";
import clsx from "clsx";
import type { ComponentProps, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "light" | "link";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "relative inline-flex select-none items-center justify-center gap-2 rounded-full font-bold uppercase tracking-[0.14em] transition-[transform,background-color,color,box-shadow,border-color] duration-200 ease-soft active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100 aria-disabled:cursor-not-allowed aria-disabled:opacity-55";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-berry text-white shadow-soft hover:bg-berry-deep hover:shadow-lift hover:-translate-y-px disabled:hover:translate-y-0 disabled:hover:bg-berry",
  secondary:
    "border border-berry/70 bg-transparent text-berry hover:bg-berry hover:text-white disabled:hover:bg-transparent disabled:hover:text-berry",
  ghost: "bg-transparent text-berry hover:bg-blush-soft",
  light: "bg-pearl text-berry shadow-soft hover:bg-white hover:-translate-y-px",
  link: "rounded-none px-0 text-berry underline decoration-gold decoration-2 underline-offset-[6px] hover:decoration-berry tracking-[0.12em]",
};

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-11 px-4 text-[0.7rem]",
  md: "min-h-12 px-6 text-xs",
  lg: "min-h-14 px-8 text-[0.8rem]",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return clsx(base, variants[variant], variant !== "link" && sizes[size], variant === "link" && "min-h-11 text-xs", className);
}

function Spinner() {
  return (
    <span
      aria-hidden
      className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingLabel?: string;
  icon?: ReactNode;
};

export function Button({
  variant,
  size,
  loading = false,
  loadingLabel,
  icon,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner /> : icon}
      <span>{loading && loadingLabel ? loadingLabel : children}</span>
    </button>
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
};

export function ButtonLink({ variant, size, icon, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClasses({ variant, size, className })} {...rest}>
      {icon}
      <span>{children}</span>
    </Link>
  );
}
