"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ComponentProps, type ReactNode } from "react";

function isActive(pathname: string, href: string, exact: boolean) {
  if (href === "/" || exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

type Props = Omit<ComponentProps<typeof Link>, "className" | "children" | "href"> & {
  href: string;
  exact?: boolean;
  className: (active: boolean) => string;
  children: ReactNode | ((active: boolean) => ReactNode);
};

function ActiveLink({ href, exact = false, className, children, ...rest }: Props) {
  const active = isActive(usePathname(), href, exact);
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={className(active)} {...rest}>
      {typeof children === "function" ? children(active) : children}
    </Link>
  );
}

/**
 * A link that highlights itself on the current page. The pathname is runtime
 * data, so it sits in its own Suspense boundary: the static shell renders the
 * plain link and the active state streams in, keeping every route prerenderable.
 */
export function NavLink(props: Props) {
  const { href, className, children, exact: _exact, ...rest } = props;
  void _exact;
  return (
    <Suspense
      fallback={
        <Link href={href} className={className(false)} {...rest}>
          {typeof children === "function" ? children(false) : children}
        </Link>
      }
    >
      <ActiveLink {...props} />
    </Suspense>
  );
}
