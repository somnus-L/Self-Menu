import { useEffect, useMemo, useState } from "react";
import { Eye, RotateCcw } from "lucide-react";
import { DishDetail } from "../components/DishDetail";
import { EmptyState } from "../components/EmptyState";
import { FilterChips } from "../components/FilterChips";
import { RecipeCard } from "../components/RecipeCard";
import type { AppData } from "../core/data";
import { filterDishes, type DishFilters } from "../core/filters";
import type { DishCategory } from "../core/types";

type LibraryPageProps = {
  data: AppData;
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

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values)).sort((first, second) => first.localeCompare(second, "zh-Hans-CN"));
}

export function LibraryPage({ data }: LibraryPageProps) {
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState<DishCategory | "">("");
  const [cuisine, setCuisine] = useState("");
  const [province, setProvince] = useState("");
  const [taste, setTaste] = useState("");
  const [ingredient, setIngredient] = useState("");
  const [selectedDishId, setSelectedDishId] = useState<string | undefined>(() => data.dishes[0]?.id);

  const categoryOptions = useMemo(
    () => Array.from(new Set(data.dishes.map((dish) => dish.category))),
    [data.dishes],
  );
  const cuisineOptions = useMemo(() => uniqueSorted(data.dishes.flatMap((dish) => dish.cuisines)), [data.dishes]);
  const provinceOptions = useMemo(() => uniqueSorted(data.dishes.flatMap((dish) => dish.provinces)), [data.dishes]);
  const tasteOptions = useMemo(() => uniqueSorted(data.dishes.flatMap((dish) => dish.tastes)), [data.dishes]);

  const filters = useMemo<DishFilters>(
    () => ({
      category: category || undefined,
      cuisine: cuisine || undefined,
      ingredient,
      keyword,
      province: province || undefined,
      taste: taste || undefined,
    }),
    [category, cuisine, ingredient, keyword, province, taste],
  );
  const filteredDishes = useMemo(() => filterDishes(data.dishes, filters), [data.dishes, filters]);
  const selectedDish = filteredDishes.find((dish) => dish.id === selectedDishId) ?? filteredDishes[0];

  useEffect(() => {
    if (filteredDishes.length === 0) {
      if (selectedDishId) {
        setSelectedDishId(undefined);
      }
      return;
    }

    if (!selectedDishId || !filteredDishes.some((dish) => dish.id === selectedDishId)) {
      setSelectedDishId(filteredDishes[0].id);
    }
  }, [filteredDishes, selectedDishId]);

  const activeChips = useMemo(
    () =>
      [
        keyword.trim() ? `关键词 ${keyword.trim()}` : undefined,
        category ? `食材类型 ${CATEGORY_LABELS[category]}` : undefined,
        cuisine ? `菜系 ${cuisine}` : undefined,
        province ? `省份 ${province}` : undefined,
        taste ? `口味 ${taste}` : undefined,
        ingredient.trim() ? `食材 ${ingredient.trim()}` : undefined,
      ].filter((chip): chip is string => Boolean(chip)),
    [category, cuisine, ingredient, keyword, province, taste],
  );

  function resetFilters() {
    setKeyword("");
    setCategory("");
    setCuisine("");
    setProvince("");
    setTaste("");
    setIngredient("");
  }

  return (
    <section className="page page--library" aria-labelledby="library-heading">
      <div className="page-heading">
        <p className="section-kicker">菜品库</p>
        <h1 id="library-heading">全部菜品</h1>
        <p>按菜名、食材、菜系、省份和口味筛选当前可用于推荐的家常菜，并查看详细用料与步骤。</p>
      </div>

      <form className="library-filters" aria-label="菜品筛选" onSubmit={(event) => event.preventDefault()}>
        <div className="library-filter-grid">
          <label className="form-field" htmlFor="library-keyword">
            <span>搜索菜名或食材</span>
            <input
              id="library-keyword"
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="例如 小炒、牛肉"
              type="search"
              value={keyword}
            />
          </label>

          <label className="form-field" htmlFor="library-category">
            <span>食材类型</span>
            <select
              id="library-category"
              onChange={(event) => setCategory(event.target.value as DishCategory | "")}
              value={category}
            >
              <option value="">全部食材类型</option>
              {categoryOptions.map((categoryOption) => (
                <option key={categoryOption} value={categoryOption}>
                  {CATEGORY_LABELS[categoryOption]}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field" htmlFor="library-cuisine">
            <span>菜系</span>
            <select id="library-cuisine" onChange={(event) => setCuisine(event.target.value)} value={cuisine}>
              <option value="">全部菜系</option>
              {cuisineOptions.map((cuisineOption) => (
                <option key={cuisineOption} value={cuisineOption}>
                  {cuisineOption}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field" htmlFor="library-province">
            <span>省份</span>
            <select id="library-province" onChange={(event) => setProvince(event.target.value)} value={province}>
              <option value="">全部省份</option>
              {provinceOptions.map((provinceOption) => (
                <option key={provinceOption} value={provinceOption}>
                  {provinceOption}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field" htmlFor="library-taste">
            <span>口味</span>
            <select id="library-taste" onChange={(event) => setTaste(event.target.value)} value={taste}>
              <option value="">全部口味</option>
              {tasteOptions.map((tasteOption) => (
                <option key={tasteOption} value={tasteOption}>
                  {tasteOption}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field" htmlFor="library-ingredient">
            <span>食材</span>
            <input
              id="library-ingredient"
              onChange={(event) => setIngredient(event.target.value)}
              placeholder="例如 包菜、牛奶"
              type="search"
              value={ingredient}
            />
          </label>
        </div>

        <div className="library-filter-footer">
          <FilterChips chips={activeChips} label="当前菜品筛选" />
          <button className="secondary-action" onClick={resetFilters} type="button">
            <RotateCcw size={17} aria-hidden="true" />
            重置筛选
          </button>
        </div>
      </form>

      <div className="library-content">
        <section className="library-results recipe-section" aria-labelledby="library-results-heading">
          <div className="recipe-section__header library-results__header">
            <h2 id="library-results-heading">筛选结果</h2>
            <span aria-live="polite">找到 {filteredDishes.length} 道菜</span>
          </div>

          {filteredDishes.length > 0 ? (
            <div className="library-card-list">
              {filteredDishes.map((dish) => (
                <div className="library-card-item" data-selected={selectedDish?.id === dish.id} key={dish.id}>
                  <RecipeCard dish={dish} />
                  <button
                    aria-label={`查看${dish.name}详情`}
                    aria-pressed={selectedDish?.id === dish.id}
                    className="library-card-button secondary-action"
                    onClick={() => setSelectedDishId(dish.id)}
                    type="button"
                  >
                    <Eye size={17} aria-hidden="true" />
                    查看详情
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="没有匹配菜品"
              description="换一个菜系、省份、口味或食材关键词试试。"
              actionLabel="清空筛选"
              onAction={resetFilters}
            />
          )}
        </section>

        <DishDetail dish={selectedDish} />
      </div>
    </section>
  );
}
