import { Clock3, Flame, Utensils } from "lucide-react";
import type { Dish, DishCategory } from "../core/types";

type RecipeCardProps = {
  dish: Dish;
};

const CATEGORY_LABELS: Record<DishCategory, string> = {
  aquatic: "水产",
  breakfast: "早餐",
  dessert: "甜品",
  drink: "饮品",
  meat: "荤菜",
  soup: "汤羹",
  staple: "主食",
  vegetable: "素菜",
};

function getMinutesLabel(dish: Dish): string {
  if (!dish.cooking.minutes) {
    return "时间待补";
  }

  return `${dish.cooking.minutes} 分钟`;
}

function getCaloriesLabel(dish: Dish): string {
  if (!dish.estimatedCalories) {
    return "热量待补";
  }

  return `${dish.estimatedCalories.totalKcal} kcal`;
}

export function RecipeCard({ dish }: RecipeCardProps) {
  const hasImage = Boolean(dish.image?.trim());
  const visibleTastes = dish.tastes.slice(0, 3);

  return (
    <article className="recipe-card">
      <div className="recipe-card__media">
        {hasImage ? (
          <img src={dish.image} alt={dish.name} />
        ) : (
          <div className="recipe-card__placeholder" aria-hidden="true">
            <Utensils size={30} />
          </div>
        )}
      </div>

      <div className="recipe-card__body">
        <div className="recipe-card__meta">
          <span>{CATEGORY_LABELS[dish.category]}</span>
          <span className="recipe-card__time">
            <Clock3 size={14} aria-hidden="true" />
            {getMinutesLabel(dish)}
          </span>
        </div>

        <h3>{dish.name}</h3>

        <div className="recipe-card__tags" aria-label={`${dish.name} 口味`}>
          {visibleTastes.map((taste) => (
            <span key={taste}>{taste}</span>
          ))}
        </div>

        <p className="recipe-card__calories">
          <Flame size={15} aria-hidden="true" />
          {getCaloriesLabel(dish)}
        </p>
      </div>
    </article>
  );
}
