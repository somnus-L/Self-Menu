import generatedDishes from "../data/dishes.generated.json";
import curatedDishes from "../data/dishes.curated.json";
import customDishes from "../data/custom-dishes.json";
import nutritionItems from "../data/ingredients.nutrition.json";
import seasonalDictionary from "../data/ingredients.seasonal.json";
import regionalSeasonalDictionary from "../data/ingredients.seasonal.regions.json";
import cuisinesDictionary from "../data/cuisines.json";
import tastesDictionary from "../data/tastes.json";
import rulesDictionary from "../data/rules.json";
import type {
  AppRules,
  Cuisine,
  Dish,
  NutritionItem,
  RegionalSeasonalDictionary,
  SeasonalDictionary,
  TasteKeyword,
} from "./types";

export type AppData = {
  dishes: Dish[];
  nutrition: NutritionItem[];
  seasonal: SeasonalDictionary;
  regionalSeasonal: RegionalSeasonalDictionary;
  cuisines: Cuisine[];
  tastes: TasteKeyword[];
  rules: AppRules;
};

export function mergeDishSources(generated: Dish[], curated: Dish[], custom: Dish[]): Dish[] {
  const byId = new Map<string, Dish>();

  for (const dish of [...generated, ...curated, ...custom]) {
    byId.set(dish.id, dish);
  }

  return Array.from(byId.values());
}

export function buildAppData(): AppData {
  return {
    dishes: mergeDishSources(generatedDishes as Dish[], curatedDishes as Dish[], customDishes as Dish[]),
    nutrition: nutritionItems as NutritionItem[],
    seasonal: seasonalDictionary as SeasonalDictionary,
    regionalSeasonal: regionalSeasonalDictionary as RegionalSeasonalDictionary,
    cuisines: cuisinesDictionary as Cuisine[],
    tastes: tastesDictionary as TasteKeyword[],
    rules: rulesDictionary as AppRules,
  };
}
