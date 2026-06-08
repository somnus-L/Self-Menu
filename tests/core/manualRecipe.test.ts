import { describe, expect, it } from "vitest";
import {
  buildManualDish,
  exportDishJson,
  validateManualDishInput,
  type ManualDishInput,
} from "../../src/core/manualRecipe";
import type { DishIngredient } from "../../src/core/types";

function validInput(overrides: Partial<ManualDishInput> = {}): ManualDishInput {
  return {
    name: "酸辣土豆丝",
    category: "vegetable",
    cuisines: [" 湘菜 "],
    provinces: [" 湖南 "],
    tastes: [" 酸辣 "],
    seasons: [1, 2, 3],
    basePeople: 2.5,
    ingredients: [
      { name: " 土豆 ", amount: 300, unit: "g", role: "main" },
      { name: " 醋 ", amount: 15, unit: "ml", role: "seasoning" },
    ],
    totalKcal: 420,
    minutes: 12,
    steps: ["  土豆切丝。 ", " ", " 大火快炒。 "],
    mealTypes: ["lunch", "dinner"],
    digestionBurden: "medium",
    oilLevel: "medium",
    spiceLevel: "mild",
    image: " /images/potato.jpg ",
    ...overrides,
  };
}

describe("validateManualDishInput", () => {
  it("returns validation errors instead of throwing for malformed JSON or form values", () => {
    const cases: unknown[] = [
      null,
      "酸辣土豆丝",
      validInput({ cuisines: "湘菜" as unknown as string[] }),
      validInput({ cuisines: [1] as unknown as string[] }),
      validInput({ ingredients: [null] as unknown as ManualDishInput["ingredients"] }),
      validInput({ steps: [1] as unknown as string[] }),
    ];

    for (const malformed of cases) {
      expect(() => validateManualDishInput(malformed)).not.toThrow();
      expect(validateManualDishInput(malformed).valid).toBe(false);
      expect(validateManualDishInput(malformed).errors.length).toBeGreaterThan(0);
    }
  });

  it("reports field-level errors for malformed arrays and nested ingredient objects", () => {
    const result = validateManualDishInput({
      ...validInput(),
      cuisines: [1],
      provinces: "湖南",
      tastes: [null],
      seasons: ["1"],
      mealTypes: ["lunch", 1],
      ingredients: [
        null,
        { name: "土豆", role: "main", scalable: "false" },
        { name: "盐", role: "seasoning", scalable: false },
      ],
      steps: [1, "切丝"],
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        "cuisines[0] must be a string",
        "provinces must be an array",
        "tastes[0] must be a string",
        "seasons[0] must be an integer from 1 to 12",
        "mealTypes[1] must be one of breakfast, lunch, dinner",
        "ingredients[0] must be an object",
        "ingredients[1].scalable must be a boolean when provided",
        "steps[0] must be a string",
      ]),
    );
  });

  it("reports errors for missing required manual dish fields", () => {
    const result = validateManualDishInput({
      name: "   ",
      category: undefined,
      cuisines: [],
      provinces: [],
      tastes: [],
      seasons: [],
      basePeople: undefined,
      ingredients: [],
      steps: ["   "],
      mealTypes: [],
    } as unknown as ManualDishInput);

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        "name is required",
        "category is required",
        "mealTypes must include at least one item",
        "cuisines must include at least one item",
        "provinces must include at least one item",
        "tastes must include at least one item",
        "seasons must include at least one item",
        "basePeople must be greater than 0",
        "ingredients must include at least one item",
        "steps must include at least one non-empty item",
      ]),
    );
  });

  it("catches invalid numeric fields, seasons, and ingredient roles", () => {
    const result = validateManualDishInput(
      validInput({
        seasons: [0, 1.5, 13],
        basePeople: 0,
        totalKcal: -1,
        minutes: 0,
        ingredients: [
          { name: "土豆", amount: 0, unit: "g", role: "main" },
          { name: "   ", amount: 1, unit: "g", role: "side" },
          { name: "辣椒", amount: 1, unit: "个", role: "garnish" },
        ] as unknown as DishIngredient[],
      }),
    );

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        "seasons[0] must be an integer from 1 to 12",
        "seasons[1] must be an integer from 1 to 12",
        "seasons[2] must be an integer from 1 to 12",
        "basePeople must be greater than 0",
        "totalKcal must be greater than or equal to 0",
        "minutes must be greater than 0",
        "ingredients[0].amount must be greater than 0 when provided",
        "ingredients[1].name is required",
        "ingredients[2].role must be one of main, side, seasoning",
      ]),
    );
  });
});

describe("buildManualDish", () => {
  it("builds a local-dictionary-friendly Dish from trimmed manual input", () => {
    const dish = buildManualDish(validInput());

    expect(dish).toEqual({
      id: "custom-suan-la-tu-dou-si",
      name: "酸辣土豆丝",
      category: "vegetable",
      cuisines: ["湘菜"],
      provinces: ["湖南"],
      tastes: ["酸辣"],
      seasons: [1, 2, 3],
      source: { type: "custom" },
      serving: { basePeople: 2.5, portionLabel: "2-3人份" },
      ingredients: [
        { name: "土豆", amount: 300, unit: "g", role: "main" },
        { name: "醋", amount: 15, unit: "ml", role: "seasoning" },
      ],
      estimatedCalories: {
        totalKcal: 420,
        source: "manual",
        confidence: "medium",
      },
      cooking: { minutes: 12, methods: [] },
      recommendation: {
        mealTypes: ["lunch", "dinner"],
        isCurated: true,
        digestionBurden: "medium",
        oilLevel: "medium",
        spiceLevel: "mild",
      },
      steps: ["土豆切丝。", "大火快炒。"],
      image: "/images/potato.jpg",
    });
  });

  it("uses integer and custom decimal portion labels and preserves optional numeric fields", () => {
    const withoutOptionalFields = buildManualDish(
      validInput({
        name: "番茄蛋汤",
        basePeople: 3,
        totalKcal: undefined,
        minutes: undefined,
        image: undefined,
        ingredients: [
          { name: "番茄", role: "main" },
          { name: "盐", unit: "适量", role: "seasoning", scalable: false },
        ],
      }),
    );

    expect(withoutOptionalFields).toMatchObject({
      id: "custom-fan-qie-dan-tang",
      serving: { basePeople: 3, portionLabel: "3人份" },
      cooking: { methods: [] },
    });
    expect(withoutOptionalFields).not.toHaveProperty("estimatedCalories");
    expect(withoutOptionalFields.cooking).not.toHaveProperty("minutes");
    expect(withoutOptionalFields.ingredients).toEqual([
      { name: "番茄", role: "main" },
      { name: "盐", unit: "适量", role: "seasoning", scalable: false },
    ]);

    expect(buildManualDish(validInput({ name: "家常豆腐", basePeople: 1.5 }))).toMatchObject({
      id: "custom-jia-chang-dou-fu",
      serving: { basePeople: 1.5, portionLabel: "1.5人份" },
    });
  });

  it("throws validation errors when building invalid input", () => {
    expect(() => buildManualDish(validInput({ seasons: [13] }))).toThrow(
      "seasons[0] must be an integer from 1 to 12",
    );
    expect(() => buildManualDish(validInput({ ingredients: [null] as unknown as ManualDishInput["ingredients"] }))).toThrow(
      "Invalid manual dish input: ingredients[0] must be an object",
    );
  });

  it("creates stable slugs for English and numeric dish names", () => {
    expect(buildManualDish(validInput({ name: "ABC Salad 01" })).id).toBe("custom-abc-salad-01");
  });

  it("uses stable code point fallback slugs for names without readable tokens", () => {
    expect(buildManualDish(validInput({ name: "🍜" })).id).toBe("custom-u1f35c");
    expect(buildManualDish(validInput({ name: "🍣" })).id).toBe("custom-u1f363");
    expect(buildManualDish(validInput({ name: "🍜" })).id).not.toBe("custom-dish");
  });
});

describe("exportDishJson", () => {
  it("returns pretty JSON with trailing newline and parses back to the same dish", () => {
    const dish = buildManualDish(validInput());
    const json = exportDishJson(dish);

    expect(json.endsWith("\n")).toBe(true);
    expect(json).toContain('\n  "id": "custom-suan-la-tu-dou-si",\n');
    expect(JSON.parse(json)).toEqual(dish);
  });
});
