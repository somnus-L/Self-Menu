import { AppShell, type AppPage } from "./components/AppShell";
import { EmptyState } from "./components/EmptyState";
import type { AppData } from "./core/data";
import { useAppData } from "./hooks/useAppData";
import { LibraryPage } from "./pages/LibraryPage";
import { TodayPage } from "./pages/TodayPage";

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
    return <LibraryPage data={data} />;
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
