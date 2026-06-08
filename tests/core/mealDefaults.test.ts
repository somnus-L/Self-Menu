import { describe, expect, it } from "vitest";
import { buildAppData } from "../../src/core/data";
import {
  allocateDailyCalories,
  getMealDefaults,
  getMealTypeByHour,
} from "../../src/core/mealDefaults";
import type { AppRules, MealType } from "../../src/core/types";

const rules: AppRules = {
  defaultCuisine: "湘菜",
  defaultProvince: "湖南",
  defaultPeopleCount: 2,
  calorieRatios: { breakfast: 0.25, lunch: 0.45, dinner: 0.3 },
  timeDefaults: {
    breakfast: { min: 10, max: 20 },
    lunch: { min: 45, max: 75 },
    dinner: { min: 20, max: 40 },
  },
  fallbackOrder: ["cuisine", "province", "season", "time", "taste"],
  seasoningScaleExponent: 0.7,
  weights: {
    taste: 9,
    cuisine: 7,
    province: 4,
    season: 5,
    ingredient: 6,
    time: 3,
    dinnerLightness: 8,
  },
};

function dateAt(hour: number, minute = 0) {
  return new Date(2026, 5, 8, hour, minute);
}

describe("getMealTypeByHour", () => {
  it.each([
    [5, "breakfast"],
    [9, "breakfast"],
    [10, "lunch"],
    [15, "lunch"],
    [16, "dinner"],
    [4, "dinner"],
  ] as const)("returns %s as %s", (hour, mealType) => {
    expect(getMealTypeByHour(hour)).toBe(mealType);
  });
});

describe("getMealDefaults", () => {
  it("derives midday lunch defaults from app rules and current month", () => {
    const defaults = getMealDefaults(new Date(2026, 5, 8, 12, 30), rules);

    expect(defaults).toEqual({
      mealType: "lunch",
      peopleCount: 2,
      cuisine: "湘菜",
      province: "湖南",
      tastes: ["香辣", "家常", "酸辣"],
      includeIngredients: [],
      excludeIngredients: [],
      maxMinutes: 75,
      month: 6,
    });
  });

  it("uses light breakfast defaults in the morning", () => {
    const defaults = getMealDefaults(new Date(2026, 5, 8, 7, 30), rules);

    expect(defaults.mealType).toBe("breakfast");
    expect(defaults.tastes).toContain("清淡");
    expect(defaults.maxMinutes).toBe(20);
  });

  it("uses light dinner defaults in the evening", () => {
    const defaults = getMealDefaults(new Date(2026, 5, 8, 19), rules);

    expect(defaults.mealType).toBe("dinner");
    expect(defaults.tastes).toContain("清淡");
    expect(defaults.maxMinutes).toBe(40);
  });

  it("returns only canonical taste tags for meal defaults", () => {
    const tasteTags = new Set(buildAppData().tastes.map((taste) => taste.tag));
    const mealDates: Record<MealType, Date> = {
      breakfast: dateAt(7, 30),
      lunch: dateAt(12, 30),
      dinner: dateAt(19),
    };

    for (const [mealType, now] of Object.entries(mealDates) as Array<[MealType, Date]>) {
      const defaults = getMealDefaults(now, rules);

      for (const taste of defaults.tastes) {
        expect(tasteTags.has(taste), `${mealType} default taste ${taste} should exist in tastes.json`).toBe(true);
      }
    }
  });
});

describe("allocateDailyCalories", () => {
  it("allocates total kcal by configured meal ratios", () => {
    expect(allocateDailyCalories(2000, rules)).toEqual({
      breakfast: 500,
      lunch: 900,
      dinner: 600,
    });
  });
});
