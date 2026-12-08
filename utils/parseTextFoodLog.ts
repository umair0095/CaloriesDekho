/**
 * Parses free-text food log lines such as
 *   "200g chicken + 1 cup yogurt + 2 tbsp olive oil + 100ml milk".
 *
 * Splits on `+` or newlines (commas are part of food names, not separators).
 *
 * Each segment is parsed as:
 *   [amount] [unit?] [food name]
 *
 * Supported units (all converted to grams using standard household values):
 *   weight  — mg, g/gm/gram(s), kg, oz, lb/pound(s)
 *   volume  — ml, l/litre(s), tsp, tbsp, cup(s)            (assumes water density 1 g/ml)
 *   count   — piece(s)/pc(s), slice(s), serving(s)         (uses sensible defaults)
 *
 * Examples:
 *   "200g chicken"       → 200 g
 *   "1 cup yogurt"       → 240 g
 *   "2 tbsp olive oil"   → 30 g
 *   "1/2 cup milk"       → 120 g
 *   "1.5 oz cheese"      → ~42.5 g
 *   "3 slices bread"     → 75 g
 *   "chicken biryani"    → 100 g (default — no amount supplied)
 */

export type ParsedFoodSegment = {
  /** Final amount in grams used for nutrition math. */
  amountGrams: number;
  /** Cleaned food query string sent to the search backend. */
  query: string;
  /** Original numeric amount the user typed (e.g. 1, 2, 1.5). */
  displayAmount?: number;
  /** Original (canonical) unit the user typed (e.g. "tbsp", "cup", "ml"). */
  displayUnit?: string;
};

// Split on `+` signs or newlines. Commas stay inside the food name.
const SPLIT_RE = /\+|\n/g;

// Number group: integer / decimal / fraction (e.g. 200, 1.5, 1/2)
const NUMBER_RE = /^(\d+(?:\.\d+)?(?:\/\d+)?)\s*/;

// One alphabetic unit token (1–14 letters, no digits)
const UNIT_RE = /^([a-zA-Z]+)\b\s*/;

/** All supported units with their conversion to grams. */
const UNIT_TO_GRAMS: Record<string, number> = {
  // ── weight ──────────────────────────────────────────────────
  mg: 0.001, milligram: 0.001, milligrams: 0.001,
  g: 1, gm: 1, gms: 1, gram: 1, grams: 1,
  kg: 1000, kgs: 1000, kilo: 1000, kilos: 1000, kilogram: 1000, kilograms: 1000,
  oz: 28.3495, ounce: 28.3495, ounces: 28.3495,
  lb: 453.592, lbs: 453.592, pound: 453.592, pounds: 453.592,
  // ── volume (assumes water density: 1 ml ≈ 1 g) ─────────────
  ml: 1, milliliter: 1, milliliters: 1, millilitre: 1, millilitres: 1,
  l: 1000, lt: 1000, ltr: 1000, liter: 1000, liters: 1000, litre: 1000, litres: 1000,
  tsp: 5, teaspoon: 5, teaspoons: 5,
  tbsp: 15, tbs: 15, tbl: 15, tablespoon: 15, tablespoons: 15,
  cup: 240, cups: 240,
  // ── count (rough defaults) ─────────────────────────────────
  piece: 50, pieces: 50, pc: 50, pcs: 50, pce: 50,
  slice: 25, slices: 25,
  serving: 100, servings: 100, srv: 100,
};

/** Canonical short label shown back to the user (lower = preferred). */
const CANONICAL_UNIT_LABEL: Record<string, string> = {
  mg: 'mg',
  g: 'g',
  kg: 'kg',
  oz: 'oz',
  lb: 'lb',
  ml: 'ml',
  l: 'l',
  tsp: 'tsp',
  tbsp: 'tbsp',
  cup: 'cup',
  piece: 'piece',
  slice: 'slice',
  serving: 'serving',
};

/** Map any alias to its canonical key in CANONICAL_UNIT_LABEL. */
const UNIT_ALIAS_TO_CANONICAL: Record<string, string> = {
  // weight
  mg: 'mg', milligram: 'mg', milligrams: 'mg',
  g: 'g', gm: 'g', gms: 'g', gram: 'g', grams: 'g',
  kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', kilogram: 'kg', kilograms: 'kg',
  oz: 'oz', ounce: 'oz', ounces: 'oz',
  lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb',
  // volume
  ml: 'ml', milliliter: 'ml', milliliters: 'ml', millilitre: 'ml', millilitres: 'ml',
  l: 'l', lt: 'l', ltr: 'l', liter: 'l', liters: 'l', litre: 'l', litres: 'l',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  tbsp: 'tbsp', tbs: 'tbsp', tbl: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  cup: 'cup', cups: 'cup',
  // count
  piece: 'piece', pieces: 'piece', pc: 'piece', pcs: 'piece', pce: 'piece',
  slice: 'slice', slices: 'slice',
  serving: 'serving', servings: 'serving', srv: 'serving',
};

/** Parse "200", "1.5", or "1/2" into a JS number. */
function parseAmountNumber(raw: string): number {
  if (raw.includes('/')) {
    const [n, d] = raw.split('/').map((s) => parseFloat(s));
    return d > 0 ? n / d : NaN;
  }
  return parseFloat(raw);
}

/**
 * Parse a single segment like "1 cup yogurt" or "200g chicken" or "chicken curry".
 *
 * Returns null if the segment is empty.
 */
function parseSegment(segment: string): ParsedFoodSegment | null {
  let rest = segment.trim();
  if (!rest) return null;

  // Try to match a leading number
  const numMatch = rest.match(NUMBER_RE);
  if (!numMatch) {
    // No leading amount — treat the whole thing as the food name @ default 100g.
    return { amountGrams: 100, query: rest };
  }
  const amount = parseAmountNumber(numMatch[1]);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { amountGrams: 100, query: rest };
  }
  rest = rest.slice(numMatch[0].length);

  // Try to match a unit token. If the token isn't a known unit, treat it as
  // part of the food name (e.g. "1 chicken sandwich" → 1 piece-default).
  const unitMatch = rest.match(UNIT_RE);
  let unitGramFactor: number | null = null;
  let canonicalUnit: string | undefined;
  if (unitMatch) {
    const candidate = unitMatch[1].toLowerCase();
    const canon = UNIT_ALIAS_TO_CANONICAL[candidate];
    if (canon) {
      unitGramFactor = UNIT_TO_GRAMS[candidate];
      canonicalUnit = CANONICAL_UNIT_LABEL[canon];
      rest = rest.slice(unitMatch[0].length);
    }
  }

  const query = rest.trim();
  // If user typed only a number (e.g. "200g") without a food → invalid
  if (!query) return null;

  if (unitGramFactor != null) {
    return {
      amountGrams: +(amount * unitGramFactor).toFixed(2),
      query,
      displayAmount: amount,
      displayUnit: canonicalUnit,
    };
  }

  // Number was given but no recognized unit — treat it as a "piece" count.
  return {
    amountGrams: +(amount * UNIT_TO_GRAMS.piece).toFixed(2),
    query,
    displayAmount: amount,
    displayUnit: 'piece',
  };
}

export function parseTextFoodLogInput(raw: string): ParsedFoodSegment[] {
  return raw
    .split(SPLIT_RE)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(parseSegment)
    .filter((seg): seg is ParsedFoodSegment => seg != null);
}

/**
 * Format the amount + unit back for display in the breakdown, e.g.
 *   "1 cup (240g)" or "200g" or "2 tbsp (30g)".
 */
export function formatAmountForDisplay(seg: {
  amountGrams: number;
  displayAmount?: number;
  displayUnit?: string;
}): string {
  const grams = Math.round(seg.amountGrams);
  if (!seg.displayUnit || seg.displayUnit === 'g') return `${grams}g`;
  const amt = seg.displayAmount ?? 1;
  // Pluralize for count-based units (cup, tbsp, tsp, slice, piece, serving)
  const showsBoth = seg.displayUnit !== 'g' && seg.displayUnit !== 'kg' &&
                    seg.displayUnit !== 'mg' && seg.displayUnit !== 'oz' && seg.displayUnit !== 'lb';
  const niceAmt = Number.isInteger(amt) ? `${amt}` : `${amt}`;
  const unitLabel = (() => {
    if (amt === 1) return seg.displayUnit;
    // simple pluralization for the user-facing units that need it
    if (seg.displayUnit === 'cup') return 'cups';
    if (seg.displayUnit === 'tbsp' || seg.displayUnit === 'tsp') return seg.displayUnit; // tbsp/tsp stay
    if (seg.displayUnit === 'piece') return 'pieces';
    if (seg.displayUnit === 'slice') return 'slices';
    if (seg.displayUnit === 'serving') return 'servings';
    return seg.displayUnit;
  })();
  return showsBoth ? `${niceAmt} ${unitLabel} (${grams}g)` : `${niceAmt} ${unitLabel}`;
}
