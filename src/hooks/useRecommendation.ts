import { useCallback, useEffect, useMemo, useReducer } from "react";
import { getMealDefaults } from "../core/mealDefaults";
import { recommendMeal } from "../core/recommendation";
import type { AppData } from "../core/data";
import type { MealRecommendation, RecommendationInput } from "../core/types";

type RecommendationState = {
  input: RecommendationInput;
  defaultsKey: string;
  sourceKey: string;
  recommendationSourceKey?: string;
  recommendation?: MealRecommendation;
};

type DefaultsSnapshot = {
  defaults: RecommendationInput;
  defaultsKey: string;
  sourceKey: string;
};

type RecommendationAction =
  | {
      type: "update";
      partial: Partial<RecommendationInput>;
    } & DefaultsSnapshot
  | {
      type: "generate";
      overrides?: Partial<RecommendationInput>;
    } & DefaultsSnapshot
  | {
      type: "reset";
    } & DefaultsSnapshot;

export type UseRecommendationResult = {
  input: RecommendationInput;
  defaults: RecommendationInput;
  recommendation?: MealRecommendation;
  updateInput: (partial: Partial<RecommendationInput>) => void;
  generate: (overrides?: Partial<RecommendationInput>) => void;
};

function getDefaultsKey(defaults: RecommendationInput): string {
  return JSON.stringify({
    mealType: defaults.mealType,
    peopleCount: defaults.peopleCount,
    cuisine: defaults.cuisine ?? null,
    province: defaults.province ?? null,
    tastes: defaults.tastes,
    includeIngredients: defaults.includeIngredients,
    excludeIngredients: defaults.excludeIngredients,
    maxMinutes: defaults.maxMinutes ?? null,
    targetCalories: defaults.targetCalories ?? null,
    month: defaults.month,
    lockedDishIds: defaults.lockedDishIds ?? [],
    seed: defaults.seed ?? null,
  });
}

function getRecommendationSourceKey(data: AppData): string {
  return JSON.stringify({
    dishes: {
      count: data.dishes.length,
      items: data.dishes.map((dish) => ({
        id: dish.id,
        category: dish.category,
        cuisines: dish.cuisines,
        provinces: dish.provinces,
        tastes: dish.tastes,
        seasons: dish.seasons,
        serving: {
          basePeople: dish.serving.basePeople,
        },
        ingredients: dish.ingredients.map((ingredient) => ({
          name: ingredient.name,
          role: ingredient.role,
          amount: ingredient.amount ?? null,
          unit: ingredient.unit ?? null,
          scalable: ingredient.scalable ?? null,
        })),
        estimatedCalories: dish.estimatedCalories
          ? {
              totalKcal: dish.estimatedCalories.totalKcal,
              source: dish.estimatedCalories.source,
              confidence: dish.estimatedCalories.confidence,
            }
          : null,
        cooking: {
          minutes: dish.cooking.minutes ?? null,
          difficulty: dish.cooking.difficulty ?? null,
          methods: dish.cooking.methods,
        },
        recommendation: {
          mealTypes: dish.recommendation.mealTypes,
          isCurated: dish.recommendation.isCurated,
          digestionBurden: dish.recommendation.digestionBurden,
          oilLevel: dish.recommendation.oilLevel,
          spiceLevel: dish.recommendation.spiceLevel,
        },
      })),
    },
    rules: {
      defaultCuisine: data.rules.defaultCuisine,
      defaultProvince: data.rules.defaultProvince,
      defaultPeopleCount: data.rules.defaultPeopleCount,
      calorieRatios: data.rules.calorieRatios,
      timeDefaults: data.rules.timeDefaults,
      fallbackOrder: data.rules.fallbackOrder,
      seasoningScaleExponent: data.rules.seasoningScaleExponent,
      weights: data.rules.weights,
    },
  });
}

function getCurrentInput(state: RecommendationState, snapshot: DefaultsSnapshot): RecommendationInput {
  return state.defaultsKey === snapshot.defaultsKey ? state.input : snapshot.defaults;
}

export function useRecommendation(data: AppData): UseRecommendationResult {
  const nextDefaults = getMealDefaults(new Date(), data.rules);
  const defaultsKey = getDefaultsKey(nextDefaults);
  const sourceKey = getRecommendationSourceKey(data);
  const defaults = useMemo<RecommendationInput>(() => nextDefaults, [defaultsKey]);

  const reducer = useCallback(
    (state: RecommendationState, action: RecommendationAction): RecommendationState => {
      if (action.type === "reset") {
        if (state.defaultsKey === action.defaultsKey && state.sourceKey === action.sourceKey) {
          return state;
        }

        if (state.defaultsKey === action.defaultsKey) {
          return {
            ...state,
            sourceKey: action.sourceKey,
            recommendationSourceKey: undefined,
            recommendation: undefined,
          };
        }

        return {
          defaultsKey: action.defaultsKey,
          sourceKey: action.sourceKey,
          input: action.defaults,
          recommendationSourceKey: undefined,
          recommendation: undefined,
        };
      }

      if (action.type === "update") {
        return {
          defaultsKey: action.defaultsKey,
          sourceKey: action.sourceKey,
          input: {
            ...getCurrentInput(state, action),
            ...action.partial,
          },
          recommendationSourceKey: undefined,
          recommendation: undefined,
        };
      }

      const input = {
        ...getCurrentInput(state, action),
        ...action.overrides,
      };

      return {
        defaultsKey: action.defaultsKey,
        sourceKey: action.sourceKey,
        input,
        recommendationSourceKey: action.sourceKey,
        recommendation: recommendMeal(data.dishes, data.rules, input),
      };
    },
    [data.dishes, data.rules],
  );

  const [state, dispatch] = useReducer(reducer, defaults, (input) => ({
    defaultsKey,
    sourceKey,
    input,
    recommendationSourceKey: undefined,
    recommendation: undefined,
  }));

  useEffect(() => {
    dispatch({ type: "reset", defaults, defaultsKey, sourceKey });
  }, [defaults, defaultsKey, sourceKey]);

  const updateInput = useCallback((partial: Partial<RecommendationInput>) => {
    dispatch({ type: "update", defaults, defaultsKey, sourceKey, partial });
  }, [defaults, defaultsKey, sourceKey]);

  const generate = useCallback((overrides?: Partial<RecommendationInput>) => {
    dispatch({ type: "generate", defaults, defaultsKey, sourceKey, overrides });
  }, [defaults, defaultsKey, sourceKey]);

  const isStateCurrent = state.defaultsKey === defaultsKey;
  const isRecommendationCurrent = isStateCurrent && state.recommendationSourceKey === sourceKey;

  return {
    input: isStateCurrent ? state.input : defaults,
    defaults,
    recommendation: isRecommendationCurrent ? state.recommendation : undefined,
    updateInput,
    generate,
  };
}
