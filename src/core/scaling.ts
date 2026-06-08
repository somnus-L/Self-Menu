import type { Dish, IngredientRole, IngredientUnit } from "./types";

export type ScaledIngredient = {
  dishId: string;
  name: string;
  amount?: number;
  unit?: IngredientUnit;
  displayAmount: string;
  role: IngredientRole;
};

export type ScaledDishIngredients = {
  dishId: string;
  dishName: string;
  basePeople: number;
  targetPeople: number;
  scale: number;
  ingredients: ScaledIngredient[];
};

export type ShoppingListItem = {
  name: string;
  amount?: number;
  unit?: IngredientUnit;
  displayAmount: string;
};

type MergedShoppingListItem = ShoppingListItem & {
  rawAmount?: number;
};

const COUNT_UNITS = new Set<IngredientUnit>(["个", "只", "颗", "勺"]);

function roundToTwoDecimals(value: number) {
  return Math.round(value * 100) / 100;
}

function roundScaledAmount(value: number) {
  if (value >= 100) {
    return Math.round(value / 10) * 10;
  }

  if (value >= 10) {
    return Math.round(value);
  }

  return Math.round(value * 10) / 10;
}

function roundCountAmount(value: number) {
  return Math.max(1, Math.round(value));
}

function formatDisplayAmount(amount: number | undefined, unit: IngredientUnit | undefined) {
  if (amount === undefined || unit === undefined || unit === "适量") {
    return "适量";
  }

  return `${amount} ${unit}`;
}

function getEffectiveScale(role: IngredientRole, scale: number, seasoningScaleExponent: number) {
  if (role === "seasoning") {
    return Math.pow(scale, seasoningScaleExponent);
  }

  return scale;
}

function scaleIngredientAmount(
  amount: number,
  unit: IngredientUnit,
  effectiveScale: number,
  scalable: boolean,
) {
  if (!scalable) {
    return amount;
  }

  const scaledAmount = amount * effectiveScale;

  if (COUNT_UNITS.has(unit)) {
    return roundCountAmount(scaledAmount);
  }

  return roundScaledAmount(scaledAmount);
}

function roundAmountForUnit(amount: number, unit: IngredientUnit | undefined) {
  if (unit !== undefined && COUNT_UNITS.has(unit)) {
    return roundCountAmount(amount);
  }

  return roundScaledAmount(amount);
}

export function scaleDishIngredients(
  dish: Dish,
  targetPeople: number,
  seasoningScaleExponent: number,
): ScaledDishIngredients {
  const scale = targetPeople / dish.serving.basePeople;

  return {
    dishId: dish.id,
    dishName: dish.name,
    basePeople: dish.serving.basePeople,
    targetPeople,
    scale: roundToTwoDecimals(scale),
    ingredients: dish.ingredients.map((ingredient) => {
      if (ingredient.amount === undefined || ingredient.unit === undefined || ingredient.unit === "适量") {
        return {
          dishId: dish.id,
          name: ingredient.name,
          amount: undefined,
          unit: ingredient.unit,
          displayAmount: "适量",
          role: ingredient.role,
        };
      }

      const effectiveScale = getEffectiveScale(ingredient.role, scale, seasoningScaleExponent);
      const amount = scaleIngredientAmount(
        ingredient.amount,
        ingredient.unit,
        effectiveScale,
        ingredient.scalable !== false,
      );

      return {
        dishId: dish.id,
        name: ingredient.name,
        amount,
        unit: ingredient.unit,
        displayAmount: formatDisplayAmount(amount, ingredient.unit),
        role: ingredient.role,
      };
    }),
  };
}

export function mergeShoppingList(items: ScaledIngredient[]): ShoppingListItem[] {
  const merged = new Map<string, MergedShoppingListItem>();

  for (const item of items) {
    const key = `${item.name}\u0000${item.unit ?? ""}`;
    const existing = merged.get(key);

    if (!existing) {
      merged.set(key, {
        name: item.name,
        amount: item.amount,
        unit: item.unit,
        displayAmount: item.displayAmount,
        rawAmount: item.amount,
      });
      continue;
    }

    if (existing.rawAmount !== undefined && item.amount !== undefined) {
      existing.rawAmount = existing.rawAmount + item.amount;
      existing.amount = roundAmountForUnit(existing.rawAmount, existing.unit);
      existing.displayAmount = formatDisplayAmount(existing.amount, existing.unit);
    }
  }

  return [...merged.values()].map((item) => ({
    name: item.name,
    amount: item.amount,
    unit: item.unit,
    displayAmount: item.displayAmount,
  }));
}
