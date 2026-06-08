import { describe, expect, it } from "vitest";
import { filterDishes } from "../../src/core/filters";
import type { Dish, DishCategory } from "../../src/core/types";

type FixtureDishInput = {
  id: string;
  name: string;
  category: DishCategory;
  cuisines: string[];
  provinces: string[];
  tastes: string[];
  seasons: number[];
  ingredients: string[];
  totalKcal?: number;
  minutes?: number;
};

function fixtureDish(input: FixtureDishInput): Dish {
  return {
    id: input.id,
    name: input.name,
    category: input.category,
    cuisines: input.cuisines,
    provinces: input.provinces,
    tastes: input.tastes,
    seasons: input.seasons,
    source: { type: "custom" },
    serving: { basePeople: 2, portionLabel: "2人份" },
    ingredients: input.ingredients.map((name) => ({ name, role: "main" })),
    estimatedCalories:
      input.totalKcal === undefined
        ? undefined
        : {
            totalKcal: input.totalKcal,
            source: "manual",
            confidence: "high",
          },
    cooking: {
      ...(input.minutes === undefined ? {} : { minutes: input.minutes }),
      methods: ["煮"],
    },
    recommendation: {
      mealTypes: ["lunch"],
      isCurated: true,
      digestionBurden: "medium",
      oilLevel: "medium",
      spiceLevel: "none",
    },
  };
}

function fixtureDishes(): Dish[] {
  return [
    fixtureDish({
      id: "xiaochao-huangniurou",
      name: "小炒黄牛肉",
      category: "meat",
      cuisines: ["湘菜"],
      provinces: ["湖南"],
      tastes: ["香辣"],
      seasons: [6],
      ingredients: ["牛肉"],
      totalKcal: 620,
      minutes: 30,
    }),
    fixtureDish({
      id: "baizhuo-caixin",
      name: "白灼菜心",
      category: "vegetable",
      cuisines: ["粤菜"],
      provinces: ["广东"],
      tastes: ["清淡"],
      seasons: [5],
      ingredients: ["菜心"],
      totalKcal: 160,
      minutes: 20,
    }),
    fixtureDish({
      id: "niunai-yanmai",
      name: "牛奶燕麦",
      category: "breakfast",
      cuisines: ["家常菜"],
      provinces: ["全国"],
      tastes: ["清淡", "甜口"],
      seasons: [5, 6],
      ingredients: ["牛奶", "燕麦"],
    }),
  ];
}

function dishIds(dishes: Dish[]) {
  return dishes.map((dish) => dish.id);
}

describe("filterDishes", () => {
  it("matches keyword against dish names and ingredient names", () => {
    const dishes = fixtureDishes();

    expect(dishIds(filterDishes(dishes, { keyword: "黄牛" }))).toEqual(["xiaochao-huangniurou"]);
    expect(dishIds(filterDishes(dishes, { keyword: "菜心" }))).toEqual(["baizhuo-caixin"]);
  });

  it("matches keyword against cuisines, provinces, and tastes", () => {
    const dishes = fixtureDishes();

    expect(dishIds(filterDishes(dishes, { keyword: "湘菜" }))).toEqual(["xiaochao-huangniurou"]);
    expect(dishIds(filterDishes(dishes, { keyword: "广东" }))).toEqual(["baizhuo-caixin"]);
    expect(dishIds(filterDishes(dishes, { keyword: "甜口" }))).toEqual(["niunai-yanmai"]);
  });

  it("trims keyword whitespace and treats empty keyword as no filter", () => {
    const dishes = fixtureDishes();

    expect(dishIds(filterDishes(dishes, { keyword: "  牛奶  " }))).toEqual(["niunai-yanmai"]);
    expect(dishIds(filterDishes(dishes, { keyword: "   " }))).toEqual(dishIds(dishes));
  });

  it("matches Latin keyword and ingredient filters case-insensitively after trimming", () => {
    const dishes = [
      fixtureDish({
        id: "citrus-salad",
        name: "Citrus Salad",
        category: "vegetable",
        cuisines: ["Fusion"],
        provinces: ["California"],
        tastes: ["Fresh"],
        seasons: [5],
        ingredients: ["Baby Spinach", "Orange"],
        totalKcal: 220,
        minutes: 15,
      }),
    ];

    expect(dishIds(filterDishes(dishes, { keyword: "  fUsIoN  " }))).toEqual(["citrus-salad"]);
    expect(dishIds(filterDishes(dishes, { ingredient: "  sPiNaCh  " }))).toEqual(["citrus-salad"]);
  });

  it("filters by cuisine and includes national dishes for province fallback", () => {
    const dishes = fixtureDishes();

    expect(dishIds(filterDishes(dishes, { cuisine: "粤菜", province: "广东" }))).toEqual(["baizhuo-caixin"]);
    expect(dishIds(filterDishes(dishes, { province: "广东" }))).toEqual(["baizhuo-caixin", "niunai-yanmai"]);
  });

  it("filters by taste", () => {
    const dishes = fixtureDishes();

    expect(dishIds(filterDishes(dishes, { taste: "清淡" }))).toEqual(["baizhuo-caixin", "niunai-yanmai"]);
  });

  it("combines ingredient, month, category, max minutes, and calorie range filters", () => {
    const dishes = fixtureDishes();

    expect(
      dishIds(
        filterDishes(dishes, {
          ingredient: " 牛 ",
          month: 6,
          category: "meat",
          maxMinutes: 30,
          calorieRange: [600, 650],
        }),
      ),
    ).toEqual(["xiaochao-huangniurou"]);
  });

  it("excludes dishes without estimated calories when calorie range is active", () => {
    const dishes = fixtureDishes();

    expect(dishIds(filterDishes(dishes, { calorieRange: [0, 1000] }))).toEqual([
      "xiaochao-huangniurou",
      "baizhuo-caixin",
    ]);
  });

  it("keeps dishes with missing cooking minutes when filtering by max minutes", () => {
    const dishes = fixtureDishes();

    expect(dishIds(filterDishes(dishes, { maxMinutes: 10 }))).toEqual(["niunai-yanmai"]);
  });
});
