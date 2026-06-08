import type { Dish, DishCategory } from "./types";

export type DishFilters = {
  keyword?: string;
  category?: DishCategory;
  cuisine?: string;
  province?: string;
  taste?: string;
  ingredient?: string;
  month?: number;
  maxMinutes?: number;
  calorieRange?: [number, number];
};

function normalizeSearchTerm(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed.toLocaleLowerCase() : undefined;
}

function includesSearchTerm(value: string, term: string): boolean {
  return value.toLocaleLowerCase().includes(term);
}

function ingredientMatches(dish: Dish, term: string): boolean {
  return dish.ingredients.some((ingredient) => includesSearchTerm(ingredient.name, term));
}

function keywordMatches(dish: Dish, term: string): boolean {
  return (
    includesSearchTerm(dish.name, term) ||
    dish.cuisines.some((cuisine) => includesSearchTerm(cuisine, term)) ||
    dish.provinces.some((province) => includesSearchTerm(province, term)) ||
    dish.tastes.some((taste) => includesSearchTerm(taste, term)) ||
    ingredientMatches(dish, term)
  );
}

export function filterDishes(dishes: Dish[], filters: DishFilters): Dish[] {
  const keyword = normalizeSearchTerm(filters.keyword);
  const ingredient = normalizeSearchTerm(filters.ingredient);

  return dishes.filter((dish) => {
    if (keyword && !keywordMatches(dish, keyword)) {
      return false;
    }

    if (filters.category && dish.category !== filters.category) {
      return false;
    }

    if (filters.cuisine && !dish.cuisines.includes(filters.cuisine)) {
      return false;
    }

    if (filters.province && !dish.provinces.includes(filters.province) && !dish.provinces.includes("全国")) {
      return false;
    }

    if (filters.taste && !dish.tastes.includes(filters.taste)) {
      return false;
    }

    if (ingredient && !ingredientMatches(dish, ingredient)) {
      return false;
    }

    if (filters.month !== undefined && !dish.seasons.includes(filters.month)) {
      return false;
    }

    if (filters.maxMinutes !== undefined && dish.cooking.minutes !== undefined && dish.cooking.minutes > filters.maxMinutes) {
      return false;
    }

    if (filters.calorieRange) {
      const [minKcal, maxKcal] = filters.calorieRange;
      const totalKcal = dish.estimatedCalories?.totalKcal;
      if (totalKcal === undefined || totalKcal < minKcal || totalKcal > maxKcal) {
        return false;
      }
    }

    return true;
  });
}
