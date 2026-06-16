import { describe, expect, it } from "vitest";
import { recommendMeal } from "../../src/core/recommendation";
import type { AppRules, Burden, Dish, DishCategory, Level, SpiceLevel } from "../../src/core/types";

type DishInput = {
  id: string;
  name?: string;
  category: DishCategory;
  cuisines?: string[];
  provinces?: string[];
  tastes?: string[];
  seasons?: number[];
  ingredients?: Array<string | { name: string; role?: "main" | "side" | "seasoning" }>;
  mealTypes?: Array<"breakfast" | "lunch" | "dinner">;
  minutes?: number;
  totalKcal?: number;
  digestionBurden?: Burden;
  oilLevel?: Level;
  spiceLevel?: SpiceLevel;
};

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

function dish(input: DishInput): Dish {
  return {
    id: input.id,
    name: input.name ?? input.id,
    category: input.category,
    cuisines: input.cuisines ?? ["湘菜"],
    provinces: input.provinces ?? ["湖南"],
    tastes: input.tastes ?? ["香辣"],
    seasons: input.seasons ?? [6],
    source: { type: "custom" },
    serving: { basePeople: 2, portionLabel: "2人份" },
    ingredients: (input.ingredients ?? [input.name ?? input.id]).map((ingredient) =>
      typeof ingredient === "string"
        ? { name: ingredient, role: "main" }
        : { name: ingredient.name, role: ingredient.role ?? "main" },
    ),
    estimatedCalories:
      input.totalKcal === undefined
        ? undefined
        : {
            totalKcal: input.totalKcal,
            source: "recipe",
            confidence: "high",
          },
    cooking: {
      ...(input.minutes === undefined ? {} : { minutes: input.minutes }),
      methods: ["炒"],
    },
    recommendation: {
      mealTypes: input.mealTypes ?? ["lunch"],
      isCurated: true,
      digestionBurden: input.digestionBurden ?? "medium",
      oilLevel: input.oilLevel ?? "medium",
      spiceLevel: input.spiceLevel ?? "none",
    },
  };
}

function input(overrides: Partial<Parameters<typeof recommendMeal>[2]> = {}): Parameters<typeof recommendMeal>[2] {
  return {
    mealType: "lunch",
    peopleCount: 2,
    cuisine: "湘菜",
    province: "湖南",
    tastes: ["香辣"],
    includeIngredients: [],
    excludeIngredients: [],
    maxMinutes: 60,
    month: 6,
    seed: 17,
    ...overrides,
  };
}

function dishIds(dishes: Dish[]) {
  return dishes.map((item) => item.id);
}

describe("recommendMeal", () => {
  it("builds lunch as one dish from each food category without duplicates", () => {
    const result = recommendMeal(
      [
        dish({ id: "beef", category: "meat", ingredients: ["牛肉"] }),
        dish({ id: "fish", category: "aquatic", ingredients: ["鱼"] }),
        dish({ id: "greens", category: "vegetable", ingredients: ["菜心"] }),
        dish({ id: "soup", category: "soup", ingredients: ["番茄"] }),
      ],
      rules,
      input(),
    );

    expect(result.missingSlots).toEqual([]);
    expect(result.dishes).toHaveLength(4);
    expect(new Set(dishIds(result.dishes)).size).toBe(4);
    expect(result.dishes.filter((item) => item.category === "meat")).toHaveLength(1);
    expect(result.dishes.filter((item) => item.category === "aquatic")).toHaveLength(1);
    expect(result.dishes.filter((item) => item.category === "vegetable")).toHaveLength(1);
    expect(result.dishes.filter((item) => item.category === "soup")).toHaveLength(1);
  });

  it("keeps a locked vegetable and fills only the remaining lunch slots", () => {
    const result = recommendMeal(
      [
        dish({ id: "beef", category: "meat", ingredients: ["牛肉"] }),
        dish({ id: "fish", category: "aquatic", ingredients: ["鱼"] }),
        dish({ id: "locked-greens", category: "vegetable", ingredients: ["菜心"] }),
        dish({ id: "other-greens", category: "vegetable", ingredients: ["生菜"] }),
        dish({ id: "soup", category: "soup", ingredients: ["冬瓜"] }),
      ],
      rules,
      input({ lockedDishIds: ["locked-greens"] }),
    );

    expect(dishIds(result.dishes)).toContain("locked-greens");
    expect(dishIds(result.dishes)).not.toContain("other-greens");
    expect(result.missingSlots).toEqual([]);
    expect(result.dishes.filter((item) => item.category === "meat")).toHaveLength(1);
    expect(result.dishes.filter((item) => item.category === "aquatic")).toHaveLength(1);
    expect(result.dishes.filter((item) => item.category === "vegetable")).toHaveLength(1);
    expect(result.dishes.filter((item) => item.category === "soup")).toHaveLength(1);
  });

  it("reports invalid locked lunch dishes that cannot satisfy the structure", () => {
    const result = recommendMeal(
      [
        dish({ id: "locked-breakfast", category: "breakfast", mealTypes: ["lunch"], ingredients: ["燕麦"] }),
        dish({ id: "beef", category: "meat", ingredients: ["牛肉"] }),
        dish({ id: "fish", category: "aquatic", ingredients: ["鱼"] }),
        dish({ id: "soup", category: "soup", ingredients: ["紫菜"] }),
      ],
      rules,
      input({ lockedDishIds: ["locked-breakfast"] }),
    );

    expect(dishIds(result.dishes)).not.toContain("locked-breakfast");
    expect(result.missingSlots).toEqual(expect.arrayContaining(["vegetable", "extra:breakfast"]));
  });

  it("relaxes cuisine in configured order when strict cuisine cannot fill lunch", () => {
    const result = recommendMeal(
      [
        dish({ id: "hunan-beef", category: "meat", cuisines: ["湘菜"], ingredients: ["牛肉"] }),
        dish({ id: "cantonese-fish", category: "aquatic", cuisines: ["粤菜"], ingredients: ["鱼"] }),
        dish({ id: "cantonese-greens", category: "vegetable", cuisines: ["粤菜"], ingredients: ["菜心"] }),
        dish({ id: "cantonese-soup", category: "soup", cuisines: ["粤菜"], ingredients: ["冬瓜"] }),
      ],
      rules,
      input({ cuisine: "湘菜", tastes: [] }),
    );

    expect(result.missingSlots).toEqual([]);
    expect(result.relaxed).toEqual(["cuisine"]);
    expect(dishIds(result.dishes)).toEqual(
      expect.arrayContaining(["hunan-beef", "cantonese-fish", "cantonese-greens", "cantonese-soup"]),
    );
  });

  it("relaxes soft constraints to retain locked dishes that pass hard filters", () => {
    const result = recommendMeal(
      [
        dish({ id: "locked-cantonese-fish", category: "aquatic", cuisines: ["粤菜"], ingredients: ["鱼"] }),
        dish({ id: "hunan-beef", category: "meat", cuisines: ["湘菜"], ingredients: ["牛肉"] }),
        dish({ id: "hunan-pork", category: "meat", cuisines: ["湘菜"], ingredients: ["猪肉"] }),
        dish({ id: "hunan-greens", category: "vegetable", cuisines: ["湘菜"], ingredients: ["菜心"] }),
        dish({ id: "hunan-soup", category: "soup", cuisines: ["湘菜"], ingredients: ["紫菜"] }),
      ],
      rules,
      input({ cuisine: "湘菜", lockedDishIds: ["locked-cantonese-fish"] }),
    );

    expect(dishIds(result.dishes)).toContain("locked-cantonese-fish");
    expect(result.dishes.filter((item) => item.category === "meat")).toHaveLength(1);
    expect(result.dishes.filter((item) => item.category === "aquatic")).toHaveLength(1);
    expect(result.relaxed).toEqual(["cuisine"]);
    expect(result.missingSlots).toEqual([]);
  });

  it("keeps national dishes while province filtering is strict", () => {
    const result = recommendMeal(
      [
        dish({ id: "hunan-beef", category: "meat", provinces: ["湖南"], ingredients: ["牛肉"] }),
        dish({ id: "national-fish", category: "aquatic", provinces: ["全国"], ingredients: ["鱼"] }),
        dish({ id: "hunan-greens", category: "vegetable", provinces: ["湖南"], ingredients: ["菜心"] }),
        dish({ id: "hunan-soup", category: "soup", provinces: ["湖南"], ingredients: ["紫菜"] }),
        dish({ id: "guangdong-pork", category: "meat", provinces: ["广东"], ingredients: ["猪肉"] }),
      ],
      rules,
      input({ province: "湖南" }),
    );

    expect(result.missingSlots).toEqual([]);
    expect(dishIds(result.dishes)).toContain("national-fish");
    expect(dishIds(result.dishes)).not.toContain("guangdong-pork");
    expect(result.relaxed).toEqual([]);
  });

  it("prioritizes light low-oil none-or-mild-spice dishes for dinner", () => {
    const result = recommendMeal(
      [
        dish({
          id: "heavy-hot-dinner",
          category: "meat",
          mealTypes: ["dinner"],
          ingredients: ["牛肉"],
          digestionBurden: "heavy",
          oilLevel: "high",
          spiceLevel: "hot",
        }),
        dish({
          id: "light-dinner",
          category: "vegetable",
          mealTypes: ["dinner"],
          ingredients: ["菠菜"],
          digestionBurden: "light",
          oilLevel: "low",
          spiceLevel: "mild",
        }),
      ],
      rules,
      input({ mealType: "dinner", tastes: [], seed: 3 }),
    );

    expect(result.dishes[0]?.id).toBe("light-dinner");
  });

  it("uses a deterministic seed for weighted random selection", () => {
    const dishes = [
      dish({ id: "beef", category: "meat", ingredients: ["牛肉"] }),
      dish({ id: "pork", category: "meat", ingredients: ["猪肉"] }),
      dish({ id: "fish", category: "aquatic", ingredients: ["鱼"] }),
      dish({ id: "greens", category: "vegetable", ingredients: ["菜心"] }),
      dish({ id: "cucumber", category: "vegetable", ingredients: ["黄瓜"] }),
      dish({ id: "soup", category: "soup", ingredients: ["番茄"] }),
      dish({ id: "kelp-soup", category: "soup", ingredients: ["海带"] }),
    ];

    const first = recommendMeal(dishes, rules, input({ seed: 20260608 }));
    const second = recommendMeal(dishes, rules, input({ seed: 20260608 }));

    expect(dishIds(first.dishes)).toEqual(dishIds(second.dishes));
  });

  it("uses weighted random selection so lower-scored candidates can be picked across seeds", () => {
    const dishes = [
      dish({
        id: "ingredient-match",
        category: "meat",
        mealTypes: ["dinner"],
        ingredients: ["牛肉"],
        digestionBurden: "light",
        oilLevel: "low",
        spiceLevel: "none",
      }),
      dish({
        id: "plain-dinner",
        category: "vegetable",
        mealTypes: ["dinner"],
        ingredients: ["菠菜"],
        digestionBurden: "light",
        oilLevel: "low",
        spiceLevel: "none",
      }),
    ];

    const sameSeedFirst = recommendMeal(
      dishes,
      rules,
      input({ mealType: "dinner", tastes: [], includeIngredients: ["牛肉"], seed: 42 }),
    );
    const sameSeedSecond = recommendMeal(
      dishes,
      rules,
      input({ mealType: "dinner", tastes: [], includeIngredients: ["牛肉"], seed: 42 }),
    );
    const pickedAcrossSeeds = new Set(
      Array.from(
        { length: 100 },
        (_, index) =>
          recommendMeal(
            dishes,
            rules,
            input({ mealType: "dinner", tastes: [], includeIngredients: ["牛肉"], seed: index + 1 }),
          ).dishes[0]?.id,
      ),
    );

    expect(dishIds(sameSeedFirst.dishes)).toEqual(dishIds(sameSeedSecond.dishes));
    expect(pickedAcrossSeeds).toContain("ingredient-match");
    expect(pickedAcrossSeeds).toContain("plain-dinner");
  });

  it("hard-filters excluded ingredients", () => {
    const result = recommendMeal(
      [
        dish({ id: "pork", category: "meat", ingredients: ["猪肉"] }),
        dish({ id: "beef", category: "meat", ingredients: ["牛肉"] }),
        dish({ id: "fish", category: "aquatic", ingredients: ["鱼"] }),
        dish({ id: "greens", category: "vegetable", ingredients: ["菜心"] }),
        dish({ id: "soup", category: "soup", ingredients: ["番茄"] }),
      ],
      rules,
      input({ excludeIngredients: ["猪肉"] }),
    );

    expect(dishIds(result.dishes)).not.toContain("pork");
    expect(result.missingSlots).toEqual([]);
  });

  it("hard-filters excluded locked dishes and uses an available replacement", () => {
    const result = recommendMeal(
      [
        dish({ id: "locked-pork", category: "meat", ingredients: ["猪肉"] }),
        dish({ id: "beef", category: "meat", ingredients: ["牛肉"] }),
        dish({ id: "fish", category: "aquatic", ingredients: ["鱼"] }),
        dish({ id: "greens", category: "vegetable", ingredients: ["菜心"] }),
        dish({ id: "soup", category: "soup", ingredients: ["番茄"] }),
      ],
      rules,
      input({ lockedDishIds: ["locked-pork"], excludeIngredients: ["猪肉"] }),
    );

    expect(dishIds(result.dishes)).not.toContain("locked-pork");
    expect(result.dishes.filter((item) => item.category === "meat" || item.category === "aquatic")).toHaveLength(2);
    expect(result.missingSlots).toEqual([]);
  });

  it("does not treat an excluded locked dish as completing lunch when no replacement exists", () => {
    const result = recommendMeal(
      [
        dish({ id: "locked-pork", category: "meat", ingredients: ["猪肉"] }),
        dish({ id: "fish", category: "aquatic", ingredients: ["鱼"] }),
        dish({ id: "greens", category: "vegetable", ingredients: ["菜心"] }),
        dish({ id: "soup", category: "soup", ingredients: ["番茄"] }),
      ],
      rules,
      input({ lockedDishIds: ["locked-pork"], excludeIngredients: ["猪肉"] }),
    );

    expect(dishIds(result.dishes)).not.toContain("locked-pork");
    expect(result.missingSlots).toEqual(["meat"]);
  });

  it("does not overfill lunch when too many locked dishes target the same slot", () => {
    const result = recommendMeal(
      [
        dish({ id: "locked-greens", category: "vegetable", ingredients: ["菜心"] }),
        dish({ id: "locked-cucumber", category: "vegetable", ingredients: ["黄瓜"] }),
        dish({ id: "beef", category: "meat", ingredients: ["牛肉"] }),
        dish({ id: "fish", category: "aquatic", ingredients: ["鱼"] }),
        dish({ id: "soup", category: "soup", ingredients: ["番茄"] }),
      ],
      rules,
      input({ lockedDishIds: ["locked-greens", "locked-cucumber"] }),
    );

    expect(result.dishes).toHaveLength(4);
    expect(result.dishes.filter((item) => item.category === "vegetable")).toHaveLength(1);
    expect(dishIds(result.dishes)).toContain("locked-greens");
    expect(dishIds(result.dishes)).not.toContain("locked-cucumber");
    expect(result.relaxed).toEqual([]);
    expect(result.missingSlots).toEqual(["extra:vegetable"]);
  });

  it("does not include locked lunch dishes outside the lunch structure when candidates can fill all slots", () => {
    const result = recommendMeal(
      [
        dish({ id: "locked-breakfast", category: "breakfast", mealTypes: ["lunch"], ingredients: ["燕麦"] }),
        dish({ id: "beef", category: "meat", ingredients: ["牛肉"] }),
        dish({ id: "fish", category: "aquatic", ingredients: ["鱼"] }),
        dish({ id: "greens", category: "vegetable", ingredients: ["菜心"] }),
        dish({ id: "soup", category: "soup", ingredients: ["番茄"] }),
      ],
      rules,
      input({ lockedDishIds: ["locked-breakfast"] }),
    );

    expect(result.dishes).toHaveLength(4);
    expect(dishIds(result.dishes)).not.toContain("locked-breakfast");
    expect(result.dishes.filter((item) => item.category === "meat")).toHaveLength(1);
    expect(result.dishes.filter((item) => item.category === "aquatic")).toHaveLength(1);
    expect(result.dishes.filter((item) => item.category === "vegetable")).toHaveLength(1);
    expect(result.dishes.filter((item) => item.category === "soup")).toHaveLength(1);
    expect(result.relaxed).toEqual([]);
    expect(result.missingSlots).toEqual(["extra:breakfast"]);
  });

  it("keeps dishes with missing cooking minutes when maxMinutes is active", () => {
    const result = recommendMeal(
      [
        dish({ id: "beef", category: "meat", ingredients: ["牛肉"], minutes: 30 }),
        dish({ id: "fish-without-minutes", category: "aquatic", ingredients: ["鱼"] }),
        dish({ id: "greens", category: "vegetable", ingredients: ["菜心"], minutes: 20 }),
        dish({ id: "soup", category: "soup", ingredients: ["番茄"], minutes: 20 }),
        dish({ id: "slow-pork", category: "meat", ingredients: ["猪肉"], minutes: 90 }),
      ],
      rules,
      input({ maxMinutes: 45 }),
    );

    expect(dishIds(result.dishes)).toContain("fish-without-minutes");
    expect(dishIds(result.dishes)).not.toContain("slow-pork");
    expect(result.missingSlots).toEqual([]);
  });

  it("prefers candidates that avoid repeating normalized main ingredients", () => {
    const result = recommendMeal(
      [
        dish({ id: "beef-one", category: "meat", ingredients: [" 牛肉 "] }),
        dish({ id: "beef-two", category: "meat", ingredients: ["牛 肉"] }),
        dish({ id: "fish", category: "aquatic", ingredients: ["鱼"] }),
        dish({ id: "greens", category: "vegetable", ingredients: ["菜心"] }),
        dish({ id: "soup", category: "soup", ingredients: ["番茄"] }),
      ],
      rules,
      input({ seed: 1 }),
    );

    expect(result.dishes.filter((item) => item.id.startsWith("beef-"))).toHaveLength(1);
    expect(dishIds(result.dishes)).toContain("fish");
    expect(result.missingSlots).toEqual([]);
  });

  it("prefers candidates that avoid repeating similar ingredient groups", () => {
    const result = recommendMeal(
      [
        dish({ id: "oil-shrimp", name: "油焖大虾", category: "aquatic", ingredients: ["大虾"] }),
        dish({ id: "crayfish", name: "小龙虾", category: "aquatic", ingredients: ["小龙虾"] }),
        dish({ id: "beef", name: "小炒牛肉", category: "meat", ingredients: ["牛肉"] }),
        dish({ id: "greens", category: "vegetable", ingredients: ["菜心"] }),
        dish({ id: "soup", category: "soup", ingredients: ["番茄"] }),
      ],
      rules,
      input({ seed: 1 }),
    );

    expect(result.dishes.filter((item) => item.id === "oil-shrimp" || item.id === "crayfish")).toHaveLength(1);
    expect(dishIds(result.dishes)).toContain("beef");
    expect(result.missingSlots).toEqual([]);
  });

  it("does not fill a missing food category by repeating another category", () => {
    const result = recommendMeal(
      [
        dish({ id: "beef-one", category: "meat", ingredients: ["牛肉"] }),
        dish({ id: "beef-two", category: "meat", ingredients: [" 牛 肉 "] }),
        dish({ id: "greens", category: "vegetable", ingredients: ["菜心"] }),
        dish({ id: "soup", category: "soup", ingredients: ["番茄"] }),
      ],
      rules,
      input({ seed: 1 }),
    );

    expect(result.dishes.filter((item) => item.id.startsWith("beef-"))).toHaveLength(1);
    expect(result.missingSlots).toEqual(["aquatic"]);
  });

  it("does not fill a missing food category by repeating a similar aquatic group", () => {
    const result = recommendMeal(
      [
        dish({ id: "oil-shrimp", name: "油焖大虾", category: "aquatic", ingredients: ["大虾"] }),
        dish({ id: "crayfish", name: "小龙虾", category: "aquatic", ingredients: ["小龙虾"] }),
        dish({ id: "greens", category: "vegetable", ingredients: ["菜心"] }),
        dish({ id: "soup", category: "soup", ingredients: ["番茄"] }),
      ],
      rules,
      input({ seed: 1 }),
    );

    expect(result.dishes.filter((item) => item.id === "oil-shrimp" || item.id === "crayfish")).toHaveLength(1);
    expect(result.missingSlots).toEqual(["meat"]);
  });

  it("does not block recommendations when calories are missing and totals only known dish calories", () => {
    const result = recommendMeal(
      [
        dish({ id: "beef", category: "meat", ingredients: ["牛肉"], totalKcal: 600 }),
        dish({ id: "fish", category: "aquatic", ingredients: ["鱼"] }),
        dish({ id: "greens", category: "vegetable", ingredients: ["菜心"], totalKcal: 120 }),
        dish({ id: "soup", category: "soup", ingredients: ["番茄"] }),
      ],
      rules,
      input({ peopleCount: 2 }),
    );

    expect(result.missingSlots).toEqual([]);
    expect(dishIds(result.dishes)).toContain("fish");
    expect(result.totalKcal).toBe(720);
    expect(result.kcalPerPerson).toBe(360);
  });
});
