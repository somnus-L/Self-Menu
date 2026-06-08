import { useMemo, useState } from "react";
import { Search, Shuffle } from "lucide-react";
import { AppShell, type AppPage } from "./components/AppShell";
import { EmptyState } from "./components/EmptyState";
import { FilterChips } from "./components/FilterChips";
import { RecipeCard } from "./components/RecipeCard";
import type { Dish } from "./core/types";
import { useAppData } from "./hooks/useAppData";

const TODAY_CHIPS = ["湘菜优先", "30 分钟左右", "2 荤 1 素 1 汤", "家常口味"];
const LIBRARY_CHIPS = ["全部", "荤菜", "素菜", "汤羹", "主食", "早餐"];

export function App() {
  const { dishes } = useAppData();
  const lunchDishes = useMemo(
    () => dishes.filter((dish) => dish.recommendation.mealTypes.includes("lunch")),
    [dishes],
  );

  return (
    <AppShell>
      {(activePage) => renderPage(activePage, lunchDishes, dishes)}
    </AppShell>
  );
}

function renderPage(activePage: AppPage, highlightedDishes: Dish[], dishes: Dish[]) {
  if (activePage === "library") {
    return <RecipeLibraryPage dishes={dishes} />;
  }

  if (activePage === "new") {
    return (
      <PlaceholderPage
        title="新增菜品"
        description="这里会用于录入自定义菜品、口味、人数份量和烹饪时间。"
      />
    );
  }

  if (activePage === "data") {
    return (
      <PlaceholderPage
        title="数据管理"
        description="这里会用于查看导入数据、营养估算和菜品来源状态。"
      />
    );
  }

  return <TodayPage dishes={highlightedDishes} />;
}

function TodayPage({ dishes }: { dishes: Dish[] }) {
  const [query, setQuery] = useState("");
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const visibleDishes = useMemo(() => {
    const matches = query.trim() ? dishes.filter((dish) => dishMatchesQuery(dish, query)) : dishes;

    return rotateDishes(matches, shuffleSeed).slice(0, 4);
  }, [dishes, query, shuffleSeed]);

  return (
    <section className="page page--today" aria-labelledby="today-heading">
      <div className="recommendation-panel">
        <div className="recommendation-panel__copy">
          <p className="section-kicker">今日推荐</p>
          <h1 id="today-heading">今天午餐吃什么？</h1>
          <p>
            先用默认湘菜偏好生成一桌家常午餐，之后可以继续按食材、口味和时间收窄选择。
          </p>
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
          <button className="primary-action" type="button" onClick={() => setShuffleSeed((seed) => seed + 1)}>
            <Shuffle size={18} aria-hidden="true" />
            随机推荐
          </button>
        </div>

        <FilterChips chips={TODAY_CHIPS} label="今日推荐筛选" />
      </div>

      <RecipeGrid title="午餐候选" dishes={visibleDishes} emptyDescription="没有匹配的午餐候选。" />
    </section>
  );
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

function normalizeSearchText(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function rotateDishes(dishes: Dish[], seed: number): Dish[] {
  if (dishes.length < 2) {
    return dishes;
  }

  const offset = seed % dishes.length;

  return [...dishes.slice(offset), ...dishes.slice(0, offset)];
}

function RecipeLibraryPage({ dishes }: { dishes: Dish[] }) {
  return (
    <section className="page" aria-labelledby="library-heading">
      <div className="page-heading">
        <p className="section-kicker">菜品库</p>
        <h1 id="library-heading">全部菜品</h1>
        <p>按菜品分类、口味和烹饪时间浏览当前可用于推荐的家常菜。</p>
      </div>

      <FilterChips chips={LIBRARY_CHIPS} label="菜品库筛选" />
      <RecipeGrid title="当前菜品" dishes={dishes} emptyDescription="菜品库暂时没有菜品。" />
    </section>
  );
}

function RecipeGrid({
  title,
  dishes,
  emptyDescription,
}: {
  title: string;
  dishes: Dish[];
  emptyDescription: string;
}) {
  if (dishes.length === 0) {
    return <EmptyState title={title} description={emptyDescription} />;
  }

  return (
    <section className="recipe-section" aria-labelledby={`${title}-heading`}>
      <div className="recipe-section__header">
        <h2 id={`${title}-heading`}>{title}</h2>
        <span>{dishes.length} 道</span>
      </div>
      <div className="recipe-grid">
        {dishes.map((dish) => (
          <RecipeCard dish={dish} key={dish.id} />
        ))}
      </div>
    </section>
  );
}

function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <section className="page" aria-labelledby={`${title}-heading`}>
      <div className="page-heading">
        <p className="section-kicker">准备中</p>
        <h1 id={`${title}-heading`}>{title}</h1>
      </div>
      <EmptyState title={`${title}暂未开放`} description={description} />
    </section>
  );
}
