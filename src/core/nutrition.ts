import type { Confidence, Dish, DishIngredient, NutritionItem } from "./types";

export type CalorieEstimate = {
  totalKcal?: number;
  source: "recipe" | "ingredient-estimate" | "missing";
  confidence: Confidence;
  missingIngredients: string[];
};

function buildNutritionLookup(nutrition: NutritionItem[]) {
  const lookup = new Map<string, NutritionItem>();

  for (const item of nutrition) {
    const name = item.name.trim();
    if (!lookup.has(name)) {
      lookup.set(name, item);
    }

    for (const alias of item.aliases ?? []) {
      const key = alias.trim();
      if (!lookup.has(key)) {
        lookup.set(key, item);
      }
    }
  }

  return lookup;
}

function estimateIngredientCalories(ingredient: DishIngredient, item: NutritionItem) {
  if (ingredient.amount === undefined || ingredient.unit === undefined) {
    return undefined;
  }

  if (ingredient.unit === "g") {
    return item.kcalPer100g === undefined ? undefined : (ingredient.amount * item.kcalPer100g) / 100;
  }

  if (ingredient.unit === "ml") {
    return item.kcalPer100ml === undefined ? undefined : (ingredient.amount * item.kcalPer100ml) / 100;
  }

  if (item.kcalPerUnit === undefined || item.unit !== ingredient.unit) {
    return undefined;
  }

  return ingredient.amount * item.kcalPerUnit;
}

export function estimateDishCalories(dish: Dish, nutrition: NutritionItem[]): CalorieEstimate {
  if (dish.estimatedCalories !== undefined) {
    return {
      totalKcal: dish.estimatedCalories.totalKcal,
      source: "recipe",
      confidence: dish.estimatedCalories.confidence,
      missingIngredients: [],
    };
  }

  const lookup = buildNutritionLookup(nutrition);
  const missingIngredients = new Set<string>();
  let total = 0;
  let estimatedIngredientCount = 0;

  for (const ingredient of dish.ingredients) {
    const item = lookup.get(ingredient.name.trim());
    const kcal = item === undefined ? undefined : estimateIngredientCalories(ingredient, item);

    if (kcal === undefined) {
      missingIngredients.add(ingredient.name);
      continue;
    }

    total += kcal;
    estimatedIngredientCount += 1;
  }

  if (estimatedIngredientCount === 0) {
    return {
      source: "missing",
      confidence: "low",
      missingIngredients: [...missingIngredients],
    };
  }

  return {
    totalKcal: Math.round(total),
    source: "ingredient-estimate",
    confidence: missingIngredients.size === 0 ? "medium" : "low",
    missingIngredients: [...missingIngredients],
  };
}
