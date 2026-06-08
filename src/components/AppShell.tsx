import { useState, type ReactNode } from "react";
import { CalendarDays, ChefHat, Database, LibraryBig, PlusCircle } from "lucide-react";

export type AppPage = "today" | "library" | "new" | "data";

type NavItem = {
  id: AppPage;
  label: string;
  icon: typeof CalendarDays;
};

type AppShellProps = {
  children: (activePage: AppPage) => ReactNode;
};

const NAV_ITEMS: NavItem[] = [
  { id: "today", label: "今日推荐", icon: CalendarDays },
  { id: "library", label: "菜品库", icon: LibraryBig },
  { id: "new", label: "新增菜品", icon: PlusCircle },
  { id: "data", label: "数据管理", icon: Database },
];

export function AppShell({ children }: AppShellProps) {
  const [activePage, setActivePage] = useState<AppPage>("today");

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true">
            <ChefHat size={22} />
          </span>
          <div>
            <p className="brand__eyebrow">Self Menu</p>
            <p className="brand__name">家常午餐助手</p>
          </div>
        </div>

        <nav className="topbar__nav" aria-label="主导航">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              className="nav-button"
              data-active={activePage === id}
              key={id}
              onClick={() => setActivePage(id)}
              type="button"
              aria-pressed={activePage === id}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </header>

      <main className="app-shell__content">{children(activePage)}</main>
    </div>
  );
}
