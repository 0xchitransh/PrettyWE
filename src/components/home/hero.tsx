import Image from "next/image";
import type { CSSProperties } from "react";
import { hero } from "@/config/site";
import { Butterflies, type ButterflyPlacement, type SparklePlacement } from "@/components/motion/butterflies";
import { ProductArt } from "@/components/product/product-art";
import { ButtonLink } from "@/components/ui/button";

// Butterflies live only inside the image composition, never over the copy or CTAs.
const BUTTERFLIES: ButterflyPlacement[] = [
  { top: "6%", left: "70%", size: 46, rotate: -14, duration: 15, delay: 0, drift: [16, -18, -8, -34, -20, -12], tone: "blush" },
  { top: "62%", left: "4%", size: 34, rotate: 12, duration: 17, delay: -6, drift: [-12, -20, 10, -30, 18, -10], tone: "gold" },
  { top: "30%", left: "88%", size: 26, rotate: 8, duration: 13, delay: -3, drift: [-14, -16, -24, -6, -8, 10], tone: "berry", desktopOnly: true },
  { top: "84%", left: "62%", size: 30, rotate: -6, duration: 19, delay: -9, drift: [20, -14, 30, -28, 8, -18], tone: "blush", desktopOnly: true },
  { top: "18%", left: "8%", size: 22, rotate: 18, duration: 16, delay: -12, drift: [10, -12, 18, -22, -6, -16], tone: "gold", desktopOnly: true },
];

const SPARKLES: SparklePlacement[] = [
  { top: "12%", left: "54%", size: 10, duration: 4.5, delay: 0 },
  { top: "48%", left: "94%", size: 8, duration: 5.5, delay: -2 },
  { top: "74%", left: "20%", size: 12, duration: 6, delay: -1, desktopOnly: true },
  { top: "92%", left: "86%", size: 7, duration: 4, delay: -3, desktopOnly: true },
  { top: "36%", left: "2%", size: 9, duration: 5, delay: -4, desktopOnly: true },
];

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-blush-soft/70 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-32 h-[28rem] w-[28rem] rounded-full bg-gold-soft/40 blur-3xl" />

      <div className="container-pw relative grid items-center gap-10 py-10 md:grid-cols-[1.05fr_1fr] md:gap-8 md:py-16 lg:py-20">
        <div className="relative z-10 max-w-xl">
          <p className="eyebrow enter-up mb-5 flex items-center gap-3" style={{ "--delay": "40ms" } as CSSProperties}>
            <span aria-hidden className="h-px w-8 bg-gold" />
            {hero.eyebrow}
          </p>
          <h1 id="hero-title" className="enter-up text-display" style={{ "--delay": "120ms" } as CSSProperties}>
            Find Your Kind of <em className="relative whitespace-nowrap font-medium italic">
              Pretty.
              <svg aria-hidden viewBox="0 0 200 14" className="absolute -bottom-1 left-0 h-3 w-full text-gold" preserveAspectRatio="none">
                <path d="M2 10 C 50 2, 120 2, 198 8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </em>
          </h1>
          <p className="enter-up mt-6 max-w-md text-lg text-espresso/90" style={{ "--delay": "220ms" } as CSSProperties}>
            {hero.subheading}
          </p>
          <div className="enter-up mt-8 flex flex-col gap-3 sm:flex-row" style={{ "--delay": "300ms" } as CSSProperties}>
            <ButtonLink href={hero.primaryCta.href} size="lg">
              {hero.primaryCta.label}
            </ButtonLink>
            <ButtonLink href={hero.secondaryCta.href} size="lg" variant="secondary">
              {hero.secondaryCta.label}
            </ButtonLink>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md md:max-w-none">
          <div className="relative mx-auto aspect-[5/6] w-[86%] md:w-[78%]">
            {hero.photo ? (
              <div className="absolute inset-0 overflow-hidden rounded-[999px_999px_1.5rem_1.5rem] shadow-lift">
                <Image
                  src={hero.photo.src}
                  alt={hero.photo.alt}
                  fill
                  preload
                  fetchPriority="high"
                  sizes="(min-width: 768px) 40vw, 86vw"
                  className="object-cover"
                />
              </div>
            ) : (
              <>
                <div className="absolute inset-0 overflow-hidden rounded-[999px_999px_1.5rem_1.5rem] shadow-lift ring-1 ring-gold/30">
                  <ProductArt motif="dress" palette="blush" title="Illustration of a blush tiered dress" className="h-full w-full" />
                </div>
                <div className="absolute -bottom-6 -left-[12%] aspect-square w-[42%] overflow-hidden rounded-full border-[6px] border-ivory shadow-soft">
                  <ProductArt motif="earrings" palette="champagne" title="Illustration of pearl drop earrings" className="h-full w-full" />
                </div>
                <div className="absolute -right-[10%] top-[14%] aspect-[4/5] w-[34%] overflow-hidden rounded-[999px_999px_1rem_1rem] border-[6px] border-ivory shadow-soft">
                  <ProductArt motif="bow" palette="berry" title="Illustration of a satin hair bow" className="h-full w-full" />
                </div>
                <p className="absolute -bottom-12 right-0 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-muted">
                  Illustration · campaign photography coming soon
                </p>
              </>
            )}
          </div>
          <Butterflies butterflies={BUTTERFLIES} sparkles={SPARKLES} className="-inset-4 md:-inset-8" />
        </div>
      </div>
    </section>
  );
}
