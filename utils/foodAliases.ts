/**
 * foodAliases.ts
 *
 * Maps user input terms (Urdu, common misspellings, short-forms, brand-agnostic
 * names) to one or more English search terms that will match rows in both the
 * food_database catalog.
 *
 * Keys are always lowercase. Values are arrays of lowercase English terms that
 * will be sent as additional ILIKE patterns to the database.
 */
export const FOOD_ALIASES: Record<string, string[]> = {
  // ── Proteins ────────────────────────────────────────────────────────────────
  murgh:          ['chicken'],
  murghi:         ['chicken'],
  chicken:        ['chicken'],
  qeema:          ['ground beef', 'ground chicken', 'minced'],
  keema:          ['ground beef', 'ground chicken', 'minced'],
  gosht:          ['beef', 'mutton', 'lamb', 'meat'],
  beef:           ['beef'],
  mutton:         ['mutton', 'lamb', 'goat'],
  bakra:          ['goat', 'mutton'],
  lamb:           ['lamb', 'mutton'],
  machli:         ['fish'],
  machi:          ['fish'],
  maachli:        ['fish'],
  jheenga:        ['shrimp', 'prawn'],
  jhinga:         ['shrimp', 'prawn'],
  prawn:          ['shrimp', 'prawn'],
  anda:           ['egg'],
  anday:          ['egg'],
  egg:            ['egg'],

  // ── Dairy ───────────────────────────────────────────────────────────────────
  dahi:           ['yogurt', 'curd'],
  doodh:          ['milk'],
  makhan:         ['butter'],
  ghee:           ['ghee', 'clarified butter'],
  desi:           ['ghee', 'butter'],
  paneer:         ['cottage cheese', 'paneer'],
  lassi:          ['buttermilk', 'yogurt'],
  malai:          ['heavy cream', 'cream'],
  cream:          ['cream'],
  cheese:         ['cheese'],
  khoya:          ['evaporated milk'],
  mawa:           ['evaporated milk'],

  // ── Oils & Fats ─────────────────────────────────────────────────────────────
  tail:           ['oil'],
  teel:           ['sesame oil', 'sesame'],
  sarson:         ['mustard greens', 'mustard oil'],
  'sarson ka tel':['mustard oil'],
  olive:          ['olive oil'],
  cooking:        ['oil', 'vegetable oil'],
  vanaspati:      ['shortening', 'vegetable oil'],

  // ── Rice ────────────────────────────────────────────────────────────────────
  chawal:         ['rice'],
  chaawal:        ['rice'],
  rice:           ['rice'],
  basmati:        ['basmati rice', 'rice'],
  pulao:          ['rice cooked', 'basmati'],
  biryani:        ['basmati rice cooked', 'chicken', 'beef'],
  sella:          ['parboiled rice', 'rice'],

  // ── Wheat, Flour & Bread ────────────────────────────────────────────────────
  atta:           ['whole wheat flour', 'wheat flour'],
  maida:          ['all purpose flour', 'flour'],
  sooji:          ['semolina'],
  suji:           ['semolina'],
  rava:           ['semolina'],
  besan:          ['chickpea flour'],
  roti:           ['whole wheat flour', 'bread'],
  chapati:        ['whole wheat flour', 'bread'],
  paratha:        ['whole wheat flour', 'butter'],
  naan:           ['naan', 'bread flour'],
  bread:          ['bread'],
  flour:          ['flour', 'wheat flour'],
  seviyan:        ['vermicelli'],
  sevai:          ['vermicelli'],

  // ── Lentils & Legumes ───────────────────────────────────────────────────────
  daal:           ['lentil', 'dal'],
  dal:            ['lentil', 'dal'],
  masoor:         ['red lentil', 'masoor'],
  moong:          ['mung', 'moong'],
  mung:           ['mung beans'],
  maash:          ['urad', 'black gram'],
  urad:           ['black gram', 'urad'],
  chana:          ['chickpea', 'chana'],
  chanay:         ['chickpea'],
  rajma:          ['kidney bean'],
  'kala chana':   ['black chickpea', 'chickpea'],
  lobia:          ['black eyed peas', 'cowpea'],
  matar:          ['peas', 'green peas'],
  'toor dal':     ['pigeon peas'],
  arhar:          ['pigeon peas'],

  // ── Vegetables ──────────────────────────────────────────────────────────────
  aloo:           ['potato'],
  aaloo:          ['potato'],
  tamatar:        ['tomato'],
  pyaz:           ['onion'],
  piyaz:          ['onion'],
  palak:          ['spinach'],
  saag:           ['spinach', 'mustard greens', 'kale'],
  gobhi:          ['cauliflower'],
  'phool gobhi':  ['cauliflower'],
  'band gobhi':   ['cabbage'],
  baingan:        ['eggplant', 'brinjal'],
  brinjal:        ['eggplant'],
  bhindi:         ['okra'],
  gajar:          ['carrot'],
  shalgam:        ['turnip'],
  arvi:           ['taro'],
  karela:         ['bitter melon', 'bitter gourd'],
  lauki:          ['bottle gourd', 'zucchini'],
  ghia:           ['bottle gourd'],
  tinda:          ['apple gourd', 'zucchini'],
  kaddu:          ['pumpkin'],
  kheera:         ['cucumber'],
  'shimla mirch': ['bell pepper', 'capsicum'],
  capsicum:       ['bell pepper'],
  'hari mirch':   ['green chili', 'chili pepper'],
  'lal mirch':    ['red chili', 'chili'],
  mirch:          ['chili', 'pepper'],
  adrak:          ['ginger'],
  lehsan:         ['garlic'],
  'lasan':        ['garlic'],
  makai:          ['corn'],
  makki:          ['corn', 'cornmeal'],
  'shakarkandi':  ['sweet potato'],
  chukandar:      ['beetroot', 'beet'],
  mooli:          ['radish'],
  muli:           ['radish'],
  'sarson saag':  ['mustard greens'],
  methi:          ['fenugreek', 'fenugreek leaves'],
  kachnar:        ['kachnar'],
  patay:          ['leaves', 'greens'],

  // ── Fruits ──────────────────────────────────────────────────────────────────
  kela:           ['banana'],
  seb:            ['apple'],
  aam:            ['mango'],
  amrood:         ['guava'],
  narangi:        ['orange'],
  anar:           ['pomegranate'],
  khajoor:        ['dates'],
  anjeer:         ['fig'],
  khurmani:       ['apricot'],
  'aloo bukhara': ['plum'],
  kharbuza:       ['cantaloupe', 'melon'],
  tarbuz:         ['watermelon'],
  angoor:         ['grapes'],
  nashpati:       ['pear'],
  naashpati:      ['pear'],
  aadoo:          ['peach'],
  litchi:         ['lychee'],
  papita:         ['papaya'],
  nimbu:          ['lemon', 'lime'],
  'meetha nimbu': ['lime'],

  // ── Nuts & Seeds ────────────────────────────────────────────────────────────
  badam:          ['almond'],
  akhrot:         ['walnut'],
  kaju:           ['cashew'],
  pista:          ['pistachio'],
  mungphali:      ['peanut'],
  groundnut:      ['peanut'],
  til:            ['sesame'],
  'kalongi':      ['nigella'],
  chilgoza:       ['pine nuts'],
  alsi:           ['flaxseed'],
  'kaddu beej':   ['pumpkin seeds'],

  // ── Sweeteners ──────────────────────────────────────────────────────────────
  cheeni:         ['sugar'],
  chini:          ['sugar'],
  shahad:         ['honey'],
  gur:            ['molasses', 'jaggery'],
  jaggery:        ['molasses', 'jaggery'],
  shakkar:        ['sugar brown', 'raw sugar'],

  // ── Spices ──────────────────────────────────────────────────────────────────
  namak:          ['salt'],
  'kali mirch':   ['black pepper'],
  zeera:          ['cumin'],
  zira:           ['cumin'],
  dhania:         ['coriander'],
  haldi:          ['turmeric'],
  elaichi:        ['cardamom'],
  'illaichi':     ['cardamom'],
  dalchini:       ['cinnamon'],
  laung:          ['cloves'],
  'garam masala': ['garam masala'],
  imli:           ['tamarind'],
  'khatai':       ['tamarind', 'dried mango powder'],
  ajwain:         ['carom seeds'],
  'methi dana':   ['fenugreek seeds'],
  rai:            ['mustard seeds'],

  // ── Common cooking terms ─────────────────────────────────────────────────────
  cooked:         ['cooked'],
  raw:            ['raw'],
  fried:          ['fried'],
  boiled:         ['boiled', 'cooked'],
  grilled:        ['grilled'],
  roasted:        ['roasted'],
  baked:          ['baked'],
  steamed:        ['cooked'],

  // ── Generic / catch-all ─────────────────────────────────────────────────────
  protein:        ['chicken', 'beef', 'egg', 'lentil'],
  sabzi:          ['vegetable'],
  subzi:          ['vegetable'],
  vegetables:     ['vegetable'],
  fruit:          ['raw'],
  phal:           ['raw'],
  dry:            ['raw', 'dry'],
  whole:          ['whole'],
  milk:           ['milk'],
  water:          ['water'],
  juice:          ['juice'],
  soup:           ['broth', 'soup'],
  oil:            ['oil'],
  fat:            ['oil', 'fat', 'ghee'],
};

/**
 * Normalize a raw query: lowercase, remove punctuation except spaces,
 * collapse multiple spaces. Also strips leading gram quantities like "200g ".
 */
export function normalizeQuery(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^\d+(\.\d+)?\s*g\s+/i, '')  // strip leading "200g "
    .replace(/[^a-z0-9\u0600-\u06ff\s]/g, ' ')  // keep Arabic/Urdu chars too
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Expand a normalized query into a set of search terms using the alias map.
 *
 * e.g. "daal masoor" → ["daal masoor", "lentil", "dal", "masoor", "red lentil"]
 *
 * Returns unique terms, capped to avoid overly broad DB queries.
 */
export function expandQueryTerms(query: string): string[] {
  const normalized = normalizeQuery(query);
  const expanded = new Set<string>([normalized]);

  // Check whole query as alias key
  const wholeAliases = FOOD_ALIASES[normalized];
  if (wholeAliases) wholeAliases.forEach(a => expanded.add(a));

  // Check each word individually
  const words = normalized.split(/\s+/).filter(w => w.length >= 2);
  for (const word of words) {
    const wordAliases = FOOD_ALIASES[word];
    if (wordAliases) wordAliases.forEach(a => expanded.add(a));
    else expanded.add(word); // keep the original word as its own search term
  }

  // Cap at 6 terms to keep DB queries manageable
  return [...expanded].slice(0, 6);
}
