import Link from "next/link";
import clsx from "clsx";
import type { CSSProperties } from "react";
import { LOGO } from "./logo-data";

type Variant = "horizontal" | "stacked" | "wordmark" | "mark";

/** Class names for the artwork's colours: berry and blush on light, ivory and blush on dark. */
function tones(onDark: boolean) {
  return onDark
    ? { text: "fill-ivory", muted: "fill-gold-soft" }
    : { text: "fill-berry", muted: "fill-muted" };
}

const WING_CLASSES = {
  light: {
    wingTop: "fill-berry",
    wingLow: "fill-blush stroke-berry",
    vein: "fill-none stroke-gold",
    body: "fill-berry-deep",
    antenna: "fill-none stroke-berry-deep",
    dot: "fill-gold",
  },
  dark: {
    wingTop: "fill-ivory",
    wingLow: "fill-blush stroke-ivory",
    vein: "fill-none stroke-gold",
    body: "fill-gold-soft",
    antenna: "fill-none stroke-gold-soft",
    dot: "fill-gold",
  },
} as const;

/** The butterfly: each shape is drawn once and mirrored for the left half. */
function Mark({ onDark }: { onDark: boolean }) {
  const classes = WING_CLASSES[onDark ? "dark" : "light"];
  const strokeWidth = { wingLow: 1.6, vein: 1.6, antenna: 1.8 } as Record<string, number>;
  return (
    <g transform={`translate(${LOGO.mark.cx} ${LOGO.mark.cy})`}>
      {LOGO.mark.shapes.map((sh) => {
        const props = { d: sh.d, className: classes[sh.role], strokeWidth: strokeWidth[sh.role], strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
        return (
          <g key={sh.role}>
            <path {...props} />
            {sh.mirror && <path {...props} transform="scale(-1 1)" />}
          </g>
        );
      })}
    </g>
  );
}

function Word({ onDark, animate }: { onDark: boolean; animate: boolean }) {
  const t = tones(onDark);
  const count = LOGO.word.letters.length;
  return (
    <>
      {LOGO.word.letters.map((l, i) => (
        <path key={i} d={l.d} className={clsx(t.text, animate && "logo-letter")} style={{ "--i": i } as CSSProperties} />
      ))}
      <path
        d={LOGO.word.sparkle}
        className={clsx("fill-gold origin-center transition-transform duration-500 [transform-box:fill-box] group-hover:rotate-90", animate && "logo-letter")}
        style={{ "--i": count } as CSSProperties}
      />
    </>
  );
}

/** The PRETTYWE logo artwork. Decorative by itself: wrap it in a link or give it a label. */
export function LogoArt({ variant = "horizontal", onDark = false, animate = false, className }: { variant?: Variant; onDark?: boolean; animate?: boolean; className?: string }) {
  const t = tones(onDark);
  if (variant === "mark") {
    return (
      <svg aria-hidden viewBox={`0 0 ${LOGO.mark.w} ${LOGO.mark.h}`} className={className}>
        <Mark onDark={onDark} />
      </svg>
    );
  }
  if (variant === "wordmark") {
    return (
      <svg aria-hidden viewBox={`0 0 ${LOGO.word.w} ${LOGO.word.h}`} className={className}>
        <g transform={`translate(0 ${-LOGO.word.y0})`}>
          <Word onDark={onDark} animate={animate} />
        </g>
      </svg>
    );
  }
  if (variant === "stacked") {
    const s = LOGO.stacked;
    return (
      <svg aria-hidden viewBox={`0 0 ${s.w} ${s.h}`} className={className}>
        <g transform={`translate(${s.markX} 0) scale(${s.markScale})`}>
          <Mark onDark={onDark} />
        </g>
        <g transform={`translate(${s.wmX} ${s.wmY})`}>
          <Word onDark={onDark} animate={animate} />
        </g>
        <path d={s.tagD} className={t.muted} />
        <path d={`M${s.tagX - 70} ${s.tagY - 4}h52M${s.tagX + s.tagW + 18} ${s.tagY - 4}h52`} fill="none" strokeWidth={1} strokeLinecap="round" className="stroke-gold" />
      </svg>
    );
  }
  const h = LOGO.horizontal;
  return (
    <svg aria-hidden viewBox={`0 0 ${h.w} ${h.h}`} className={className}>
      <g transform={`translate(0 ${(h.h - LOGO.mark.h * h.markScale) / 2}) scale(${h.markScale})`}>
        <Mark onDark={onDark} />
      </g>
      <g transform={`translate(${h.markW + h.gap} ${h.wmY})`}>
        <Word onDark={onDark} animate={animate} />
      </g>
    </svg>
  );
}

export function Logo({ className, animate = false, variant = "horizontal", onDark = false, artClassName }: { className?: string; animate?: boolean; variant?: Variant; onDark?: boolean; artClassName?: string }) {
  // The full lockup is too wide for a phone header, so phones get the wordmark alone.
  const responsive = variant === "horizontal" && artClassName === undefined;
  return (
    <Link href="/" aria-label="PRETTYWE home" className={clsx("group inline-flex items-center", className)}>
      {responsive ? (
        <>
          <LogoArt variant="wordmark" onDark={onDark} animate={animate} className="h-auto w-[10.5rem] sm:hidden" />
          <LogoArt variant="horizontal" onDark={onDark} animate={animate} className="hidden h-8 w-auto sm:block md:h-9 xl:h-6 2xl:h-9" />
        </>
      ) : (
        <LogoArt variant={variant} onDark={onDark} animate={animate} className={clsx(artClassName ?? (variant === "stacked" ? "h-28 w-auto md:h-32" : "h-8 w-auto md:h-9"))} />
      )}
    </Link>
  );
}
