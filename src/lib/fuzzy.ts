/** Small, dependency-free typo-tolerant matching for catalogue search. */

export function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(text: string): string[] {
  const n = normalise(text);
  return n ? n.split(" ") : [];
}

/** Optimal string alignment distance (Levenshtein + adjacent transpositions). */
export function editDistance(a: string, b: string, max = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i++) d[i][0] = i;
  for (let j = 0; j < cols; j++) d[0][j] = j;
  for (let i = 1; i < rows; i++) {
    let rowMin = Infinity;
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, d[i - 2][j - 2] + 1);
      }
      d[i][j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

function allowedTypos(term: string): number {
  if (term.length <= 3) return 0;
  if (term.length <= 6) return 1;
  return 2;
}

/**
 * Scores how well `query` matches a document's tokens. Every query term must
 * match some token (exact, prefix or within the typo budget). Returns 0 for no match.
 */
export function matchScore(query: string, docTokens: string[]): number {
  const terms = tokenize(query);
  if (terms.length === 0) return 0;
  let score = 0;
  for (const term of terms) {
    let best = 0;
    for (const token of docTokens) {
      if (token === term) best = Math.max(best, 3);
      else if (token.startsWith(term) && term.length >= 2) best = Math.max(best, 2);
      else {
        // Tolerate simple plurals: "earring" vs "earrings".
        const singularToken = token.endsWith("s") ? token.slice(0, -1) : token;
        const singularTerm = term.endsWith("s") ? term.slice(0, -1) : term;
        if (singularToken === singularTerm) best = Math.max(best, 3);
        else {
          const budget = allowedTypos(term);
          if (budget > 0 && editDistance(singularTerm, singularToken, budget) <= budget) {
            best = Math.max(best, 1);
          }
        }
      }
      if (best === 3) break;
    }
    if (best === 0) return 0;
    score += best;
  }
  return score;
}
