import type {
  Burden,
  Dish,
  DishCategory,
  DishIngredient,
  IngredientRole,
  IngredientUnit,
  Level,
  MealType,
  SpiceLevel,
} from "./types";

export type ManualIngredientInput = {
  name?: string;
  amount?: number;
  unit?: IngredientUnit;
  role?: IngredientRole;
  scalable?: boolean;
};

export type ManualDishInput = {
  name?: string;
  category?: DishCategory;
  cuisines?: string[];
  provinces?: string[];
  tastes?: string[];
  seasons?: number[];
  basePeople?: number;
  ingredients?: ManualIngredientInput[];
  totalKcal?: number;
  minutes?: number;
  steps?: string[];
  mealTypes?: MealType[];
  digestionBurden?: Burden;
  oilLevel?: Level;
  spiceLevel?: SpiceLevel;
  image?: string;
};

export type ValidationResult = {
  valid: boolean;
  errors: string[];
};

const DISH_CATEGORIES = [
  "meat",
  "vegetable",
  "aquatic",
  "soup",
  "breakfast",
  "staple",
  "dessert",
  "drink",
] as const satisfies readonly DishCategory[];
const MEAL_TYPES = ["breakfast", "lunch", "dinner"] as const satisfies readonly MealType[];
const INGREDIENT_ROLES = ["main", "side", "seasoning"] as const satisfies readonly IngredientRole[];
const INGREDIENT_UNITS = ["g", "ml", "个", "只", "颗", "勺", "适量"] as const satisfies readonly IngredientUnit[];
const BURDENS = ["light", "medium", "heavy"] as const satisfies readonly Burden[];
const LEVELS = ["low", "medium", "high"] as const satisfies readonly Level[];
const SPICE_LEVELS = ["none", "mild", "medium", "hot"] as const satisfies readonly SpiceLevel[];

const CHINESE_SLUGS: Record<string, string> = {
  白: "bai",
  包: "bao",
  菜: "cai",
  常: "chang",
  炒: "chao",
  葱: "cong",
  醋: "cu",
  蛋: "dan",
  豆: "dou",
  冬: "dong",
  腐: "fu",
  瓜: "gua",
  灌: "guan",
  黄: "huang",
  家: "jia",
  姜: "jiang",
  椒: "jiao",
  辣: "la",
  奶: "nai",
  牛: "niu",
  肉: "rou",
  撕: "si",
  丝: "si",
  酸: "suan",
  汤: "tang",
  土: "tu",
  丸: "wan",
  小: "xiao",
  燕: "yan",
  鱼: "yu",
  灼: "zhuo",
  子: "zi",
  番: "fan",
  茄: "qie",
  手: "shou",
  麦: "mai",
  剁: "duo",
  头: "tou",
  心: "xin",
  蒜: "suan",
  青: "qing",
  红: "hong",
  米: "mi",
  鸡: "ji",
  鸭: "ya",
  猪: "zhu",
  羊: "yang",
  排: "pai",
  骨: "gu",
  海: "hai",
  虾: "xia",
  蟹: "xie",
  饭: "fan",
  面: "mian",
  粥: "zhou",
  粉: "fen",
  炖: "dun",
  煮: "zhu",
  蒸: "zheng",
  烤: "kao",
  炸: "zha",
  拌: "ban",
  凉: "liang",
  香: "xiang",
  甜: "tian",
  鲜: "xian",
  清: "qing",
  淡: "dan",
  口: "kou",
};

function isAllowed<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeStringArray(values: unknown): string[] {
  if (!Array.isArray(values)) {
    return [];
  }

  return values
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

function hasAtLeastOneString(values: unknown): boolean {
  return normalizeStringArray(values).length > 0;
}

function normalizeSteps(steps: unknown): string[] {
  return normalizeStringArray(steps);
}

function validateEnumArray<T extends string>(
  field: string,
  values: unknown,
  allowed: readonly T[],
  errors: string[],
): void {
  if (!Array.isArray(values)) {
    return;
  }

  values.forEach((value, index) => {
    if (!isAllowed(value, allowed)) {
      errors.push(`${field}[${index}] must be one of ${(allowed as readonly string[]).join(", ")}`);
    }
  });
}

function portionLabel(basePeople: number): string {
  if (basePeople === 2.5) {
    return "2-3人份";
  }

  if (Number.isInteger(basePeople)) {
    return `${basePeople}人份`;
  }

  return `${basePeople}人份`;
}

function slugifyName(name: string): string {
  const tokens: string[] = [];
  const fallbackTokens: string[] = [];
  let current = "";
  const normalizedName = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const flushCurrent = () => {
    if (current.length > 0) {
      tokens.push(current);
      current = "";
    }
  };

  for (const char of Array.from(normalizedName)) {
    if (/^[a-z0-9]$/.test(char)) {
      current += char;
      continue;
    }

    flushCurrent();

    const mapped = CHINESE_SLUGS[char];
    if (mapped !== undefined) {
      tokens.push(mapped);
      continue;
    }

    if (/^\p{Script=Han}$/u.test(char)) {
      tokens.push(`u${char.codePointAt(0)?.toString(16) ?? "unknown"}`);
      continue;
    }

    if (char.trim().length > 0) {
      fallbackTokens.push(`u${char.codePointAt(0)?.toString(16) ?? "unknown"}`);
    }
  }

  flushCurrent();

  return tokens.join("-") || fallbackTokens.join("-") || "dish";
}

function normalizeIngredients(ingredients: unknown): DishIngredient[] {
  if (!Array.isArray(ingredients)) {
    return [];
  }

  return ingredients.filter(isPlainObject).map((ingredient) => ({
    name: trimmed(ingredient.name),
    ...(ingredient.amount === undefined ? {} : { amount: ingredient.amount as number }),
    ...(ingredient.unit === undefined ? {} : { unit: ingredient.unit as IngredientUnit }),
    role: ingredient.role as IngredientRole,
    ...(ingredient.scalable === undefined ? {} : { scalable: ingredient.scalable as boolean }),
  }));
}

function validateStringArray(field: string, value: unknown, errors: string[]): void {
  if (!Array.isArray(value)) {
    errors.push(`${field} must be an array`);
    return;
  }

  value.forEach((item, index) => {
    if (typeof item !== "string") {
      errors.push(`${field}[${index}] must be a string`);
    }
  });

  if (!hasAtLeastOneString(value)) {
    errors.push(`${field} must include at least one item`);
  }
}

export function validateManualDishInput(input: unknown): ValidationResult {
  const errors: string[] = [];

  if (!isPlainObject(input)) {
    return {
      valid: false,
      errors: ["input must be an object"],
    };
  }

  if (input.name === undefined || trimmed(input.name).length === 0) {
    errors.push("name is required");
  } else if (typeof input.name !== "string") {
    errors.push("name must be a string");
  }

  if (input.category === undefined) {
    errors.push("category is required");
  } else if (!isAllowed(input.category, DISH_CATEGORIES)) {
    errors.push(`category must be one of ${(DISH_CATEGORIES as readonly string[]).join(", ")}`);
  }

  if (!Array.isArray(input.mealTypes) || input.mealTypes.length === 0) {
    errors.push("mealTypes must include at least one item");
  } else {
    validateEnumArray("mealTypes", input.mealTypes, MEAL_TYPES, errors);
  }

  validateStringArray("cuisines", input.cuisines, errors);
  validateStringArray("provinces", input.provinces, errors);
  validateStringArray("tastes", input.tastes, errors);

  if (!Array.isArray(input.seasons) || input.seasons.length === 0) {
    errors.push("seasons must include at least one item");
  } else {
    input.seasons.forEach((season, index) => {
      if (!Number.isInteger(season) || season < 1 || season > 12) {
        errors.push(`seasons[${index}] must be an integer from 1 to 12`);
      }
    });
  }

  if (!isPositiveNumber(input.basePeople)) {
    errors.push("basePeople must be greater than 0");
  }

  if (!Array.isArray(input.ingredients) || input.ingredients.length === 0) {
    errors.push("ingredients must include at least one item");
  } else {
    input.ingredients.forEach((ingredient, index) => {
      if (!isPlainObject(ingredient)) {
        errors.push(`ingredients[${index}] must be an object`);
        return;
      }

      if (trimmed(ingredient.name).length === 0) {
        errors.push(`ingredients[${index}].name is required`);
      } else if (typeof ingredient.name !== "string") {
        errors.push(`ingredients[${index}].name must be a string`);
      }

      if (ingredient.amount !== undefined && !isPositiveNumber(ingredient.amount)) {
        errors.push(`ingredients[${index}].amount must be greater than 0 when provided`);
      }

      if (!isAllowed(ingredient.role, INGREDIENT_ROLES)) {
        errors.push(`ingredients[${index}].role must be one of main, side, seasoning`);
      }

      if (ingredient.unit !== undefined && !isAllowed(ingredient.unit, INGREDIENT_UNITS)) {
        errors.push(`ingredients[${index}].unit must be one of ${(INGREDIENT_UNITS as readonly string[]).join(", ")}`);
      }

      if (ingredient.scalable !== undefined && typeof ingredient.scalable !== "boolean") {
        errors.push(`ingredients[${index}].scalable must be a boolean when provided`);
      }
    });
  }

  if (input.totalKcal !== undefined && !isNonNegativeNumber(input.totalKcal)) {
    errors.push("totalKcal must be greater than or equal to 0");
  }

  if (input.minutes !== undefined && !isPositiveNumber(input.minutes)) {
    errors.push("minutes must be greater than 0");
  }

  if (!Array.isArray(input.steps)) {
    errors.push("steps must be an array");
  } else {
    input.steps.forEach((step, index) => {
      if (typeof step !== "string") {
        errors.push(`steps[${index}] must be a string`);
      }
    });
  }

  if (!Array.isArray(input.steps) || normalizeSteps(input.steps).length === 0) {
    errors.push("steps must include at least one non-empty item");
  }

  if (input.digestionBurden !== undefined && !isAllowed(input.digestionBurden, BURDENS)) {
    errors.push(`digestionBurden must be one of ${(BURDENS as readonly string[]).join(", ")}`);
  }

  if (input.oilLevel !== undefined && !isAllowed(input.oilLevel, LEVELS)) {
    errors.push(`oilLevel must be one of ${(LEVELS as readonly string[]).join(", ")}`);
  }

  if (input.spiceLevel !== undefined && !isAllowed(input.spiceLevel, SPICE_LEVELS)) {
    errors.push(`spiceLevel must be one of ${(SPICE_LEVELS as readonly string[]).join(", ")}`);
  }

  if (input.image !== undefined && typeof input.image !== "string") {
    errors.push("image must be a string");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function buildManualDish(input: ManualDishInput): Dish {
  const validation = validateManualDishInput(input);
  if (!validation.valid) {
    throw new Error(`Invalid manual dish input: ${validation.errors.join("; ")}`);
  }

  const name = trimmed(input.name);
  const basePeople = input.basePeople as number;
  const image = trimmed(input.image);

  return {
    id: `custom-${slugifyName(name)}`,
    name,
    category: input.category as DishCategory,
    cuisines: normalizeStringArray(input.cuisines),
    provinces: normalizeStringArray(input.provinces),
    tastes: normalizeStringArray(input.tastes),
    seasons: input.seasons as number[],
    source: { type: "custom" },
    serving: {
      basePeople,
      portionLabel: portionLabel(basePeople),
    },
    ingredients: normalizeIngredients(input.ingredients),
    ...(input.totalKcal === undefined
      ? {}
      : {
          estimatedCalories: {
            totalKcal: input.totalKcal,
            source: "manual",
            confidence: "medium",
          },
        }),
    cooking: {
      ...(input.minutes === undefined ? {} : { minutes: input.minutes }),
      methods: [],
    },
    recommendation: {
      mealTypes: input.mealTypes as MealType[],
      isCurated: true,
      digestionBurden: input.digestionBurden ?? "medium",
      oilLevel: input.oilLevel ?? "medium",
      spiceLevel: input.spiceLevel ?? "none",
    },
    steps: normalizeSteps(input.steps),
    ...(image.length === 0 ? {} : { image }),
  };
}

export function exportDishJson(dish: Dish): string {
  return `${JSON.stringify(dish, null, 2)}\n`;
}
