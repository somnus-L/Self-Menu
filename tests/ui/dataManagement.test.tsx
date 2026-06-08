import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { buildAppData } from "../../src/core/data";
import { DataManagementPage } from "../../src/pages/DataManagementPage";

function countSeasonalEntries(dictionary: ReturnType<typeof buildAppData>["seasonal"]): number {
  return Object.values(dictionary).reduce((total, ingredients) => total + ingredients.length, 0);
}

function countRegionalSeasonalEntries(dictionary: ReturnType<typeof buildAppData>["regionalSeasonal"]): number {
  return Object.values(dictionary).reduce(
    (total, seasonal) => total + Object.values(seasonal).reduce((subtotal, ingredients) => subtotal + ingredients.length, 0),
    0,
  );
}

function heatEntryCount(data: ReturnType<typeof buildAppData>): number {
  return data.nutrition.filter(
    (item) => item.kcalPer100g !== undefined || item.kcalPer100ml !== undefined || item.kcalPerUnit !== undefined,
  ).length;
}

function expectDataCard(label: string, count: number, detail: RegExp) {
  const stats = screen.getByRole("region", { name: "本地字典统计" });
  const card = within(stats).getByRole("heading", { name: label }).closest("article");

  expect(card).not.toBeNull();
  expect(within(card as HTMLElement).getByText(count.toLocaleString("zh-CN"))).toBeInTheDocument();
  expect(within(card as HTMLElement).getByText(detail)).toBeInTheDocument();
}

describe("DataManagementPage", () => {
  it("summarizes local file dictionaries", () => {
    const data = buildAppData();

    render(<DataManagementPage data={data} />);

    expect(screen.getByRole("heading", { name: "数据字典" })).toBeInTheDocument();
    expect(screen.getByText(/不连接数据库/)).toBeInTheDocument();
    expectDataCard("菜品", data.dishes.length, /generated \/ curated \/ custom JSON/);
    expectDataCard("热量", heatEntryCount(data), /营养字典记录/);
    expectDataCard("季节字典", Object.keys(data.seasonal).length, new RegExp(`${countSeasonalEntries(data.seasonal)} 个食材条目`));
    expectDataCard(
      "地区季节覆盖",
      Object.keys(data.regionalSeasonal).length,
      new RegExp(`${countRegionalSeasonalEntries(data.regionalSeasonal)} 条地区覆盖条目`),
    );
    expectDataCard("菜系", data.cuisines.length, /菜系字典/);
    expectDataCard("口味", data.tastes.length, /口味关键词/);
  });
});
