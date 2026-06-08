import { AppShell, type AppPage } from "./components/AppShell";
import type { AppData } from "./core/data";
import { useAppData } from "./hooks/useAppData";
import { AddRecipePage } from "./pages/AddRecipePage";
import { DataManagementPage } from "./pages/DataManagementPage";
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
    return <AddRecipePage />;
  }

  if (activePage === "data") {
    return <DataManagementPage data={data} />;
  }

  return <TodayPage data={data} />;
}
