import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';

/**
 * Food-category line icons from the "Food Category Icons" design handoff.
 * 24×24 stroke glyphs, one fixed hue per category. Resolve a food to a key with
 * `resolveFoodIconKey()` (keyword match on name + category), then render here.
 * Replaces the older Ionicon-based food-category icon.
 */
export type FoodIconKey =
  | 'coldDrink' | 'hotDrink' | 'karahi' | 'roti' | 'yogurt' | 'milk' | 'eggs'
  | 'bread' | 'fruit' | 'vegetable' | 'rice' | 'biryani' | 'salad' | 'sauce'
  | 'chocolate' | 'biscuit' | 'oilGhee' | 'meat' | 'seafood' | 'nuts' | 'generic';

type Shape =
  | { t: 'path'; d: string }
  | { t: 'circle'; cx: number; cy: number; r: number }
  | { t: 'rect'; x: number; y: number; w: number; h: number; rx: number };

const ICONS: Record<FoodIconKey, { color: string; shapes: Shape[] }> = {
  coldDrink: { color: '#0082A8', shapes: [
    { t: 'path', d: 'M7 4h10l-1.3 14.5A2 2 0 0 1 13.7 20h-3.4a2 2 0 0 1-2-1.5z' },
    { t: 'path', d: 'M6.4 9.5h11.2' },
    { t: 'path', d: 'M14 4l2.5-3' },
  ] },
  hotDrink: { color: '#BB6546', shapes: [
    { t: 'path', d: 'M5 9h11v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5z' },
    { t: 'path', d: 'M16 10.5h1.5a2.2 2.2 0 0 1 0 4.4H16' },
    { t: 'path', d: 'M9 5.5c0-1 .8-1.3.8-2.3S9 1.5 9 1.5' },
    { t: 'path', d: 'M13 5.5c0-1 .8-1.3.8-2.3S13 1.5 13 1.5' },
  ] },
  karahi: { color: '#A85844', shapes: [
    { t: 'path', d: 'M2 9h20' },
    { t: 'path', d: 'M3 9a9 5.5 0 0 0 18 0' },
    { t: 'circle', cx: 1.6, cy: 9, r: 1.6 },
    { t: 'circle', cx: 22.4, cy: 9, r: 1.6 },
  ] },
  roti: { color: '#B5915F', shapes: [
    { t: 'circle', cx: 12, cy: 12, r: 8 },
    { t: 'path', d: 'M6.5 9.5c3 1.8 8 1.8 11 0' },
    { t: 'path', d: 'M6.5 14.5c3-1.8 8-1.8 11 0' },
  ] },
  yogurt: { color: '#8A8679', shapes: [
    { t: 'path', d: 'M4 10.5a8 5.5 0 0 0 16 0' },
    { t: 'path', d: 'M4 10.5h16' },
    { t: 'path', d: 'M9 7.5c1 1.2 1.2 2 3 2s2-.8 3-2' },
  ] },
  milk: { color: '#8C9AA7', shapes: [
    { t: 'path', d: 'M7.5 5h9v14a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 7.5 19z' },
    { t: 'path', d: 'M7.5 5l4.5-2.5L16.5 5' },
    { t: 'path', d: 'M12 2.5V5' },
  ] },
  eggs: { color: '#BCA260', shapes: [
    { t: 'path', d: 'M9 4.5C6.8 4.5 5 8 5 11.5S6.8 18 9 18s4-3 4-6.5S11.2 4.5 9 4.5z' },
    { t: 'path', d: 'M16 10c-1.5 0-2.7 1.8-2.7 4s1.2 4 2.7 4 2.7-1.8 2.7-4-1.2-4-2.7-4z' },
  ] },
  bread: { color: '#AA714A', shapes: [
    { t: 'path', d: 'M4 19v-6a8 6 0 0 1 16 0v6z' },
    { t: 'path', d: 'M10 19v-6.5' },
    { t: 'path', d: 'M14 19v-6.5' },
  ] },
  fruit: { color: '#CC624E', shapes: [
    { t: 'path', d: 'M12 8c2.5-2.4 6.5-.6 6.5 3.2 0 3.8-2.8 7.8-6.5 7.8s-6.5-4-6.5-7.8C5.5 7.4 9.5 5.6 12 8z' },
    { t: 'path', d: 'M12 8V4M12 4c1.5 0 2.5-1 2.5-1' },
  ] },
  vegetable: { color: '#C16229', shapes: [
    { t: 'path', d: 'M14.5 5c1 3-1 8-4.5 12-1.3 1.5-2.7 2.8-2.7 2.8s-.6-2 .5-5C9 10 11 6.5 14.5 5z' },
    { t: 'path', d: 'M14.5 6l2-2.3' },
    { t: 'path', d: 'M16.3 7.6l2-1.3' },
    { t: 'path', d: 'M13 4.3l1.3-2' },
  ] },
  rice: { color: '#988E7B', shapes: [
    { t: 'path', d: 'M4 13.5a8 5 0 0 0 16 0' },
    { t: 'path', d: 'M4 13.5h16' },
    { t: 'path', d: 'M9.5 9.5l.8-2' },
    { t: 'path', d: 'M12 9l.4-2.3' },
    { t: 'path', d: 'M14.5 9.5l-.8-2' },
  ] },
  biryani: { color: '#C36C36', shapes: [
    { t: 'path', d: 'M5 11h14v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z' },
    { t: 'path', d: 'M6 11c0-3.5 2.5-6 6-6s6 2.5 6 6' },
    { t: 'circle', cx: 12, cy: 4.3, r: 1 },
  ] },
  salad: { color: '#67863A', shapes: [
    { t: 'path', d: 'M4 13a8 5 0 0 0 16 0' },
    { t: 'path', d: 'M4 13h16' },
    { t: 'path', d: 'M9.5 9c0-2 1.3-3.3 3.3-3.3-.4 2-1.3 3.3-3.3 3.3z' },
    { t: 'circle', cx: 14.5, cy: 9.5, r: 1 },
  ] },
  sauce: { color: '#B5494E', shapes: [
    { t: 'path', d: 'M10 3.5h4v2.7l2 2.3v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-10l2-2.3z' },
    { t: 'path', d: 'M9 14h6' },
  ] },
  chocolate: { color: '#6E3E32', shapes: [
    { t: 'rect', x: 5, y: 7, w: 14, h: 10, rx: 1.5 },
    { t: 'path', d: 'M9.7 7v10' },
    { t: 'path', d: 'M14.3 7v10' },
    { t: 'path', d: 'M5 12h14' },
  ] },
  biscuit: { color: '#AF8A63', shapes: [
    { t: 'circle', cx: 12, cy: 12, r: 7.5 },
    { t: 'circle', cx: 9, cy: 9.5, r: 0.7 },
    { t: 'circle', cx: 15, cy: 10.5, r: 0.7 },
    { t: 'circle', cx: 10.5, cy: 14.5, r: 0.7 },
    { t: 'circle', cx: 14.5, cy: 15, r: 0.7 },
  ] },
  oilGhee: { color: '#B0954A', shapes: [
    { t: 'path', d: 'M8.5 9.5h7V19a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2z' },
    { t: 'path', d: 'M10.3 9.5V6.5h3.4v3' },
    { t: 'path', d: 'M9.8 6.5h4.4' },
    { t: 'path', d: 'M8.5 14h7' },
  ] },
  // Extra keys the app already referenced (no handoff art → simple stand-ins).
  meat: { color: '#C05B45', shapes: [
    { t: 'path', d: 'M14 4.5a5 5 0 0 0-7 7l-3 3a2.1 2.1 0 0 0 3 3l3-3a5 5 0 0 0 7-7' },
    { t: 'circle', cx: 15.5, cy: 8.5, r: 1 },
  ] },
  seafood: { color: '#3E7FB0', shapes: [
    { t: 'path', d: 'M3 12c3-4.5 9-4.5 12 0-3 4.5-9 4.5-12 0z' },
    { t: 'path', d: 'M15 12l5-3v6z' },
    { t: 'circle', cx: 7, cy: 11, r: 0.7 },
  ] },
  nuts: { color: '#9C7A4E', shapes: [
    { t: 'path', d: 'M12 4c4 0 7 3.5 7 8s-3 8-7 8-7-3.5-7-8 3-8 7-8z' },
    { t: 'path', d: 'M8.5 9c2 2.5 5 2.5 7 0' },
  ] },
  generic: { color: '#847F7A', shapes: [
    { t: 'circle', cx: 12, cy: 13, r: 7 },
    { t: 'path', d: 'M12 9v8' },
    { t: 'path', d: 'M4 13h16' },
  ] },
};

export default function FoodIcon({ iconKey, size = 18 }: { iconKey: FoodIconKey; size?: number }) {
  const { color, shapes } = ICONS[iconKey] ?? ICONS.generic;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      {shapes.map((sh, i) => {
        if (sh.t === 'circle') return <Circle key={i} cx={sh.cx} cy={sh.cy} r={sh.r} />;
        if (sh.t === 'rect') return <Rect key={i} x={sh.x} y={sh.y} width={sh.w} height={sh.h} rx={sh.rx} />;
        return <Path key={i} d={sh.d} />;
      })}
    </Svg>
  );
}

export function foodIconColor(key: FoodIconKey): string {
  return (ICONS[key] ?? ICONS.generic).color;
}

/** Keyword rules, most specific first — matched against name + category text. */
const RULES: { key: FoodIconKey; kw: RegExp }[] = [
  { key: 'biryani', kw: /biryani|pulao|pilau|pilaf|zarda|tahari/ },
  { key: 'karahi', kw: /karahi|handi|korma|qorma|nihari|haleem|curry|salan|masala|gravy|\bdaal\b|\bdal\b|lentil|chana|chole|qeema|keema|kofta|paneer|saag|palak/ },
  { key: 'roti', kw: /roti|paratha|naan|chapati|chapatti|phulka|kulcha/ },
  { key: 'rice', kw: /\brice\b|chawal|khichdi|khichri|kheer/ },
  { key: 'salad', kw: /salad|raita|kachumber/ },
  { key: 'yogurt', kw: /yogurt|yoghurt|dahi|lassi|curd/ },
  { key: 'milk', kw: /\bmilk\b|doodh|cream/ },
  { key: 'eggs', kw: /\begg|omelet|omelette|anda/ },
  { key: 'bread', kw: /bread|toast|\bbun\b|sandwich|burger|loaf/ },
  { key: 'biscuit', kw: /biscuit|cookie|cracker|rusk/ },
  { key: 'chocolate', kw: /chocolate|candy|mithai|barfi|gulab|jalebi|halwa|dessert|sweet|cake|ice ?cream|kulfi/ },
  { key: 'oilGhee', kw: /\boil\b|ghee|butter|margarine|lard|shortening|vanaspati|tallow|dripping/ },
  { key: 'sauce', kw: /sauce|ketchup|chutney|achar|pickle|dressing|\bdip\b/ },
  { key: 'coldDrink', kw: /cola|soda|pepsi|coke|sprite|juice|shake|smoothie|soft ?drink|energy drink|lemonade|sharbat|sherbet|squash|rooh ?afza|sattu|thandai|syrup|\bwater\b/ },
  { key: 'hotDrink', kw: /\btea\b|chai|coffee|latte|cappuccino|espresso|qahwa|kahwa/ },
  { key: 'seafood', kw: /fish|prawn|shrimp|crab|salmon|tuna|seafood|machli|tilapia|trout|mackerel|herring|sardine|\bcod\b|pomfret|rohu|hilsa|oyster|squid|lobster/ },
  { key: 'meat', kw: /chicken|mutton|beef|lamb|goat|\bmeat\b|steak|kebab|kabab|tikka|seekh|nugget|sausage|bihari|murgh|gosht|qeema|turkey|\bduck\b|veal|liver|paya|trotter|brain|magaz|ham\b|bacon|salami/ },
  { key: 'nuts', kw: /almond|cashew|walnut|peanut|pistachio|\bnut\b|badam|akhrot|chironji|charoli|chilgoza|pine ?nut|hazelnut|macadamia|pecan|\bseeds?\b/ },
  { key: 'fruit', kw: /apple|banana|mango|orange|grape|melon|berry|fruit|guava|papaya|peach|\bpear\b|dates|anaar|pomegranate|lychee|leechi|jamun|\bber\b|jujube|raisin|kishmish|apricot|khurmani|\bfig\b|anjeer|prune|alu ?bukhara|pineapple|strawberry|blueberr|raspberr|cherr|kiwi|coconut|nariyal|plum|lemon|\blime\b|nimbu|cantaloupe|kharbuza|watermelon|tarbooz/ },
  { key: 'vegetable', kw: /vegetable|\bveg\b|potato|aloo|gobi|spinach|palak|bhindi|okra|carrot|peas|matar|onion|tomato|cauliflower|brinjal|baingan|coriander|dhaniya|mint|pudina|taro|arbi|\byam\b|lotus|\bbeans?\b|guar|cabbage|capsicum|radish|mooli|turnip|shaljam|gourd|karela|tinda|pumpkin|kaddu|mushroom|\bcorn\b|makai|lettuce|cucumber|kheera|chili|mirch|ginger|adrak|garlic|lehsan|zucchini|courgette|beetroot|broccoli|leek|celery|asparagus|kale|greens/ },
];

/** Best-effort map from a food's name + category to a category icon key. */
export function resolveFoodIconKey(name?: string, category?: string): FoodIconKey {
  const hay = `${name ?? ''} ${category ?? ''}`.toLowerCase();
  for (const r of RULES) if (r.kw.test(hay)) return r.key;
  return 'generic';
}
