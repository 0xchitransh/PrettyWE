import type { Motif, Palette } from "@/lib/catalog-types";

/**
 * Original, illustrated placeholder art for demo products. Rendered inline as
 * SVG so it costs no network requests and never shifts layout. Real product
 * photography replaces it through the `photo` image kind.
 */

interface Tones {
  top: string;
  bottom: string;
  arch: string;
  main: string;
  soft: string;
  accent: string;
  line: string;
}

const PALETTES: Record<Palette, Tones> = {
  blush: { top: "#FBEFF1", bottom: "#F0D2D8", arch: "#F8E6EA", main: "#E3A9B6", soft: "#F4D3DA", accent: "#C8A66A", line: "#8E3B52" },
  berry: { top: "#F6E8EC", bottom: "#E5C1CB", arch: "#F1DCE2", main: "#8A3550", soft: "#B66A80", accent: "#C8A66A", line: "#5C2034" },
  ivory: { top: "#FDF9F4", bottom: "#EFE4D7", arch: "#F8F1E8", main: "#F1E5D5", soft: "#E6D5C0", accent: "#C8A66A", line: "#7D6450" },
  champagne: { top: "#FBF4E8", bottom: "#EDDCBC", arch: "#F7EDD9", main: "#D9BC85", soft: "#EAD7B0", accent: "#B48E4D", line: "#6F5329" },
  cherry: { top: "#FBEDEE", bottom: "#EFC8CC", arch: "#F8E0E2", main: "#C45C66", soft: "#E2959C", accent: "#C8A66A", line: "#7E2B35" },
  rose: { top: "#FBF0F2", bottom: "#ECCFD7", arch: "#F6E4E9", main: "#D99AAB", soft: "#EBC2CD", accent: "#C8A66A", line: "#7F3A50" },
  sage: { top: "#F4F6EF", bottom: "#DBE2D1", arch: "#ECF0E5", main: "#A9B79E", soft: "#CBD5C1", accent: "#C8A66A", line: "#4F5C46" },
};

function MotifShape({ motif, t }: { motif: Motif; t: Tones }) {
  const stroke = { stroke: t.line, strokeWidth: 2.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  switch (motif) {
    case "dress":
      return (
        <g>
          <path d="M176 128 L170 160 M224 128 L230 160" {...stroke} fill="none" />
          <path d="M168 160 Q200 172 232 160 L240 214 Q300 320 318 404 Q200 428 82 404 Q100 320 160 214 Z" fill={t.main} {...stroke} />
          <path d="M160 214 Q200 228 240 214" fill="none" {...stroke} />
          <path d="M150 300 Q200 316 250 300 M120 360 Q200 380 280 360" fill="none" stroke={t.soft} strokeWidth={3} />
          <circle cx="200" cy="221" r="6" fill={t.accent} />
        </g>
      );
    case "top":
      return (
        <g>
          <ellipse cx="128" cy="200" rx="46" ry="40" fill={t.soft} {...stroke} />
          <ellipse cx="272" cy="200" rx="46" ry="40" fill={t.soft} {...stroke} />
          <path d="M152 166 Q200 190 248 166 L262 330 Q200 344 138 330 Z" fill={t.main} {...stroke} />
          <path d="M176 172 Q200 200 224 172" fill="none" {...stroke} />
          {[210, 240, 270, 300].map((y) => (
            <circle key={y} cx="200" cy={y} r="4" fill={t.accent} />
          ))}
        </g>
      );
    case "skirt":
      return (
        <g>
          <rect x="150" y="150" width="100" height="26" rx="6" fill={t.soft} {...stroke} />
          <path d="M150 176 L250 176 L300 380 Q200 396 100 380 Z" fill={t.main} {...stroke} />
          {[-60, -30, 0, 30, 60].map((dx) => (
            <path key={dx} d={`M${200 + dx * 0.55} 178 L${200 + dx * 1.45} 386`} stroke={t.line} strokeWidth={1.5} opacity={0.5} />
          ))}
          <circle cx="250" cy="163" r="5" fill={t.accent} />
        </g>
      );
    case "bag":
      return (
        <g>
          <path d="M150 210 Q150 110 200 110 Q250 110 250 210" fill="none" stroke={t.accent} strokeWidth={5} strokeDasharray="2 9" strokeLinecap="round" />
          <rect x="112" y="200" width="176" height="150" rx="26" fill={t.main} {...stroke} />
          <path d="M112 228 Q200 300 288 228 L288 226 Q288 200 262 200 L138 200 Q112 200 112 226 Z" fill={t.soft} {...stroke} />
          <path d="M150 260 L250 330 M250 260 L150 330" stroke={t.line} strokeWidth={1.2} opacity={0.35} />
          <rect x="188" y="252" width="24" height="18" rx="5" fill={t.accent} />
        </g>
      );
    case "tote":
      return (
        <g>
          <path d="M160 200 Q160 120 200 120 Q240 120 240 200" fill="none" {...stroke} strokeWidth={6} />
          <path d="M118 196 L282 196 L270 384 Q200 394 130 384 Z" fill={t.main} {...stroke} />
          <rect x="160" y="250" width="80" height="56" rx="8" fill={t.soft} {...stroke} />
          <path d="M184 278 q8 -12 16 0 q8 -12 16 0 q-16 18 -16 18 q0 0 -16 -18" fill={t.accent} />
        </g>
      );
    case "earrings":
      return (
        <g>
          {[140, 260].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="190" r="34" fill="none" stroke={t.accent} strokeWidth={9} />
              <path d={`M${cx} 224 L${cx} 262`} stroke={t.accent} strokeWidth={3} />
              <circle cx={cx} cy="292" r="30" fill={t.main} {...stroke} />
              <circle cx={cx - 9} cy="282" r="8" fill="#fff" opacity={0.65} />
            </g>
          ))}
        </g>
      );
    case "necklace":
      return (
        <g>
          <path d="M110 130 Q200 360 290 130" fill="none" stroke={t.accent} strokeWidth={4} strokeDasharray="1 8" strokeLinecap="round" />
          <path d="M126 130 Q200 300 274 130" fill="none" stroke={t.line} strokeWidth={1.5} opacity={0.5} />
          <path d="M200 262 l26 30 l-26 44 l-26 -44 z" fill={t.main} {...stroke} />
          <circle cx="200" cy="254" r="8" fill={t.accent} />
        </g>
      );
    case "ring":
      return (
        <g>
          <circle cx="200" cy="290" r="78" fill="none" stroke={t.accent} strokeWidth={16} />
          <circle cx="200" cy="290" r="78" fill="none" stroke={t.line} strokeWidth={1.5} opacity={0.4} />
          <path d="M200 160 l30 26 l-30 40 l-30 -40 z" fill={t.main} {...stroke} />
          <path d="M170 186 L230 186" stroke={t.line} strokeWidth={1.5} />
        </g>
      );
    case "bow":
      return (
        <g>
          <path d="M200 250 Q120 150 92 200 Q70 270 200 262 Z" fill={t.main} {...stroke} />
          <path d="M200 250 Q280 150 308 200 Q330 270 200 262 Z" fill={t.main} {...stroke} />
          <path d="M190 262 L146 392 L176 380 L198 400 Z" fill={t.soft} {...stroke} />
          <path d="M210 262 L254 392 L224 380 L202 400 Z" fill={t.soft} {...stroke} />
          <rect x="182" y="236" width="36" height="38" rx="12" fill={t.main} {...stroke} />
          <circle cx="200" cy="255" r="5" fill={t.accent} />
        </g>
      );
    case "clip":
      return (
        <g>
          <path d="M110 220 Q200 150 290 220 L290 250 Q200 196 110 250 Z" fill={t.main} {...stroke} />
          {[130, 160, 190, 220, 250, 275].map((x, i) => (
            <path key={x} d={`M${x} ${246 - (i === 0 || i === 5 ? 8 : 0)} Q${x + 10} 330 ${x + 4} 360`} fill="none" stroke={t.line} strokeWidth={9} strokeLinecap="round" opacity={0.85} />
          ))}
          {[150, 200, 250].map((x) => (
            <circle key={x} cx={x} cy="208" r="9" fill="#FFFDF8" {...stroke} strokeWidth={1.5} />
          ))}
        </g>
      );
    case "scrunchie":
      return (
        <g>
          <path
            d="M200 160 q30 -10 44 14 q30 0 34 30 q24 20 10 46 q10 30 -16 46 q-6 30 -38 32 q-18 26 -48 14 q-30 10 -46 -14 q-30 -4 -34 -34 q-22 -20 -8 -46 q-8 -30 18 -44 q6 -30 38 -30 q16 -24 46 -14 z"
            fill={t.main}
            {...stroke}
          />
          <circle cx="200" cy="262" r="48" fill={t.top} {...stroke} />
          <path d="M150 210 q10 10 0 20 M250 210 q-10 10 0 20 M150 310 q10 -10 0 -20 M250 310 q-10 -10 0 -20" stroke={t.line} strokeWidth={1.5} fill="none" opacity={0.5} />
        </g>
      );
    case "heels":
      return (
        <g>
          <path d="M96 330 Q120 240 196 236 Q250 236 278 196 L300 196 L304 250 Q292 300 250 320 L170 336 Q120 344 96 330 Z" fill={t.main} {...stroke} />
          <path d="M278 250 L282 386 L302 386 L304 250" fill={t.soft} {...stroke} />
          <path d="M96 330 Q150 350 250 320" fill="none" {...stroke} />
          <path d="M226 236 Q240 200 280 196" fill="none" stroke={t.accent} strokeWidth={4} />
          <circle cx="272" cy="214" r="6" fill={t.accent} />
        </g>
      );
    case "flats":
      return (
        <g>
          <path d="M86 320 Q96 252 180 250 L300 252 Q330 262 322 300 Q314 340 250 344 L130 346 Q90 344 86 320 Z" fill={t.main} {...stroke} />
          <path d="M150 252 Q200 300 268 254" fill={t.top} {...stroke} />
          <path d="M172 258 Q200 226 236 258" fill="none" stroke={t.line} strokeWidth={5} />
          <rect x="226" y="250" width="16" height="12" rx="3" fill={t.accent} />
        </g>
      );
    case "watch":
      return (
        <g>
          <rect x="172" y="100" width="56" height="110" rx="14" fill={t.soft} {...stroke} />
          <rect x="172" y="320" width="56" height="110" rx="14" fill={t.soft} {...stroke} />
          <circle cx="200" cy="265" r="76" fill={t.accent} {...stroke} />
          <circle cx="200" cy="265" r="62" fill="#FFFCF7" {...stroke} strokeWidth={1.5} />
          <path d="M200 265 L200 222 M200 265 L230 280" {...stroke} />
          {[0, 90, 180, 270].map((a) => (
            <circle key={a} cx={200 + 50 * Math.cos((a * Math.PI) / 180)} cy={265 + 50 * Math.sin((a * Math.PI) / 180)} r="3.5" fill={t.line} />
          ))}
        </g>
      );
    case "sunglasses":
      return (
        <g>
          <path d="M84 230 Q88 210 128 212 Q176 214 186 236 Q184 298 134 300 Q90 298 84 230 Z" fill={t.main} {...stroke} />
          <path d="M316 230 Q312 210 272 212 Q224 214 214 236 Q216 298 266 300 Q310 298 316 230 Z" fill={t.main} {...stroke} />
          <path d="M186 240 Q200 226 214 240" fill="none" {...stroke} strokeWidth={4} />
          <path d="M84 226 L64 206 M316 226 L336 206" {...stroke} strokeWidth={4} />
          <path d="M108 236 Q120 226 138 228" stroke="#fff" strokeWidth={5} opacity={0.5} fill="none" strokeLinecap="round" />
        </g>
      );
    case "lipstick":
      return (
        <g>
          <path d="M176 196 L176 170 Q176 120 222 104 L224 196 Z" fill={t.main} {...stroke} />
          <rect x="166" y="196" width="68" height="40" rx="6" fill={t.accent} {...stroke} />
          <rect x="156" y="236" width="88" height="160" rx="12" fill={t.soft} {...stroke} />
          <path d="M156 300 L244 300" stroke={t.line} strokeWidth={1.5} opacity={0.5} />
        </g>
      );
    case "compact":
      return (
        <g>
          <ellipse cx="200" cy="320" rx="104" ry="40" fill={t.soft} {...stroke} />
          <path d="M96 320 L96 300 Q96 266 200 266 Q304 266 304 300 L304 320" fill={t.main} {...stroke} />
          <ellipse cx="200" cy="300" rx="104" ry="36" fill={t.accent} {...stroke} />
          <ellipse cx="200" cy="190" rx="92" ry="74" fill="#FFFCF7" {...stroke} transform="rotate(-12 200 190)" />
          <path d="M150 170 Q170 150 200 152" stroke={t.soft} strokeWidth={6} fill="none" strokeLinecap="round" />
        </g>
      );
    case "gift":
      return (
        <g>
          <rect x="112" y="236" width="176" height="150" rx="10" fill={t.main} {...stroke} />
          <rect x="100" y="206" width="200" height="40" rx="8" fill={t.soft} {...stroke} />
          <rect x="188" y="206" width="24" height="180" fill={t.accent} />
          <path d="M200 206 Q150 140 140 176 Q138 206 200 206 Z" fill={t.accent} {...stroke} />
          <path d="M200 206 Q250 140 260 176 Q262 206 200 206 Z" fill={t.accent} {...stroke} />
        </g>
      );
    case "candle":
      return (
        <g>
          <path d="M200 150 Q186 176 200 196 Q214 176 200 150 Z" fill={t.accent} {...stroke} strokeWidth={1.5} />
          <path d="M200 196 L200 214" {...stroke} />
          <rect x="132" y="214" width="136" height="172" rx="22" fill={t.soft} {...stroke} />
          <rect x="132" y="214" width="136" height="30" rx="14" fill={t.top} {...stroke} />
          <rect x="156" y="276" width="88" height="56" rx="6" fill={t.main} {...stroke} strokeWidth={1.5} />
        </g>
      );
  }
}

export function ProductArt({
  motif,
  palette,
  className,
  title,
}: {
  motif: Motif;
  palette: Palette;
  className?: string;
  title: string;
}) {
  const t = PALETTES[palette];
  // No <defs>/ids: hidden routes stay in the DOM (Activity), and id-referenced
  // paint servers inside hidden SVGs can fail to render elsewhere.
  return (
    <svg viewBox="0 0 400 500" role="img" aria-label={title} className={className} preserveAspectRatio="xMidYMid slice">
      <rect width="400" height="500" fill={t.top} />
      <ellipse cx="200" cy="560" rx="360" ry="300" fill={t.bottom} />
      <path d="M60 500 L60 210 Q60 70 200 70 Q340 70 340 210 L340 500 Z" fill={t.arch} opacity={0.9} />
      <ellipse cx="200" cy="420" rx="130" ry="16" fill={t.line} opacity={0.08} />
      <MotifShape motif={motif} t={t} />
      <path d="M330 96 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 z" fill={t.accent} opacity={0.9} />
      <path d="M78 150 l2.5 6 l6 2.5 l-6 2.5 l-2.5 6 l-2.5 -6 l-6 -2.5 l6 -2.5 z" fill={t.accent} opacity={0.7} />
    </svg>
  );
}
