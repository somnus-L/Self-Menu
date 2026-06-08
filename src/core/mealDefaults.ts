import type { AppRules, MealType, RecommendationInput } from "./types";

export type MealDefaults = Pick<
  RecommendationInput,
  | "mealType"
  | "peopleCount"
  | "cuisine"
  | "province"
  | "tastes"
  | "includeIngredients"
  | "excludeIngredients"
  | "maxMinutes"
  | "month"
>;

const DEFAULT_TASTES_BY_MEAL: Record<MealType, string[]> = {
  breakfast: ["清淡", "家常"],
  lunch: ["香辣", "家常", "酸辣"],
  dinner: ["清淡", "鲜香", "家常"],
};

export function getMealTypeByHour(hour: number): MealType {
  if (hour >= 5 && hour < 10) {
    return "breakfast";
  }

  if (hour >= 10 && hour < 16) {
    return "lunch";
  }

  return "dinner";
}

export function getMealDefaults(now: Date, rules: AppRules): MealDefaults {
  const mealType = getMealTypeByHour(now.getHours());

  return {
    mealType,
    peopleCount: rules.defaultPeopleCount,
    cuisine: rules.defaultCuisine,
    province: rules.defaultProvince,
    tastes: [...DEFAULT_TASTES_BY_MEAL[mealType]],
    includeIngredients: [],
    excludeIngredients: [],
    maxMinutes: rules.timeDefaults[mealType].max,
    month: now.getMonth() + 1,
  };
}

export function allocateDailyCalories(totalKcal: number, rules: AppRules): Record<MealType, number> {
  return {
    breakfast: Math.round(totalKcal * rules.calorieRatios.breakfast),
    lunch: Math.round(totalKcal * rules.calorieRatios.lunch),
    dinner: Math.round(totalKcal * rules.calorieRatios.dinner),
  };
}
