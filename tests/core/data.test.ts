import { readdir } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { buildAppData, mergeDishSources } from "../../src/core/data";
import type { Dish, NutritionItem, RegionalSeasonalDictionary, SeasonalDictionary } from "../../src/core/types";

const generated: Dish[] = [
  {
    id: "a",
    name: "生成菜",
    category: "meat",
    cuisines: ["湘菜"],
    provinces: ["湖南"],
    tastes: ["香辣"],
    seasons: [6],
    source: { type: "howtocook" },
    serving: { basePeople: 2.5, portionLabel: "2-3人份" },
    ingredients: [{ name: "牛肉", amount: 300, unit: "g", role: "main" }],
    cooking: { minutes: 30, methods: ["炒"] },
    recommendation: {
      mealTypes: ["lunch"],
      isCurated: false,
      digestionBurden: "medium",
      oilLevel: "medium",
      spiceLevel: "hot",
    },
  },
];

function nutritionNames(items: NutritionItem[]) {
  return new Set(items.flatMap((item) => [item.name, ...(item.aliases ?? [])]));
}

function expectSeasonalKeysToBeMonths(seasonal: SeasonalDictionary) {
  for (const key of Object.keys(seasonal)) {
    const month = Number(key);
    expect(Number.isInteger(month), `seasonal key ${key} should be an integer month`).toBe(true);
    expect(month, `seasonal key ${key} should be >= 1`).toBeGreaterThanOrEqual(1);
    expect(month, `seasonal key ${key} should be <= 12`).toBeLessThanOrEqual(12);
  }
}

function expectRegionalSeasonalKeysToBeMonths(regional: RegionalSeasonalDictionary) {
  for (const seasonal of Object.values(regional)) {
    expectSeasonalKeysToBeMonths(seasonal);
  }
}

describe("mergeDishSources", () => {
  it("uses curated dish to override generated dish with the same id", () => {
    const curated: Dish[] = [
      {
        ...generated[0],
        name: "精选菜",
        recommendation: { ...generated[0].recommendation, isCurated: true },
      },
    ];

    const dishes = mergeDishSources(generated, curated, []);

    expect(dishes).toHaveLength(1);
    expect(dishes[0]).toMatchObject({ id: "a", name: "精选菜" });
    expect(dishes[0].recommendation.isCurated).toBe(true);
  });

  it("appends custom dishes after generated and curated dishes", () => {
    const curated: Dish[] = [{ ...generated[0], id: "b", name: "精选菜" }];
    const custom: Dish[] = [{ ...generated[0], id: "c", name: "自定义菜", source: { type: "custom" } }];

    const dishes = mergeDishSources(generated, curated, custom);

    expect(dishes.map((dish) => dish.id)).toEqual(["a", "b", "c"]);
  });
});

describe("buildAppData", () => {
  it("loads seeded dictionaries", () => {
    const data = buildAppData();

    expect(data.dishes.length).toBeGreaterThanOrEqual(300);
    expect(data.dishes.filter((dish) => dish.source.type === "howtocook").length).toBeGreaterThanOrEqual(300);
    expect(data.rules.defaultCuisine).toBe("湘菜");
    expect(data.tastes.some((taste) => taste.tag === "清淡")).toBe(true);
  });

  it("covers all dish taste tags and cuisine default tastes with taste tags", () => {
    const data = buildAppData();
    const tasteTags = new Set(data.tastes.map((taste) => taste.tag));
    const dishTastes = data.dishes.flatMap((dish) => dish.tastes);
    const defaultTastes = data.cuisines.flatMap((cuisine) => cuisine.defaultTastes);

    for (const taste of [...dishTastes, ...defaultTastes]) {
      expect(tasteTags.has(taste), `taste ${taste} should exist in tastes.json`).toBe(true);
    }
  });

  it("uses valid months for all dish seasons and seasonal dictionary keys", () => {
    const data = buildAppData();

    for (const dish of data.dishes) {
      for (const month of dish.seasons) {
        expect(Number.isInteger(month), `${dish.id} season ${month} should be an integer month`).toBe(true);
        expect(month, `${dish.id} season ${month} should be >= 1`).toBeGreaterThanOrEqual(1);
        expect(month, `${dish.id} season ${month} should be <= 12`).toBeLessThanOrEqual(12);
      }
    }
    expectSeasonalKeysToBeMonths(data.seasonal);
    expectRegionalSeasonalKeysToBeMonths(data.regionalSeasonal);
  });

  it("resolves custom seed dish ingredients to a nutrition item by name or alias", () => {
    const data = buildAppData();
    const knownIngredients = nutritionNames(data.nutrition);
    const customDishes = data.dishes.filter((dish) => dish.source.type === "custom");
    const ingredientNames = new Set(
      customDishes.flatMap((dish) => dish.ingredients.map((ingredient) => ingredient.name)),
    );

    for (const name of ingredientNames) {
      expect(knownIngredients.has(name), `ingredient ${name} should exist in nutrition by name or alias`).toBe(true);
    }
  });

  it("only keeps generated dish image references and files", async () => {
    const data = buildAppData();
    const referencedImages = data.dishes
      .map((dish) => dish.image)
      .filter((image): image is string => Boolean(image?.startsWith("/dish-images/")));
    const imageFiles = await readdir("public/dish-images").catch(() => []);

    for (const image of referencedImages) {
      expect(image, `${image} should point to a generated image`).toContain(".image2.");
    }

    for (const imageFile of imageFiles) {
      expect(imageFile, `${imageFile} should be a generated image artifact`).toContain(".image2.");
    }
  });
});
