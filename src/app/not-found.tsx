import { ButterflyGlyph } from "@/components/motion/butterflies";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="container-pw flex max-w-xl flex-col items-center py-24 text-center">
      <ButterflyGlyph tone="blush" className="h-16 w-20" />
      <p className="eyebrow mt-6">Page not found</p>
      <h1 className="mt-3 text-h1">This page fluttered away</h1>
      <p className="mt-4 text-muted">The link may be old or mistyped. Let&apos;s find you something pretty instead.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <ButtonLink href="/">Go home</ButtonLink>
        <ButtonLink href="/new-arrivals" variant="secondary">
          New arrivals
        </ButtonLink>
      </div>
    </div>
  );
}
