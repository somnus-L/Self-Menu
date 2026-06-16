import { Clock3, Flame, MapPin, Soup, UsersRound } from "lucide-react";
import type { Dish, DishIngredient, IngredientRole } from "../core/types";

type DishDetailProps = {
  dish?: Dish;
};

const INGREDIENT_ROLE_LABELS: Record<IngredientRole, string> = {
  main: "主料",
  seasoning: "调味",
  side: "配菜",
};

function joinOrFallback(values: string[], fallback: string): string {
  return values.length > 0 ? values.join(" / ") : fallback;
}

function formatIngredientAmount(ingredient: DishIngredient): string {
  if (ingredient.amount !== undefined && ingredient.unit) {
    return `${ingredient.amount} ${ingredient.unit}`;
  }

  if (ingredient.amount !== undefined) {
    return String(ingredient.amount);
  }

  return ingredient.unit ?? "适量";
}

export function DishDetail({ dish }: DishDetailProps) {
  if (!dish) {
    return (
      <aside className="dish-detail" aria-label="菜品详情">
        <div className="dish-detail__title">
          <p className="section-kicker">菜品详情</p>
          <h2>暂无匹配菜品</h2>
          <p>调整筛选条件后，这里会展示匹配菜品的做法、用料和基础份量。</p>
        </div>
      </aside>
    );
  }

  const caloriesLabel = dish.estimatedCalories ? `${dish.estimatedCalories.totalKcal} kcal` : "热量待补";
  const timeLabel = dish.cooking.minutes ? `${dish.cooking.minutes} 分钟` : "时间待补";
  const methodLabel = joinOrFallback(dish.cooking.methods, "做法待补");

  return (
    <aside className="dish-detail" aria-label="菜品详情">
      <div className="dish-detail__title">
        <p className="section-kicker">菜品详情</p>
        <h2>{dish.name}</h2>
        <div className="dish-detail__tags" aria-label={`${dish.name} 标签`}>
          {[...dish.cuisines, ...dish.provinces, ...dish.tastes].map((tag, index) => (
            <span key={`${tag}-${index}`}>{tag}</span>
          ))}
        </div>
      </div>

      <div className="dish-detail__scroll" role="region" aria-label={`${dish.name}详情内容`}>
        <dl className="dish-detail__stats">
          <div>
            <dt>
              <Soup size={16} aria-hidden="true" />
              菜系地区
            </dt>
            <dd>
              {joinOrFallback(dish.cuisines, "菜系待补")} / {joinOrFallback(dish.provinces, "地区待补")}
            </dd>
          </div>
          <div>
            <dt>
              <UsersRound size={16} aria-hidden="true" />
              基础份量
            </dt>
            <dd>
              {dish.serving.portionLabel || "份量待补"} / {dish.serving.basePeople} 人基准
            </dd>
          </div>
          <div>
            <dt>
              <Clock3 size={16} aria-hidden="true" />
              时间做法
            </dt>
            <dd>
              {timeLabel} / {methodLabel}
            </dd>
          </div>
          <div>
            <dt>
              <Flame size={16} aria-hidden="true" />
              热量估算
            </dt>
            <dd>{caloriesLabel}</dd>
          </div>
        </dl>

        <section className="dish-detail__section" aria-labelledby={`${dish.id}-ingredients-heading`}>
          <h3 id={`${dish.id}-ingredients-heading`}>用料</h3>
          {dish.ingredients.length > 0 ? (
            <ul className="dish-detail__ingredients">
              {dish.ingredients.map((ingredient) => (
                <li key={`${dish.id}-${ingredient.name}-${ingredient.role}`}>
                  <span>{ingredient.name}</span>
                  <strong>{formatIngredientAmount(ingredient)}</strong>
                  <em>{INGREDIENT_ROLE_LABELS[ingredient.role]}</em>
                </li>
              ))}
            </ul>
          ) : (
            <p>暂未收录用料。</p>
          )}
        </section>

        <section className="dish-detail__section" aria-labelledby={`${dish.id}-steps-heading`}>
          <h3 id={`${dish.id}-steps-heading`}>
            <MapPin size={16} aria-hidden="true" />
            做法步骤
          </h3>
          {dish.steps && dish.steps.length > 0 ? (
            <ol className="dish-detail__steps">
              {dish.steps.map((step, index) => (
                <li key={`${dish.id}-step-${index}`}>{step}</li>
              ))}
            </ol>
          ) : (
            <p>暂未收录详细步骤。</p>
          )}
        </section>
      </div>
    </aside>
  );
}
