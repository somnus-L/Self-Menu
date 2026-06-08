import { describe, expect, it } from "vitest";
import { estimateDishCalories } from "../../src/core/nutrition";
import type { Dish, NutritionItem } from "../../src/core/types";

const nutrition: NutritionItem[] = [
  { name: "牛肉", kcalPer100g: 125, aliases: ["黄牛肉"] },
  { name: "青椒", kcalPerUnit: 15, unit: "个" },
  { name: "牛奶", kcalPer100ml: 54 },
  { name: "酱油", kcalPer100g: 65 },
  { name: "水", kcalPer100ml: 0 },
];

const baseDish: Dish = {
  id: "qingjiao-niurou",
  name: "青椒牛肉",
  category: "meat",
  cuisines: ["湘菜"],
  provinces: ["湖南"],
  tastes: ["家常"],
  seasons: [6],
  source: { type: "custom" },
  serving: { basePeople: 2, portionLabel: "2人份" },
  ingredients: [],
  cooking: { minutes: 20, methods: ["炒"] },
  recommendation: {
    mealTypes: ["lunch"],
    isCurated: true,
    digestionBurden: "medium",
    oilLevel: "medium",
    spiceLevel: "mild",
  },
};

describe("estimateDishCalories", () => {
  it("uses recipe-level calories when present", () => {
    const dish: Dish = {
      ...baseDish,
      estimatedCalories: {
        totalKcal: 520,
        source: "manual",
        confidence: "high",
      },
      ingredients: [{ name: "黄牛肉", amount: 300, unit: "g", role: "main" }],
    };

    expect(estimateDishCalories(dish, nutrition)).toEqual({
      totalKcal: 520,
      source: "recipe",
      confidence: "high",
      missingIngredients: [],
    });
  });

  it("estimates grams and unit ingredients with alias lookup", () => {
    const dish: Dish = {
      ...baseDish,
      ingredients: [
        { name: "黄牛肉", amount: 300, unit: "g", role: "main" },
        { name: "青椒", amount: 4, unit: "个", role: "side" },
      ],
    };

    expect(estimateDishCalories(dish, nutrition)).toEqual({
      totalKcal: 435,
      source: "ingredient-estimate",
      confidence: "medium",
      missingIngredients: [],
    });
  });

  it("estimates milliliters from kcalPer100ml", () => {
    const dish: Dish = {
      ...baseDish,
      id: "milk",
      name: "牛奶",
      category: "drink",
      ingredients: [{ name: "牛奶", amount: 250, unit: "ml", role: "main" }],
    };

    expect(estimateDishCalories(dish, nutrition)).toEqual({
      totalKcal: 135,
      source: "ingredient-estimate",
      confidence: "medium",
      missingIngredients: [],
    });
  });

  it("does not use kcalPer100g for milliliter ingredients", () => {
    const dish: Dish = {
      ...baseDish,
      id: "soy-sauce",
      name: "酱油",
      ingredients: [{ name: "酱油", amount: 10, unit: "ml", role: "seasoning" }],
    };

    expect(estimateDishCalories(dish, nutrition)).toEqual({
      source: "missing",
      confidence: "low",
      missingIngredients: ["酱油"],
    });
  });

  it("reports missing nutrition entries with low confidence", () => {
    const dish: Dish = {
      ...baseDish,
      ingredients: [{ name: "未知食材", amount: 100, unit: "g", role: "main" }],
    };

    expect(estimateDishCalories(dish, nutrition)).toEqual({
      source: "missing",
      confidence: "low",
      missingIngredients: ["未知食材"],
    });
  });

  it("reports known nutrition items with missing amount or unit once", () => {
    const dish: Dish = {
      ...baseDish,
      ingredients: [
        { name: "牛奶", unit: "ml", role: "main" },
        { name: "牛奶", amount: 250, role: "main" },
      ],
    };

    expect(estimateDishCalories(dish, nutrition)).toEqual({
      source: "missing",
      confidence: "low",
      missingIngredients: ["牛奶"],
    });
  });

  it("returns partial estimates with low confidence and missing ingredients", () => {
    const dish: Dish = {
      ...baseDish,
      ingredients: [
        { name: "黄牛肉", amount: 300, unit: "g", role: "main" },
        { name: "未知食材", amount: 100, unit: "g", role: "side" },
      ],
    };

    expect(estimateDishCalories(dish, nutrition)).toEqual({
      totalKcal: 375,
      source: "ingredient-estimate",
      confidence: "low",
      missingIngredients: ["未知食材"],
    });
  });

  it("returns partial estimates with low confidence for incomplete ingredients", () => {
    const dish: Dish = {
      ...baseDish,
      ingredients: [
        { name: "黄牛肉", amount: 300, unit: "g", role: "main" },
        { name: "牛奶", unit: "ml", role: "side" },
      ],
    };

    expect(estimateDishCalories(dish, nutrition)).toEqual({
      totalKcal: 375,
      source: "ingredient-estimate",
      confidence: "low",
      missingIngredients: ["牛奶"],
    });
  });

  it("returns ingredient estimates for known zero-kcal ingredients", () => {
    const dish: Dish = {
      ...baseDish,
      id: "water",
      name: "水",
      category: "drink",
      ingredients: [{ name: "水", amount: 200, unit: "ml", role: "main" }],
    };

    expect(estimateDishCalories(dish, nutrition)).toEqual({
      totalKcal: 0,
      source: "ingredient-estimate",
      confidence: "medium",
      missingIngredients: [],
    });
  });
});
