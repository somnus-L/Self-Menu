import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Search, Shuffle } from "lucide-react";
import { FilterChips } from "../components/FilterChips";
import { RecipeCard } from "../components/RecipeCard";
import { ShoppingList } from "../components/ShoppingList";
import type { AppData } from "../core/data";
import { scaleDishIngredients, type ScaledDishIngredients } from "../core/scaling";
import type { Dish, RelaxedConstraint } from "../core/types";
import { useRecommendation } from "../hooks/useRecommendation";

type TodayPageProps = {
  data: AppData;
};

const RELAXED_LABELS: Record<RelaxedConstraint, string> = {
  cuisine: "菜系",
  province: "地区",
  season: "时令",
  time: "时间",
  taste: "口味",
};

function clampPeopleCount(value: string): number {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }

  return parsed;
}

function normalizeSearchText(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function dishMatchesQuery(dish: Dish, query: string): boolean {
  const normalizedQuery = normalizeSearchText(query);
  const searchableValues = [
    dish.name,
    ...dish.tastes,
    ...dish.ingredients.map((ingredient) => ingredient.name),
  ];

  return searchableValues.some((value) => normalizeSearchText(value).includes(normalizedQuery));
}

function oneDishPerCategory(dishes: Dish[]): Dish[] {
  const seenCategories = new Set<Dish["category"]>();
  const selected: Dish[] = [];

  for (const dish of dishes) {
    if (seenCategories.has(dish.category)) {
      continue;
    }

    seenCategories.add(dish.category);
    selected.push(dish);
  }

  return selected;
}

function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function hashString(value: string): number {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function sortByDailyShuffle(dishes: Dish[], dateKey: string): Dish[] {
  return [...dishes].sort((left, right) => {
    const leftScore = hashString(`${dateKey}:${left.id}`);
    const rightScore = hashString(`${dateKey}:${right.id}`);

    if (leftScore !== rightScore) {
      return leftScore - rightScore;
    }

    return left.id.localeCompare(right.id);
  });
}

function DishGrid({
  title,
  dishes,
  emptyDescription,
}: {
  title: string;
  dishes: Dish[];
  emptyDescription: string;
}) {
  return (
    <section className="recipe-section" aria-labelledby={`${title}-heading`}>
      <div className="recipe-section__header">
        <h2 id={`${title}-heading`}>{title}</h2>
        <span>{dishes.length} 道</span>
      </div>

      {dishes.length > 0 ? (
        <div className="recipe-grid">
          {dishes.map((dish) => (
            <RecipeCard dish={dish} key={dish.id} />
          ))}
        </div>
      ) : (
        <p className="recipe-section__empty">{emptyDescription}</p>
      )}
    </section>
  );
}

function ScaledIngredientBreakdown({ scaledDishes }: { scaledDishes: ScaledDishIngredients[] }) {
  if (scaledDishes.length === 0) {
    return null;
  }

  return (
    <section className="scaled-ingredients" aria-labelledby="scaled-ingredients-heading">
      <div className="recipe-section__header">
        <h2 id="scaled-ingredients-heading">分菜用量</h2>
        <span>{scaledDishes.length} 道</span>
      </div>

      <div className="scaled-dish-grid">
        {scaledDishes.map((scaledDish) => (
          <article className="scaled-dish-card" key={scaledDish.dishId}>
            <div className="scaled-dish-card__header">
              <h3>{scaledDish.dishName}</h3>
              <span>
                基础 {scaledDish.basePeople} 人份 / 目标 {scaledDish.targetPeople} 人份 / x{scaledDish.scale}
              </span>
            </div>

            <ul>
              {scaledDish.ingredients.map((ingredient, index) => (
                <li key={`${scaledDish.dishId}-${ingredient.name}-${ingredient.unit ?? "none"}-${index}`}>
                  <span>{ingredient.name}</span>
                  <strong>{ingredient.displayAmount}</strong>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}

export function TodayPage({ data }: TodayPageProps) {
  const { input, recommendation, updateInput, generate } = useRecommendation(data);
  const [peopleCountText, setPeopleCountText] = useState(() => String(input.peopleCount));
  const [query, setQuery] = useState("");

  useEffect(() => {
    setPeopleCountText(String(input.peopleCount));
  }, [input.peopleCount]);

  const cuisineOptions = useMemo(() => data.cuisines.map((cuisine) => cuisine.name), [data.cuisines]);
  const provinceOptions = useMemo(
    () => Array.from(new Set(data.cuisines.flatMap((cuisine) => cuisine.provinces))),
    [data.cuisines],
  );
  const tasteOptions = useMemo(() => data.tastes.map((taste) => taste.tag), [data.tastes]);
  const lunchDishes = useMemo(
    () => data.dishes.filter((dish) => dish.recommendation.mealTypes.includes("lunch")),
    [data.dishes],
  );
  const candidateDateKey = getLocalDateKey(new Date());
  const visibleCandidates = useMemo(() => {
    const matches = query.trim()
      ? lunchDishes.filter((dish) => dishMatchesQuery(dish, query))
      : lunchDishes;

    return oneDishPerCategory(sortByDailyShuffle(matches, candidateDateKey)).slice(0, 4);
  }, [candidateDateKey, lunchDishes, query]);
  const activeChips = useMemo(() => {
    const chips = [
      input.cuisine ? `菜系 ${input.cuisine}` : "不限菜系",
      input.province ? `地区 ${input.province}` : "不限地区",
      `${input.peopleCount}人份`,
    ];

    return [...chips, ...input.tastes.map((taste) => `口味 ${taste}`)];
  }, [input.cuisine, input.peopleCount, input.province, input.tastes]);
  const scaledDishes = useMemo(() => {
    if (!recommendation) {
      return [];
    }

    return recommendation.dishes.map((dish) =>
      scaleDishIngredients(dish, input.peopleCount, data.rules.seasoningScaleExponent),
    );
  }, [data.rules.seasoningScaleExponent, input.peopleCount, recommendation]);
  const shoppingIngredients = useMemo(
    () => scaledDishes.flatMap((scaledDish) => scaledDish.ingredients),
    [scaledDishes],
  );

  function commitPeopleCount(): number {
    const nextPeopleCount = clampPeopleCount(peopleCountText);
    setPeopleCountText(String(nextPeopleCount));
    updateInput({ peopleCount: nextPeopleCount });

    return nextPeopleCount;
  }

  function handleCuisineChange(value: string) {
    const nextCuisine = value || undefined;
    const cuisine = data.cuisines.find((item) => item.name === nextCuisine);
    const nextProvince =
      cuisine && (!input.province || !cuisine.provinces.includes(input.province))
        ? cuisine.provinces[0]
        : input.province;

    updateInput({
      cuisine: nextCuisine,
      province: nextProvince,
    });
  }

  function handleTasteChange(taste: string, checked: boolean) {
    updateInput({
      tastes: checked
        ? Array.from(new Set([...input.tastes, taste]))
        : input.tastes.filter((currentTaste) => currentTaste !== taste),
    });
  }

  function handlePeopleCountChange(value: string) {
    setPeopleCountText(value);

    if (value.trim() === "") {
      return;
    }

    const nextPeopleCount = clampPeopleCount(value);
    updateInput({ peopleCount: nextPeopleCount });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextPeopleCount = commitPeopleCount();
    generate({
      mealType: "lunch",
      peopleCount: nextPeopleCount,
      maxMinutes: data.rules.timeDefaults.lunch.max,
      seed: (input.seed ?? 0) + 1,
    });
  }

  return (
    <section className="page page--today" aria-labelledby="today-heading">
      <div className="recommendation-panel">
        <div className="recommendation-panel__copy">
          <p className="section-kicker">今日推荐</p>
          <h1 id="today-heading">今日午膳何如？</h1>
          <p>按默认湘菜偏好生成一桌家常午餐，并把菜谱用量合并成可直接采购的清单。</p>
        </div>

        <form className="today-form" onSubmit={handleSubmit}>
          <div className="form-grid">
            <label className="form-field" htmlFor="today-cuisine">
              <span>菜系</span>
              <select
                id="today-cuisine"
                onChange={(event) => handleCuisineChange(event.target.value)}
                value={input.cuisine ?? ""}
              >
                <option value="">不限</option>
                {cuisineOptions.map((cuisine) => (
                  <option key={cuisine} value={cuisine}>
                    {cuisine}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field" htmlFor="today-province">
              <span>地区</span>
              <select
                id="today-province"
                onChange={(event) => updateInput({ province: event.target.value || undefined })}
                value={input.province ?? ""}
              >
                <option value="">不限</option>
                {provinceOptions.map((province) => (
                  <option key={province} value={province}>
                    {province}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field" htmlFor="today-people-count">
              <span>就餐人数</span>
              <input
                id="today-people-count"
                inputMode="numeric"
                min="1"
                onBlur={commitPeopleCount}
                onChange={(event) => handlePeopleCountChange(event.target.value)}
                type="number"
                value={peopleCountText}
              />
            </label>
          </div>

          <fieldset className="taste-fieldset">
            <legend>口味</legend>
            <div className="taste-options">
              {tasteOptions.map((taste) => (
                <label className="taste-option" key={taste}>
                  <input
                    checked={input.tastes.includes(taste)}
                    onChange={(event) => handleTasteChange(taste, event.target.checked)}
                    type="checkbox"
                  />
                  <span>{taste}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="today-form__footer">
            <FilterChips chips={activeChips} label="当前推荐条件" />
            <button className="primary-action" type="submit">
              <Shuffle size={18} aria-hidden="true" />
              随机生成
            </button>
          </div>
        </form>
      </div>

      <section className="candidate-panel" aria-labelledby="candidate-heading">
        <div className="recipe-section__header">
          <h2 id="candidate-heading">午餐探索</h2>
        </div>

        <div className="recommendation-controls" aria-label="推荐入口">
          <label className="search-field">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">搜索想吃的菜</span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索菜名、口味或食材"
              type="search"
              value={query}
            />
          </label>
        </div>

        <DishGrid title="午餐候选" dishes={visibleCandidates} emptyDescription="没有匹配的午餐候选。" />
      </section>

      {recommendation ? (
        <section className="recommendation-result" aria-labelledby="recommendation-heading">
          <div className="recommendation-result__header">
            <div>
              <p className="section-kicker">本次推荐</p>
              <h2 id="recommendation-heading">午餐推荐</h2>
            </div>
            <div className="recommendation-stats" aria-label="推荐摘要">
              <span>{input.peopleCount} 人</span>
              {recommendation.totalKcal ? <span>{recommendation.totalKcal} kcal</span> : null}
              {recommendation.kcalPerPerson ? <span>人均 {recommendation.kcalPerPerson} kcal</span> : null}
            </div>
          </div>

          {recommendation.relaxed.length > 0 ? (
            <p className="relaxed-note">
              已放宽 {recommendation.relaxed.map((constraint) => RELAXED_LABELS[constraint]).join("、")} 条件
            </p>
          ) : null}

          <DishGrid title="推荐菜品" dishes={recommendation.dishes} emptyDescription="暂时没有推荐菜品。" />
          <ScaledIngredientBreakdown scaledDishes={scaledDishes} />
          <ShoppingList ingredients={shoppingIngredients} />
        </section>
      ) : null}
    </section>
  );
}
