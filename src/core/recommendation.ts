import type { AppRules, Dish, MealRecommendation, RecommendationInput, RelaxedConstraint } from "./types";

type LunchSlot = "meatOrAquatic" | "vegetable" | "soup";

const LUNCH_REQUIREMENTS: Record<LunchSlot, number> = {
  meatOrAquatic: 2,
  vegetable: 1,
  soup: 1,
};

function normalize(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/g, "");
}

function hasAnyMatch(values: string[], targets: string[]): boolean {
  return targets.length === 0 || targets.some((target) => values.includes(target));
}

function dishMatchesProvince(dish: Dish, province: string): boolean {
  return dish.provinces.includes(province) || dish.provinces.includes("全国");
}

function ingredientMatches(dish: Dish, target: string): boolean {
  const normalizedTarget = normalize(target);
  if (!normalizedTarget) {
    return false;
  }

  return dish.ingredients.some((ingredient) => {
    const normalizedName = normalize(ingredient.name);
    return normalizedName.includes(normalizedTarget) || normalizedTarget.includes(normalizedName);
  });
}

function hasExcludedIngredient(dish: Dish, excludeIngredients: string[]): boolean {
  return excludeIngredients.some((ingredient) => ingredientMatches(dish, ingredient));
}

function isConstraintActive(input: RecommendationInput, constraint: RelaxedConstraint): boolean {
  switch (constraint) {
    case "cuisine":
      return Boolean(input.cuisine);
    case "province":
      return Boolean(input.province);
    case "season":
      return input.month !== undefined;
    case "time":
      return input.maxMinutes !== undefined;
    case "taste":
      return input.tastes.length > 0;
  }
}

function passesFilters(dish: Dish, input: RecommendationInput, relaxed: Set<RelaxedConstraint>): boolean {
  if (!passesNonRelaxableFilters(dish, input)) {
    return false;
  }

  if (input.cuisine && !relaxed.has("cuisine") && !dish.cuisines.includes(input.cuisine)) {
    return false;
  }

  if (input.province && !relaxed.has("province") && !dishMatchesProvince(dish, input.province)) {
    return false;
  }

  if (!relaxed.has("season") && !dish.seasons.includes(input.month)) {
    return false;
  }

  if (
    input.maxMinutes !== undefined &&
    !relaxed.has("time") &&
    dish.cooking.minutes !== undefined &&
    dish.cooking.minutes > input.maxMinutes
  ) {
    return false;
  }

  if (!relaxed.has("taste") && input.tastes.length > 0 && !hasAnyMatch(dish.tastes, input.tastes)) {
    return false;
  }

  return true;
}

function passesNonRelaxableFilters(dish: Dish, input: RecommendationInput): boolean {
  return dish.recommendation.mealTypes.includes(input.mealType) && !hasExcludedIngredient(dish, input.excludeIngredients);
}

function lunchSlotFor(dish: Dish): LunchSlot | undefined {
  if (dish.category === "meat" || dish.category === "aquatic") {
    return "meatOrAquatic";
  }

  if (dish.category === "vegetable") {
    return "vegetable";
  }

  if (dish.category === "soup") {
    return "soup";
  }

  return undefined;
}

function mainIngredientKeys(dish: Dish): string[] {
  return dish.ingredients
    .filter((ingredient) => ingredient.role === "main")
    .map((ingredient) => normalize(ingredient.name))
    .filter(Boolean);
}

function hasMainIngredientConflict(dish: Dish, usedMainIngredients: Set<string>): boolean {
  return mainIngredientKeys(dish).some((ingredient) => usedMainIngredients.has(ingredient));
}

function addMainIngredients(dish: Dish, usedMainIngredients: Set<string>): void {
  for (const ingredient of mainIngredientKeys(dish)) {
    usedMainIngredients.add(ingredient);
  }
}

function createSeededRandom(seed = 0): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function scoreDish(dish: Dish, rules: AppRules, input: RecommendationInput): number {
  let score = 1;

  if (input.cuisine && dish.cuisines.includes(input.cuisine)) {
    score += rules.weights.cuisine;
  }

  if (input.province && dishMatchesProvince(dish, input.province)) {
    score += rules.weights.province;
  }

  if (dish.seasons.includes(input.month)) {
    score += rules.weights.season;
  }

  for (const taste of input.tastes) {
    if (dish.tastes.includes(taste)) {
      score += rules.weights.taste;
    }
  }

  for (const ingredient of input.includeIngredients) {
    if (ingredientMatches(dish, ingredient)) {
      score += rules.weights.ingredient;
    }
  }

  if (
    input.maxMinutes !== undefined &&
    dish.cooking.minutes !== undefined &&
    dish.cooking.minutes <= input.maxMinutes
  ) {
    score += rules.weights.time;
  }

  if (input.mealType === "dinner") {
    const lightnessWeight = rules.weights.dinnerLightness;
    score +=
      dish.recommendation.digestionBurden === "light"
        ? lightnessWeight
        : dish.recommendation.digestionBurden === "medium"
          ? lightnessWeight / 2
          : -lightnessWeight;
    score +=
      dish.recommendation.oilLevel === "low"
        ? lightnessWeight
        : dish.recommendation.oilLevel === "medium"
          ? lightnessWeight / 2
          : -lightnessWeight;
    score +=
      dish.recommendation.spiceLevel === "none" || dish.recommendation.spiceLevel === "mild"
        ? lightnessWeight
        : dish.recommendation.spiceLevel === "medium"
          ? lightnessWeight / 2
          : -lightnessWeight;
  }

  return score;
}

function selectDish(
  candidates: Dish[],
  rules: AppRules,
  input: RecommendationInput,
  usedDishIds: Set<string>,
  usedMainIngredients: Set<string>,
  random: () => number,
): Dish | undefined {
  const available = candidates.filter((dish) => !usedDishIds.has(dish.id));
  const withoutMainIngredientConflict = available.filter((dish) => !hasMainIngredientConflict(dish, usedMainIngredients));
  const selectable = withoutMainIngredientConflict.length > 0 ? withoutMainIngredientConflict : available;

  if (selectable.length === 0) {
    return undefined;
  }

  const weightedCandidates = selectable.map((dish) => ({
    dish,
    weight: Math.max(0.1, scoreDish(dish, rules, input)),
  }));
  const totalWeight = weightedCandidates.reduce((total, candidate) => total + candidate.weight, 0);
  let threshold = random() * totalWeight;

  for (const candidate of weightedCandidates) {
    threshold -= candidate.weight;
    if (threshold <= 0) {
      return candidate.dish;
    }
  }

  return weightedCandidates[weightedCandidates.length - 1]?.dish;
}

function uniqueLockedDishes(dishes: Dish[], input: RecommendationInput, relaxed: Set<RelaxedConstraint>): Dish[] {
  const lockedDishIds = input.lockedDishIds ?? [];
  const dishesById = new Map(dishes.map((dish) => [dish.id, dish]));
  const seen = new Set<string>();
  const locked: Dish[] = [];

  for (const dishId of lockedDishIds) {
    if (seen.has(dishId)) {
      continue;
    }
    seen.add(dishId);

    const lockedDish = dishesById.get(dishId);
    if (lockedDish && passesFilters(lockedDish, input, relaxed)) {
      locked.push(lockedDish);
    }
  }

  return locked;
}

function pendingRelaxableLockedSlots(
  dishes: Dish[],
  input: RecommendationInput,
  relaxed: Set<RelaxedConstraint>,
): string[] {
  const lockedDishIds = input.lockedDishIds ?? [];
  const dishesById = new Map(dishes.map((dish) => [dish.id, dish]));
  const seen = new Set<string>();
  const pendingSlots: string[] = [];

  for (const dishId of lockedDishIds) {
    if (seen.has(dishId)) {
      continue;
    }
    seen.add(dishId);

    const lockedDish = dishesById.get(dishId);
    if (
      lockedDish &&
      passesNonRelaxableFilters(lockedDish, input) &&
      !passesFilters(lockedDish, input, relaxed)
    ) {
      pendingSlots.push(`locked:${dishId}`);
    }
  }

  return pendingSlots;
}

function prepareLunchLockedDishes(lockedDishes: Dish[]): {
  selected: Dish[];
  remaining: Record<LunchSlot, number>;
  extraSlots: string[];
} {
  const selected: Dish[] = [];
  const remaining = { ...LUNCH_REQUIREMENTS };
  const extraSlots: string[] = [];

  for (const lockedDish of lockedDishes) {
    const slot = lunchSlotFor(lockedDish);
    if (!slot) {
      extraSlots.push(`extra:${lockedDish.category}`);
      continue;
    }

    if (remaining[slot] > 0) {
      selected.push(lockedDish);
      remaining[slot] -= 1;
    } else {
      extraSlots.push(`extra:${slot}`);
    }
  }

  return { selected, remaining, extraSlots };
}

function buildLunchRecommendation(
  candidates: Dish[],
  lockedDishes: Dish[],
  rules: AppRules,
  input: RecommendationInput,
): Omit<MealRecommendation, "relaxed"> {
  const random = createSeededRandom(input.seed);
  const lockedSelection = prepareLunchLockedDishes(lockedDishes);
  const selected = [...lockedSelection.selected];
  const usedDishIds = new Set(selected.map((dish) => dish.id));
  const usedMainIngredients = new Set<string>();
  const remaining = { ...lockedSelection.remaining };

  for (const lockedDish of selected) {
    addMainIngredients(lockedDish, usedMainIngredients);
  }

  for (const slot of ["meatOrAquatic", "vegetable", "soup"] as const) {
    while (remaining[slot] > 0) {
      const selectedDish = selectDish(
        candidates.filter((dish) => lunchSlotFor(dish) === slot),
        rules,
        input,
        usedDishIds,
        usedMainIngredients,
        random,
      );

      if (!selectedDish) {
        break;
      }

      selected.push(selectedDish);
      usedDishIds.add(selectedDish.id);
      addMainIngredients(selectedDish, usedMainIngredients);
      remaining[slot] -= 1;
    }
  }

  return withCalories({
    dishes: selected,
    missingSlots: [...missingLunchSlots(remaining), ...lockedSelection.extraSlots],
  }, input);
}

function buildFlexibleRecommendation(
  candidates: Dish[],
  lockedDishes: Dish[],
  rules: AppRules,
  input: RecommendationInput,
): Omit<MealRecommendation, "relaxed"> {
  const random = createSeededRandom(input.seed);
  const selected = [...lockedDishes];
  const usedDishIds = new Set(selected.map((dish) => dish.id));
  const usedMainIngredients = new Set<string>();

  for (const lockedDish of lockedDishes) {
    addMainIngredients(lockedDish, usedMainIngredients);
  }

  if (selected.length === 0) {
    const selectedDish = selectDish(candidates, rules, input, usedDishIds, usedMainIngredients, random);
    if (selectedDish) {
      selected.push(selectedDish);
    }
  }

  return withCalories({
    dishes: selected,
    missingSlots: selected.length > 0 ? [] : ["dish"],
  }, input);
}

function missingLunchSlots(remaining: Record<LunchSlot, number>): string[] {
  const missingSlots: string[] = [];
  for (let index = 0; index < remaining.meatOrAquatic; index += 1) {
    missingSlots.push("meatOrAquatic");
  }
  for (let index = 0; index < remaining.vegetable; index += 1) {
    missingSlots.push("vegetable");
  }
  for (let index = 0; index < remaining.soup; index += 1) {
    missingSlots.push("soup");
  }
  return missingSlots;
}

function withCalories(
  recommendation: Pick<MealRecommendation, "dishes" | "missingSlots">,
  input: RecommendationInput,
): Omit<MealRecommendation, "relaxed"> {
  const totalKcal = recommendation.dishes.reduce((total, dish) => total + (dish.estimatedCalories?.totalKcal ?? 0), 0);

  if (totalKcal <= 0) {
    return recommendation;
  }

  return {
    ...recommendation,
    totalKcal,
    kcalPerPerson: input.peopleCount > 0 ? Math.round(totalKcal / input.peopleCount) : undefined,
  };
}

function buildRecommendation(
  dishes: Dish[],
  rules: AppRules,
  input: RecommendationInput,
  relaxed: Set<RelaxedConstraint>,
): MealRecommendation {
  const lockedDishes = uniqueLockedDishes(dishes, input, relaxed);
  const pendingLockedSlots = pendingRelaxableLockedSlots(dishes, input, relaxed);
  const lockedDishIds = new Set(lockedDishes.map((dish) => dish.id));
  const candidates = dishes.filter((dish) => !lockedDishIds.has(dish.id) && passesFilters(dish, input, relaxed));
  const recommendation =
    input.mealType === "lunch"
      ? buildLunchRecommendation(candidates, lockedDishes, rules, input)
      : buildFlexibleRecommendation(candidates, lockedDishes, rules, input);

  return {
    ...recommendation,
    missingSlots: [...recommendation.missingSlots, ...pendingLockedSlots],
    relaxed: Array.from(relaxed),
  };
}

function isComplete(recommendation: MealRecommendation): boolean {
  return recommendation.missingSlots.length === 0;
}

function hasRelaxableMissingSlots(recommendation: MealRecommendation): boolean {
  return recommendation.missingSlots.some((slot) => !slot.startsWith("extra:"));
}

export function recommendMeal(dishes: Dish[], rules: AppRules, input: RecommendationInput): MealRecommendation {
  const relaxed = new Set<RelaxedConstraint>();
  let recommendation = buildRecommendation(dishes, rules, input, relaxed);

  if (isComplete(recommendation) || !hasRelaxableMissingSlots(recommendation)) {
    return recommendation;
  }

  for (const constraint of rules.fallbackOrder) {
    if (!isConstraintActive(input, constraint)) {
      continue;
    }

    relaxed.add(constraint);
    recommendation = buildRecommendation(dishes, rules, input, relaxed);

    if (isComplete(recommendation) || !hasRelaxableMissingSlots(recommendation)) {
      return recommendation;
    }
  }

  return recommendation;
}
