"use client";

/**
 * The signature "Add to bag" moment: a butterfly flutters from the button to
 * the bag icon. Purely decorative; never blocks the add (the cart has already
 * been updated before this runs) and is skipped when motion is reduced.
 */
export function flyToBag(from: HTMLElement | null) {
  if (typeof window === "undefined" || !from) return;
  if (document.documentElement.dataset.motion !== "full") return;

  const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-bag-target]"));
  const target = targets.find((t) => t.offsetParent !== null);
  const source = document.getElementById("pw-flight-source");
  if (!target || !source) return;

  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const size = 34;
  const startX = a.left + a.width / 2 - size / 2;
  const startY = a.top + a.height / 2 - size / 2;
  const endX = b.left + b.width / 2 - size / 2;
  const endY = b.top + b.height / 2 - size / 2;
  const dx = endX - startX;
  const dy = endY - startY;

  const flyer = document.createElement("div");
  flyer.setAttribute("aria-hidden", "true");
  flyer.style.cssText = `position:fixed;left:${startX}px;top:${startY}px;width:${size}px;height:${size}px;z-index:80;pointer-events:none;will-change:transform,opacity;`;
  const glyph = source.firstElementChild?.cloneNode(true);
  if (!glyph) return;
  flyer.appendChild(glyph);
  document.body.appendChild(flyer);

  // A gentle arc: rise, drift sideways, settle into the bag.
  const lift = Math.min(140, Math.abs(dy) * 0.5 + 60);
  const animation = flyer.animate(
    [
      { transform: "translate3d(0,0,0) scale(0.6) rotate(-10deg)", opacity: 0 },
      { transform: `translate3d(${dx * 0.15}px, ${-lift * 0.6}px, 0) scale(1.15) rotate(8deg)`, opacity: 1, offset: 0.2 },
      { transform: `translate3d(${dx * 0.55}px, ${dy * 0.35 - lift}px, 0) scale(1) rotate(-8deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.35) rotate(0deg)`, opacity: 0.2 },
    ],
    { duration: 950, easing: "cubic-bezier(0.45, 0.05, 0.55, 0.95)", fill: "forwards" },
  );
  const cleanup = () => {
    flyer.remove();
    target.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }],
      { duration: 360, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
    );
  };
  animation.onfinish = cleanup;
  animation.oncancel = () => flyer.remove();
}
