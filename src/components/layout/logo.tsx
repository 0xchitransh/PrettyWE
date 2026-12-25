import Link from "next/link";
import clsx from "clsx";
import type { CSSProperties } from "react";
import { LOGO } from "./logo-data";

type Variant = "horizontal" | "stacked" | "wordmark" | "mark";

/** Class names for the artwork's colours: berry and gold on light, ivory and gold on dark. */
function tones(onDark: boolean) {
  return onDark
    ? { stroke: "stroke-gold-soft", text: "fill-ivory", muted: "fill-gold-soft" }
    : { stroke: "stroke-berry", text: "fill-berry", muted: "fill-muted" };
}

function Mark({ onDark }: { onDark: boolean }) {
  const t = tones(onDark);
  return (
    <>
      <path d={LOGO.mark.outer} fill="none" strokeWidth={2.6} strokeLinejoin="round" className={t.stroke} />
      <path d={LOGO.mark.inner} fill="none" strokeWidth={1} strokeLinecap="round" className="stroke-gold" />
      <path d={LOGO.mark.mono} className={t.text} />
      <path d={LOGO.mark.sparkles} className="fill-gold" />
    </>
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
      <svg aria-hidden viewBox={`0 0 ${LOGO.mark.w + 4} ${LOGO.mark.h + 2}`} className={className}>
        <g transform="translate(0 1)">
          <Mark onDark={onDark} />
        </g>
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
      <g transform={`translate(0 3) scale(${h.markScale})`}>
        <Mark onDark={onDark} />
      </g>
      <g transform={`translate(${h.markW + h.gap} ${h.wmY})`}>
        <Word onDark={onDark} animate={animate} />
      </g>
    </svg>
  );
}

export function Logo({ className, animate = false, variant = "horizontal", onDark = false, artClassName }: { className?: string; animate?: boolean; variant?: Variant; onDark?: boolean; artClassName?: string }) {
  return (
    <Link href="/" aria-label="PRETTYWE home" className={clsx("group inline-flex items-center", className)}>
      <LogoArt
        variant={variant}
        onDark={onDark}
        animate={animate}
        className={clsx(artClassName ?? (variant === "stacked" ? "h-28 w-auto md:h-32" : "h-9 w-auto md:h-10"))}
      />
    </Link>
  );
}
