import { Database, FileJson, Flame, MapPinned, Tags } from "lucide-react";
import type { AppData } from "../core/data";

type DataCard = {
  label: string;
  value: number;
  detail: string;
  icon: typeof Database;
};

function countSeasonalEntries(dictionary: AppData["seasonal"]): number {
  return Object.values(dictionary).reduce((total, ingredients) => total + ingredients.length, 0);
}

function countRegionalSeasonalEntries(dictionary: AppData["regionalSeasonal"]): number {
  return Object.values(dictionary).reduce(
    (total, seasonal) => total + Object.values(seasonal).reduce((subtotal, ingredients) => subtotal + ingredients.length, 0),
    0,
  );
}

export function DataManagementPage({ data }: { data: AppData }) {
  const customDishCount = data.dishes.filter((dish) => dish.source.type === "custom").length;
  const heatEntryCount = data.nutrition.filter(
    (item) => item.kcalPer100g !== undefined || item.kcalPer100ml !== undefined || item.kcalPerUnit !== undefined,
  ).length;
  const seasonalMonthCount = Object.keys(data.seasonal).length;
  const regionCount = Object.keys(data.regionalSeasonal).length;
  const seasonalEntryCount = countSeasonalEntries(data.seasonal);
  const regionalOverrideCount = countRegionalSeasonalEntries(data.regionalSeasonal);

  const cards: DataCard[] = [
    {
      label: "菜品",
      value: data.dishes.length,
      detail: `${customDishCount} 条自定义条目，来自 generated / curated / custom JSON 合并结果。`,
      icon: FileJson,
    },
    {
      label: "热量",
      value: heatEntryCount,
      detail: `${data.nutrition.length} 条营养字典记录可用于按食材估算能量。`,
      icon: Flame,
    },
    {
      label: "季节字典",
      value: seasonalMonthCount,
      detail: `${seasonalEntryCount} 个食材条目，按月份本地列表筛选。`,
      icon: Tags,
    },
    {
      label: "地区季节覆盖",
      value: regionCount,
      detail: `${regionalOverrideCount} 条地区覆盖条目，用于省份维度的季节修正。`,
      icon: MapPinned,
    },
    {
      label: "菜系",
      value: data.cuisines.length,
      detail: "菜系字典提供省份与默认口味的本地映射。",
      icon: Database,
    },
    {
      label: "口味",
      value: data.tastes.length,
      detail: "口味关键词和别名用于推荐与列表筛选。",
      icon: Tags,
    },
  ];

  return (
    <section className="page data-management-page" aria-labelledby="data-management-heading">
      <div className="page-heading">
        <p className="section-kicker">本地资源</p>
        <h1 id="data-management-heading">数据字典</h1>
        <p>
          所有资源都来自 <code>src/data</code> 下的本地 JSON 文件。当前静态应用不连接数据库，也不会从浏览器写入项目文件。
        </p>
      </div>

      <section className="data-card-grid" aria-label="本地字典统计">
        {cards.map(({ label, value, detail, icon: Icon }) => (
          <article className="data-card" key={label}>
            <div className="data-card__icon" aria-hidden="true">
              <Icon size={20} />
            </div>
            <div>
              <h2>{label}</h2>
              <strong>{value.toLocaleString("zh-CN")}</strong>
              <p>{detail}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="data-management-panel" aria-labelledby="data-source-heading">
        <div>
          <p className="section-kicker">维护方式</p>
          <h2 id="data-source-heading">文件型数据管理</h2>
        </div>
        <ul className="data-source-list">
          <li>新增条目请先在新增页面导出 JSON，再人工追加到 custom-dishes 或合并进 curated 数据。</li>
          <li>营养、季节、地区覆盖、菜系、口味都以本地字典加载；变更后重新构建即可生效。</li>
          <li>推荐与列表只读取内存中的合并数据，不会在浏览器里持久化任何记录。</li>
        </ul>
      </section>
    </section>
  );
}
