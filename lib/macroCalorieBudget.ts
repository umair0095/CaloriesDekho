/** kcal per gram for macro targets (same as nutrition math elsewhere). */
const KP = 4;
const KC = 4;
const KF = 9;

export function macroKcalFromGrams(protein: number, carbs: number, fat: number): number {
  const p = Math.max(0, protein);
  const c = Math.max(0, carbs);
  const f = Math.max(0, fat);
  return p * KP + c * KC + f * KF;
}

function clampG(n: number, maxGrams: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(maxGrams, Math.max(0, Math.round(n)));
}

/** Max protein (g) that fits with given carbs & fat and a calorie goal. */
export function maxProteinGramsForCalorieGoal(
  calorieGoal: number,
  carbsG: number,
  fatG: number,
  maxGrams = 500
): number {
  if (!Number.isFinite(calorieGoal) || calorieGoal <= 0) return maxGrams;
  const room = calorieGoal - Math.max(0, carbsG) * KC - Math.max(0, fatG) * KF;
  return Math.max(0, Math.min(maxGrams, Math.floor(room / KP)));
}

export function maxCarbsGramsForCalorieGoal(
  calorieGoal: number,
  proteinG: number,
  fatG: number,
  maxGrams = 500
): number {
  if (!Number.isFinite(calorieGoal) || calorieGoal <= 0) return maxGrams;
  const room = calorieGoal - Math.max(0, proteinG) * KP - Math.max(0, fatG) * KF;
  return Math.max(0, Math.min(maxGrams, Math.floor(room / KC)));
}

export function maxFatGramsForCalorieGoal(
  calorieGoal: number,
  proteinG: number,
  carbsG: number,
  maxGrams = 500
): number {
  if (!Number.isFinite(calorieGoal) || calorieGoal <= 0) return maxGrams;
  const room = calorieGoal - Math.max(0, proteinG) * KP - Math.max(0, carbsG) * KC;
  return Math.max(0, Math.min(maxGrams, Math.floor(room / KF)));
}

/**
 * Never exceed calorieGoal: scale + trim fat → carbs → protein.
 */
function clampMacrosOverCalorieGoal(
  calorieGoal: number,
  protein: number,
  carbs: number,
  fat: number,
  maxGrams: number
): { protein: number; carbs: number; fat: number } {
  let p = clampG(protein, maxGrams);
  let c = clampG(carbs, maxGrams);
  let f = clampG(fat, maxGrams);

  let k = macroKcalFromGrams(p, c, f);
  if (k <= calorieGoal) {
    return { protein: p, carbs: c, fat: f };
  }

  const scale = calorieGoal / k;
  p = clampG(p * scale, maxGrams);
  c = clampG(c * scale, maxGrams);
  f = clampG(f * scale, maxGrams);
  k = macroKcalFromGrams(p, c, f);

  let guard = 0;
  while (k > calorieGoal && guard < 2000) {
    guard++;
    if (f > 0) f--;
    else if (c > 0) c--;
    else if (p > 0) p--;
    else break;
    k = macroKcalFromGrams(p, c, f);
  }

  return { protein: p, carbs: c, fat: f };
}

/**
 * Adjusts protein / carbs / fat (g) so macro kcal matches the daily calorie goal:
 * - Never exceeds the goal (trim + scale first).
 * - Then fills any deficit (carbs → fat → protein) up to maxGrams each.
 * - Uses +d fat / −2d carbs (or −2d protein) trades to close small integer kcal gaps.
 * If caps prevent hitting exactly 100%, stays as close as possible without going over.
 */
export function balanceMacrosToCalorieGoal(
  calorieGoal: number,
  protein: number,
  carbs: number,
  fat: number,
  maxGrams = 500
): { protein: number; carbs: number; fat: number } {
  if (!Number.isFinite(calorieGoal) || calorieGoal <= 0) {
    return {
      protein: clampG(protein, maxGrams),
      carbs: clampG(carbs, maxGrams),
      fat: clampG(fat, maxGrams),
    };
  }

  let { protein: p, carbs: c, fat: f } = clampMacrosOverCalorieGoal(
    calorieGoal,
    protein,
    carbs,
    fat,
    maxGrams
  );

  // Fill toward exact calorie goal
  let guard = 0;
  while (guard < 5000) {
    guard++;
    const k = macroKcalFromGrams(p, c, f);
    if (k >= calorieGoal) break;
    const deficit = calorieGoal - k;
    if (deficit >= 4 && c < maxGrams) {
      c++;
      continue;
    }
    if (deficit >= 9 && f < maxGrams) {
      f++;
      continue;
    }
    if (deficit >= 4 && p < maxGrams) {
      p++;
      continue;
    }
    break;
  }

  // Micro: +d fat & −2d carbs (or −2d protein) adds exactly d kcal
  guard = 0;
  while (guard < 200) {
    guard++;
    const k = macroKcalFromGrams(p, c, f);
    if (k >= calorieGoal) break;
    const deficit = calorieGoal - k;
    if (deficit < 1) break;
    const dMax = Math.min(Math.floor(deficit), maxGrams);
    let applied = false;
    for (let d = dMax; d >= 1; d--) {
      if (f + d <= maxGrams && c >= 2 * d) {
        f += d;
        c -= 2 * d;
        applied = true;
        break;
      }
      if (f + d <= maxGrams && p >= 2 * d) {
        f += d;
        p -= 2 * d;
        applied = true;
        break;
      }
    }
    if (!applied) break;
  }

  // Safety: never stay above goal
  while (macroKcalFromGrams(p, c, f) > calorieGoal) {
    if (f > 0) f--;
    else if (c > 0) c--;
    else if (p > 0) p--;
    else break;
  }

  return { protein: p, carbs: c, fat: f };
}

export type MacroDriver = 'protein' | 'carbs' | 'fat';

function kcalPerGramForDriver(driver: MacroDriver): number {
  return driver === 'fat' ? KF : KP;
}

function macroGrams(
  driver: MacroDriver,
  protein: number,
  carbs: number,
  fat: number
): number {
  if (driver === 'protein') return protein;
  if (driver === 'carbs') return carbs;
  return fat;
}

function setMacroGrams(
  driver: MacroDriver,
  grams: number,
  protein: number,
  carbs: number,
  fat: number
): { protein: number; carbs: number; fat: number } {
  if (driver === 'protein') return { protein: grams, carbs, fat };
  if (driver === 'carbs') return { protein, carbs: grams, fat };
  return { protein, carbs, fat: grams };
}

function isCompanion(driver: MacroDriver, macro: MacroDriver): boolean {
  return macro !== driver;
}

/** Nudge only non-driver macros until total kcal matches the goal (or caps block further change). */
function nudgeCompanionMacrosToGoal(
  calorieGoal: number,
  driver: MacroDriver,
  protein: number,
  carbs: number,
  fat: number,
  maxGrams: number
): { protein: number; carbs: number; fat: number } {
  let p = protein;
  let c = carbs;
  let f = fat;
  let guard = 0;
  while (guard < 5000) {
    guard++;
    const k = macroKcalFromGrams(p, c, f);
    if (k === calorieGoal) break;
    if (k > calorieGoal) {
      if (isCompanion(driver, 'fat') && f > 0) f--;
      else if (isCompanion(driver, 'carbs') && c > 0) c--;
      else if (isCompanion(driver, 'protein') && p > 0) p--;
      else break;
      continue;
    }
    const deficit = calorieGoal - k;
    if (isCompanion(driver, 'carbs') && deficit >= KC && c < maxGrams) {
      c++;
      continue;
    }
    if (isCompanion(driver, 'fat') && deficit >= KF && f < maxGrams) {
      f++;
      continue;
    }
    if (isCompanion(driver, 'protein') && deficit >= KP && p < maxGrams) {
      p++;
      continue;
    }
    break;
  }

  guard = 0;
  while (guard < 200) {
    guard++;
    const k = macroKcalFromGrams(p, c, f);
    if (k >= calorieGoal) break;
    const deficit = calorieGoal - k;
    if (deficit < 1) break;
    const dMax = Math.min(Math.floor(deficit), maxGrams);
    let applied = false;
    for (let d = dMax; d >= 1; d--) {
      if (
        isCompanion(driver, 'fat') &&
        isCompanion(driver, 'carbs') &&
        f + d <= maxGrams &&
        c >= 2 * d
      ) {
        f += d;
        c -= 2 * d;
        applied = true;
        break;
      }
      if (
        isCompanion(driver, 'fat') &&
        isCompanion(driver, 'protein') &&
        f + d <= maxGrams &&
        p >= 2 * d
      ) {
        f += d;
        p -= 2 * d;
        applied = true;
        break;
      }
      if (
        isCompanion(driver, 'carbs') &&
        isCompanion(driver, 'protein') &&
        c + d <= maxGrams &&
        p >= 2 * d
      ) {
        c += d;
        p -= 2 * d;
        applied = true;
        break;
      }
    }
    if (!applied) break;
  }

  while (macroKcalFromGrams(p, c, f) > calorieGoal) {
    if (isCompanion(driver, 'fat') && f > 0) f--;
    else if (isCompanion(driver, 'carbs') && c > 0) c--;
    else if (isCompanion(driver, 'protein') && p > 0) p--;
    else break;
  }

  return { protein: p, carbs: c, fat: f };
}

/**
 * User changed one macro (slider or text). That macro stays at the requested value;
 * the other two share the remaining calorie budget in proportion to their previous kcal split.
 */
export function adjustMacrosWithDriver(
  calorieGoal: number,
  current: { protein: number; carbs: number; fat: number },
  driver: MacroDriver,
  driverGrams: number,
  maxGrams = 500
): { protein: number; carbs: number; fat: number } {
  if (!Number.isFinite(calorieGoal) || calorieGoal <= 0) {
    return setMacroGrams(
      driver,
      clampG(driverGrams, maxGrams),
      clampG(current.protein, maxGrams),
      clampG(current.carbs, maxGrams),
      clampG(current.fat, maxGrams)
    );
  }

  const kDriver = kcalPerGramForDriver(driver);
  const maxDriverG = Math.min(maxGrams, Math.floor(calorieGoal / kDriver));
  const driverG = clampG(Math.min(driverGrams, maxDriverG), maxGrams);
  const driverKcal = driverG * kDriver;
  const remainingKcal = Math.max(0, calorieGoal - driverKcal);

  const companions: [MacroDriver, MacroDriver] =
    driver === 'protein' ? ['carbs', 'fat'] : driver === 'carbs' ? ['protein', 'fat'] : ['protein', 'carbs'];

  const c1K =
    macroGrams(companions[0], current.protein, current.carbs, current.fat) *
    kcalPerGramForDriver(companions[0]);
  const c2K =
    macroGrams(companions[1], current.protein, current.carbs, current.fat) *
    kcalPerGramForDriver(companions[1]);
  const sumCompanionK = c1K + c2K;

  let newC1K: number;
  let newC2K: number;
  if (sumCompanionK <= 0) {
    newC1K = remainingKcal / 2;
    newC2K = remainingKcal / 2;
  } else {
    newC1K = (remainingKcal * c1K) / sumCompanionK;
    newC2K = remainingKcal - newC1K;
  }

  const g1 = clampG(
    Math.round(newC1K / kcalPerGramForDriver(companions[0])),
    maxGrams
  );
  const g2 = clampG(
    Math.round(newC2K / kcalPerGramForDriver(companions[1])),
    maxGrams
  );

  let next = setMacroGrams(driver, driverG, current.protein, current.carbs, current.fat);
  next = setMacroGrams(companions[0], g1, next.protein, next.carbs, next.fat);
  next = setMacroGrams(companions[1], g2, next.protein, next.carbs, next.fat);

  if (macroKcalFromGrams(next.protein, next.carbs, next.fat) > calorieGoal) {
    next = clampMacrosOverCalorieGoal(
      calorieGoal,
      next.protein,
      next.carbs,
      next.fat,
      maxGrams
    );
    next = setMacroGrams(driver, driverG, next.protein, next.carbs, next.fat);
  }

  return nudgeCompanionMacrosToGoal(
    calorieGoal,
    driver,
    next.protein,
    next.carbs,
    next.fat,
    maxGrams
  );
}

/** When the daily calorie goal changes, scale macros to preserve ratios then fit the new goal. */
export function scaleMacrosToCalorieGoal(
  calorieGoal: number,
  protein: number,
  carbs: number,
  fat: number,
  maxGrams = 500
): { protein: number; carbs: number; fat: number } {
  if (!Number.isFinite(calorieGoal) || calorieGoal <= 0) {
    return {
      protein: clampG(protein, maxGrams),
      carbs: clampG(carbs, maxGrams),
      fat: clampG(fat, maxGrams),
    };
  }
  const oldK = macroKcalFromGrams(protein, carbs, fat);
  if (oldK <= 0) {
    return balanceMacrosToCalorieGoal(calorieGoal, protein, carbs, fat, maxGrams);
  }
  const scale = calorieGoal / oldK;
  return balanceMacrosToCalorieGoal(
    calorieGoal,
    clampG(protein * scale, maxGrams),
    clampG(carbs * scale, maxGrams),
    clampG(fat * scale, maxGrams),
    maxGrams
  );
}
