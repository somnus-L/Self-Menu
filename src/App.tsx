import { AppShell, type AppPage } from "./components/AppShell";
import { EmptyState } from "./components/EmptyState";
import { FilterChips } from "./components/FilterChips";
import { RecipeCard } from "./components/RecipeCard";
import type { AppData } from "./core/data";
import type { Dish } from "./core/types";
import { useAppData } from "./hooks/useAppData";
import { TodayPage } from "./pages/TodayPage";

const LIBRARY_CHIPS = ["全部", "荤菜", "素菜", "汤羹", "主食", "早餐"];

export function App() {
  const data = useAppData();

  return (
    <AppShell>
      {(activePage) => renderPage(activePage, data)}
    </AppShell>
  );
}

function renderPage(activePage: AppPage, data: AppData) {
  if (activePage === "library") {
    return <RecipeLibraryPage dishes={data.dishes} />;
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

  return <TodayPage data={data} />;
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
