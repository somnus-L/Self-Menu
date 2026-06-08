import { describe, expect, it } from "vitest";
import { mergeShoppingList, scaleDishIngredients } from "../../src/core/scaling";
import type { ShoppingListItem } from "../../src/core/scaling";
import type { Dish } from "../../src/core/types";

const dish: Dish = {
  id: "shousi-baocai",
  name: "手撕包菜",
  category: "vegetable",
  cuisines: ["湘菜"],
  provinces: ["湖南"],
  tastes: ["家常"],
  seasons: [6],
  source: { type: "custom" },
  serving: { basePeople: 2.5, portionLabel: "2-3人份" },
  ingredients: [
    { name: "包菜", amount: 1, unit: "颗", role: "main" },
    { name: "土豆", amount: 250, unit: "g", role: "main" },
    { name: "清水", amount: 100, unit: "ml", role: "side" },
    { name: "油", amount: 20, unit: "ml", role: "seasoning" },
    { name: "盐", amount: 1, unit: "勺", role: "seasoning" },
    { name: "葱花", unit: "适量", role: "seasoning" },
    { name: "八角", amount: 2, unit: "颗", role: "seasoning", scalable: false },
  ],
  cooking: { minutes: 12, methods: ["炒"] },
  recommendation: {
    mealTypes: ["lunch"],
    isCurated: true,
    digestionBurden: "light",
    oilLevel: "low",
    spiceLevel: "mild",
  },
};

function ingredient(name: string, targetPeople: number, seasoningScaleExponent = 0.7) {
  const scaled = scaleDishIngredients(dish, targetPeople, seasoningScaleExponent);
  const found = scaled.ingredients.find((item) => item.name === name);

  expect(found, `scaled ingredient ${name} should exist`).toBeDefined();
  return found!;
}

describe("scaleDishIngredients", () => {
  it("scales primary g and ml values linearly", () => {
    const scaled = scaleDishIngredients(dish, 5, 0.7);

    expect(scaled).toMatchObject({
      dishId: "shousi-baocai",
      dishName: "手撕包菜",
      basePeople: 2.5,
      targetPeople: 5,
      scale: 2,
    });
    expect(scaled.ingredients.find((item) => item.name === "土豆")).toMatchObject({
      amount: 500,
      unit: "g",
      displayAmount: "500 g",
    });
    expect(scaled.ingredients.find((item) => item.name === "清水")).toMatchObject({
      amount: 200,
      unit: "ml",
      displayAmount: "200 ml",
    });
  });

  it("scales seasoning ml values by the configured exponent", () => {
    expect(ingredient("油", 5, 0.7)).toMatchObject({
      amount: 32,
      unit: "ml",
      displayAmount: "32 ml",
    });
  });

  it("renders count units as readable integer values", () => {
    expect(ingredient("包菜", 4)).toMatchObject({
      amount: 2,
      unit: "颗",
      displayAmount: "2 颗",
    });
  });

  it("renders amount-less or suitable-amount ingredients as suitable amount", () => {
    expect(ingredient("葱花", 5)).toMatchObject({
      amount: undefined,
      unit: "适量",
      displayAmount: "适量",
    });
  });

  it("keeps original amount when an ingredient is not scalable", () => {
    expect(ingredient("八角", 5)).toMatchObject({
      amount: 2,
      unit: "颗",
      displayAmount: "2 颗",
    });
  });
});

describe("mergeShoppingList", () => {
  it("merges amounts for the same ingredient name and unit", () => {
    const list: ShoppingListItem[] = mergeShoppingList([
      { dishId: "a", name: "土豆", amount: 300, unit: "g", displayAmount: "300 g", role: "main" },
      { dishId: "b", name: "土豆", amount: 200, unit: "g", displayAmount: "200 g", role: "main" },
    ]);

    expect(list).toEqual([{ name: "土豆", amount: 500, unit: "g", displayAmount: "500 g" }]);
  });

  it("rounds merged large gram amounts to readable values", () => {
    expect(
      mergeShoppingList([
        { dishId: "a", name: "土豆", amount: 96, unit: "g", displayAmount: "96 g", role: "main" },
        { dishId: "b", name: "土豆", amount: 96, unit: "g", displayAmount: "96 g", role: "main" },
      ]),
    ).toEqual([{ name: "土豆", amount: 190, unit: "g", displayAmount: "190 g" }]);
  });

  it("rounds merged amounts after summing all matching entries", () => {
    expect(
      mergeShoppingList([
        { dishId: "a", name: "土豆", amount: 94, unit: "g", displayAmount: "94 g", role: "main" },
        { dishId: "b", name: "土豆", amount: 94, unit: "g", displayAmount: "94 g", role: "main" },
        { dishId: "c", name: "土豆", amount: 6, unit: "g", displayAmount: "6 g", role: "main" },
      ]),
    ).toEqual([{ name: "土豆", amount: 190, unit: "g", displayAmount: "190 g" }]);
  });

  it("avoids floating-point artifacts in merged small gram amounts", () => {
    expect(
      mergeShoppingList([
        { dishId: "a", name: "盐", amount: 0.1, unit: "g", displayAmount: "0.1 g", role: "seasoning" },
        { dishId: "b", name: "盐", amount: 0.2, unit: "g", displayAmount: "0.2 g", role: "seasoning" },
      ]),
    ).toEqual([{ name: "盐", amount: 0.3, unit: "g", displayAmount: "0.3 g" }]);
  });

  it("rounds merged count units to an integer with minimum one", () => {
    expect(
      mergeShoppingList([
        { dishId: "a", name: "鸡蛋", amount: 0.4, unit: "个", displayAmount: "0.4 个", role: "main" },
        { dishId: "b", name: "鸡蛋", amount: 0.4, unit: "个", displayAmount: "0.4 个", role: "main" },
      ]),
    ).toEqual([{ name: "鸡蛋", amount: 1, unit: "个", displayAmount: "1 个" }]);
  });

  it("does not merge the same ingredient name with different units", () => {
    expect(
      mergeShoppingList([
        { dishId: "a", name: "盐", amount: 1, unit: "勺", displayAmount: "1 勺", role: "seasoning" },
        { dishId: "b", name: "盐", amount: 100, unit: "g", displayAmount: "100 g", role: "seasoning" },
      ]),
    ).toEqual([
      { name: "盐", amount: 1, unit: "勺", displayAmount: "1 勺" },
      { name: "盐", amount: 100, unit: "g", displayAmount: "100 g" },
    ]);
  });
});
