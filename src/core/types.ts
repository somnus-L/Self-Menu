export type DishCategory =
  | "meat"
  | "vegetable"
  | "aquatic"
  | "soup"
  | "breakfast"
  | "staple"
  | "dessert"
  | "drink";

export type MealType = "breakfast" | "lunch" | "dinner";
export type IngredientRole = "main" | "side" | "seasoning";
export type IngredientUnit = "g" | "ml" | "个" | "只" | "颗" | "勺" | "适量";
export type Confidence = "high" | "medium" | "low";
export type Burden = "light" | "medium" | "heavy";
export type Level = "low" | "medium" | "high";
export type SpiceLevel = "none" | "mild" | "medium" | "hot";

export type DishIngredient = {
  name: string;
  amount?: number;
  unit?: IngredientUnit;
  role: IngredientRole;
  scalable?: boolean;
};

export type EstimatedCalories = {
  totalKcal: number;
  source: "recipe" | "ingredient-estimate" | "manual";
  confidence: Confidence;
};

export type Dish = {
  id: string;
  name: string;
  category: DishCategory;
  cuisines: string[];
  provinces: string[];
  tastes: string[];
  seasons: number[];
  source: {
    type: "howtocook" | "custom";
    path?: string;
    url?: string;
  };
  serving: {
    basePeople: number;
    portionLabel: string;
  };
  ingredients: DishIngredient[];
  estimatedCalories?: EstimatedCalories;
  cooking: {
    minutes?: number;
    difficulty?: 1 | 2 | 3 | 4 | 5;
    methods: string[];
  };
  recommendation: {
    mealTypes: MealType[];
    isCurated: boolean;
    digestionBurden: Burden;
    oilLevel: Level;
    spiceLevel: SpiceLevel;
  };
  steps?: string[];
  image?: string;
};

export type NutritionItem = {
  name: string;
  kcalPer100g?: number;
  kcalPer100ml?: number;
  kcalPerUnit?: number;
  unit?: IngredientUnit;
  aliases?: string[];
};

export type SeasonalDictionary = Record<string, string[]>;

export type RegionalSeasonalDictionary = Record<string, SeasonalDictionary>;

export type Cuisine = {
  name: string;
  provinces: string[];
  defaultTastes: string[];
};

export type TasteKeyword = {
  tag: string;
  aliases: string[];
};

export type AppRules = {
  defaultCuisine: string;
  defaultProvince: string;
  defaultPeopleCount: number;
  calorieRatios: Record<MealType, number>;
  timeDefaults: Record<MealType, { min: number; max: number }>;
  fallbackOrder: Array<"cuisine" | "province" | "season" | "time" | "taste">;
  seasoningScaleExponent: number;
  weights: {
    taste: number;
    cuisine: number;
    province: number;
    season: number;
    ingredient: number;
    time: number;
    dinnerLightness: number;
  };
};

export type RecommendationInput = {
  mealType: MealType;
  peopleCount: number;
  cuisine?: string;
  province?: string;
  tastes: string[];
  includeIngredients: string[];
  excludeIngredients: string[];
  maxMinutes?: number;
  targetCalories?: number;
  month: number;
  lockedDishIds?: string[];
  seed?: number;
};

export type RelaxedConstraint = "cuisine" | "province" | "season" | "time" | "taste";

export type MealRecommendation = {
  dishes: Dish[];
  relaxed: RelaxedConstraint[];
  missingSlots: string[];
  totalKcal?: number;
  kcalPerPerson?: number;
};
