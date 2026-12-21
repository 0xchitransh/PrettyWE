"use client";

import Link from "next/link";
import clsx from "clsx";
import { AnimatePresence, LazyMotion, domAnimation, m } from "motion/react";
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { NavItem } from "@/server/navigation";
import { CatalogImage } from "@/components/product/catalog-image";
import { useShopUI } from "@/components/providers/shop-ui";
import { CountBubble, IconButton } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { NavLink } from "./nav-link";
import { cartCount, useCartItems } from "@/lib/stores/cart-store";
import { useWishlist } from "@/lib/stores/wishlist-store";

export function SiteHeader({ nav, logo, announcement }: { nav: NavItem[]; logo: ReactNode; announcement: ReactNode }) {
  const { openCart, openSearch } = useShopUI();
  const items = useCartItems();
  const wishlist = useWishlist();
  const count = cartCount(items);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const panelBaseId = useId();

  // Raised shadow once the page scrolls; written to the DOM, not React state.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const onScroll = () => {
      el.dataset.scrolled = String(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useLayoutEffect(() => () => setOpenMenu(null), []);

  useEffect(() => {
    if (!openMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    const onPointer = (e: PointerEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [openMenu]);

  const scheduleClose = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpenMenu(null), 140);
  };
  const cancelClose = () => window.clearTimeout(closeTimer.current);
  const close = () => setOpenMenu(null);
  const activeMega = nav.find((n) => n.label === openMenu)?.mega;

  return (
    <>
      {announcement}
      <header
        ref={headerRef}
        className="group/header sticky top-0 z-40 border-b border-transparent bg-ivory/92 backdrop-blur-md transition-[box-shadow,border-color] duration-300 data-[scrolled=true]:border-line data-[scrolled=true]:shadow-[0_8px_24px_-18px_rgba(52,48,47,0.35)]"
        onMouseLeave={scheduleClose}
        onMouseEnter={cancelClose}
      >
        <LazyMotion features={domAnimation} strict>
          <div className="container-pw grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-2 xl:h-[4.5rem] xl:grid-cols-[auto_1fr_auto] xl:gap-8">
            <div className="flex items-center xl:hidden">
              <IconButton label="Open menu" onClick={() => setDrawerOpen(true)} aria-expanded={drawerOpen}>
                <Menu aria-hidden className="h-5 w-5" />
              </IconButton>
            </div>

            <div className="justify-self-center xl:justify-self-start">{logo}</div>

            <nav aria-label="Main" className="hidden justify-center xl:flex">
              <ul className="flex items-center gap-1 xl:gap-2">
                {nav.map((item) => {
                  const panelId = `${panelBaseId}-${item.label}`;
                  return (
                    <li
                      key={item.label}
                      className="relative flex items-center"
                      onMouseEnter={() => {
                        cancelClose();
                        if (item.mega) setOpenMenu(item.label);
                        else setOpenMenu(null);
                      }}
                    >
                      <NavLink
                        href={item.href}
                        onNavigate={close}
                        className={(active) => clsx(
                          "relative inline-flex min-h-11 items-center whitespace-nowrap px-2.5 text-[0.78rem] font-bold uppercase tracking-[0.13em] transition-colors hover:text-berry",
                          active ? "text-berry" : "text-espresso",
                          "after:absolute after:inset-x-2.5 after:bottom-1.5 after:h-px after:origin-left after:scale-x-0 after:bg-gold after:transition-transform after:duration-300 hover:after:scale-x-100",
                          active && "after:scale-x-100",
                        )}
                      >
                        {item.label}
                      </NavLink>
                      {item.mega && (
                        <button
                          type="button"
                          aria-expanded={openMenu === item.label}
                          aria-controls={panelId}
                          aria-label={`${item.label} menu`}
                          onClick={() => setOpenMenu((o) => (o === item.label ? null : item.label))}
                          className="inline-flex h-11 w-6 items-center justify-center rounded-full text-muted hover:text-berry"
                        >
                          <ChevronDown
                            aria-hidden
                            className={clsx("h-3.5 w-3.5 transition-transform duration-200", openMenu === item.label && "rotate-180")}
                          />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="flex items-center justify-self-end">
              <IconButton label="Search" onClick={openSearch}>
                <Search aria-hidden className="h-5 w-5" />
              </IconButton>
              <Link
                href="/account"
                aria-label="Account"
                className="hidden h-11 w-11 items-center justify-center rounded-full hover:bg-blush-soft hover:text-berry sm:inline-flex"
              >
                <User aria-hidden className="h-5 w-5" />
              </Link>
              <Link
                href="/wishlist"
                aria-label={`Wishlist, ${wishlist.length} saved`}
                className="relative hidden h-11 w-11 items-center justify-center rounded-full hover:bg-blush-soft hover:text-berry sm:inline-flex"
              >
                <Heart aria-hidden className="h-5 w-5" />
                <CountBubble count={wishlist.length} />
              </Link>
              <IconButton label={`Shopping bag, ${count} ${count === 1 ? "item" : "items"}`} onClick={openCart} data-bag-target="">
                <ShoppingBag aria-hidden className="h-5 w-5" />
                <CountBubble count={count} />
              </IconButton>
            </div>
          </div>

          <AnimatePresence>
            {activeMega && openMenu && (
              <m.div
                key={openMenu}
                id={`${panelBaseId}-${openMenu}`}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 0.61, 0.36, 1] }}
                className="absolute inset-x-0 top-full hidden border-b border-line bg-ivory shadow-soft xl:block"
                onMouseEnter={cancelClose}
              >
                <div className="container-pw grid grid-cols-[1fr_1fr_minmax(0,22rem)] gap-10 py-8">
                  {activeMega.columns.map((col) => (
                    <div key={col.title}>
                      <p className="eyebrow mb-4">{col.title}</p>
                      <ul className="space-y-1">
                        {col.links.map((l) => (
                          <li key={l.href}>
                            <Link
                              href={l.href}
                              onNavigate={close}
                              className="inline-flex min-h-10 items-center text-[0.95rem] text-espresso transition-colors hover:text-berry"
                            >
                              {l.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {activeMega.feature && (
                  <Link
                    href={activeMega.feature.href}
                    onNavigate={close}
                    className="group/feature relative flex aspect-[16/10] items-end overflow-hidden rounded-card"
                  >
                    <div className="absolute inset-0 transition-transform duration-700 ease-soft group-hover/feature:scale-105">
                      <CatalogImage image={activeMega.feature.image} sizes="22rem" />
                    </div>
                    <span className="relative m-3 rounded-2xl bg-pearl/90 px-4 py-3 backdrop-blur-sm">
                      <span className="block font-serif text-xl text-berry">{activeMega.feature.title}</span>
                      <span className="block text-sm text-muted">{activeMega.feature.tagline}</span>
                    </span>
                  </Link>
                  )}
                </div>
              </m.div>
            )}
          </AnimatePresence>
        </LazyMotion>
      </header>

      <Sheet open={drawerOpen} onClose={() => setDrawerOpen(false)} side="left" title="Menu">
        <nav aria-label="Mobile" className="px-3 py-3">
          <ul className="divide-y divide-line">
            {nav.map((item) =>
              item.mega ? (
                <li key={item.label}>
                  <details className="group/details">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-2 text-sm font-bold uppercase tracking-[0.13em] text-espresso [&::-webkit-details-marker]:hidden">
                      {item.label}
                      <ChevronDown aria-hidden className="h-4 w-4 transition-transform group-open/details:rotate-180" />
                    </summary>
                    <ul className="pb-3 pl-4">
                      {item.mega.columns[0].links.map((l) => (
                        <li key={l.href}>
                          <Link href={l.href} onNavigate={() => setDrawerOpen(false)} className="flex min-h-11 items-center text-[0.95rem] hover:text-berry">
                            {l.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ) : (
                <li key={item.label}>
                  <NavLink
                    href={item.href}
                    onNavigate={() => setDrawerOpen(false)}
                    className={() => "flex min-h-12 items-center px-2 text-sm font-bold uppercase tracking-[0.13em] text-espresso hover:text-berry aria-[current=page]:text-berry"}
                  >
                    {item.label}
                  </NavLink>
                </li>
              ),
            )}
          </ul>
          <div className="mt-6 grid grid-cols-2 gap-2 px-2">
            <Link href="/account" onNavigate={() => setDrawerOpen(false)} className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-line text-sm font-semibold hover:border-berry">
              <User aria-hidden className="h-4 w-4" /> Account
            </Link>
            <Link href="/wishlist" onNavigate={() => setDrawerOpen(false)} className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-line text-sm font-semibold hover:border-berry">
              <Heart aria-hidden className="h-4 w-4" /> Wishlist
            </Link>
          </div>
        </nav>
      </Sheet>
    </>
  );
}
