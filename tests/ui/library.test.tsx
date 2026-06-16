import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { buildAppData } from "../../src/core/data";
import { filterDishes, type DishFilters } from "../../src/core/filters";
import { LibraryPage } from "../../src/pages/LibraryPage";

const FILTER_CASES: Array<{
  label: string;
  fieldLabel: string;
  mode: "select" | "type";
  value: string;
  filters: DishFilters;
}> = [
  {
    label: "category",
    fieldLabel: "食材类型",
    mode: "select",
    value: "vegetable",
    filters: { category: "vegetable" },
  },
  {
    label: "province",
    fieldLabel: "省份",
    mode: "select",
    value: "湖南",
    filters: { province: "湖南" },
  },
  {
    label: "taste",
    fieldLabel: "口味",
    mode: "select",
    value: "香辣",
    filters: { taste: "香辣" },
  },
  {
    label: "ingredient",
    fieldLabel: "食材",
    mode: "type",
    value: "包菜",
    filters: { ingredient: "包菜" },
  },
];

describe("LibraryPage", () => {
  it("filters dishes by keyword search", async () => {
    const user = userEvent.setup();

    render(<LibraryPage data={buildAppData()} />);

    expect(screen.getByRole("heading", { name: "全部菜品" })).toBeInTheDocument();

    await user.type(screen.getByRole("searchbox", { name: "搜索菜名或食材" }), "小炒");

    const results = screen.getByRole("region", { name: "筛选结果" });
    expect(within(results).getByRole("heading", { name: "小炒黄牛肉" })).toBeInTheDocument();
    expect(within(results).queryByRole("heading", { name: "牛奶燕麦" })).not.toBeInTheDocument();
  });

  it("filters dishes by cuisine and updates the detail panel", async () => {
    const user = userEvent.setup();
    const data = buildAppData();
    const expectedDishes = filterDishes(data.dishes, { cuisine: "家常菜" });
    const selectedDish = expectedDishes[0];

    expect(selectedDish).toBeDefined();

    render(<LibraryPage data={data} />);

    await user.selectOptions(screen.getByLabelText("菜系"), "家常菜");

    expect(screen.getByText(`找到 ${expectedDishes.length} 道菜`)).toBeInTheDocument();

    const results = screen.getByRole("region", { name: "筛选结果" });
    expect(within(results).getByRole("heading", { name: selectedDish.name })).toBeInTheDocument();
    expect(within(results).queryByRole("heading", { name: "小炒黄牛肉" })).not.toBeInTheDocument();

    await user.click(within(results).getByRole("button", { name: `查看${selectedDish.name}详情` }));

    const detail = screen.getByRole("complementary", { name: "菜品详情" });
    expect(within(detail).getByRole("heading", { name: selectedDish.name })).toBeInTheDocument();
    expect(within(detail).getByText(selectedDish.ingredients[0].name)).toBeInTheDocument();
  });

  it("shows every imported HowToCook step in the detail panel", async () => {
    const user = userEvent.setup();
    const data = buildAppData();
    const completeSteps = [
      "先把牛肉冲洗干净，擦干水分。",
      "牛肉逆纹切片。",
      "加入调料抓匀。",
      "腌制时间可以按实际情况调整。",
      "热锅大火快炒至变色。",
    ];
    const howToCookDish = {
      ...data.dishes[0],
      id: "test-complete-howtocook-steps",
      name: "完整步骤肉",
      steps: completeSteps,
    };

    render(<LibraryPage data={{ ...data, dishes: [howToCookDish, ...data.dishes] }} />);

    await user.type(screen.getByRole("searchbox", { name: "搜索菜名或食材" }), howToCookDish.name);

    const results = screen.getByRole("region", { name: "筛选结果" });
    await user.click(within(results).getByRole("button", { name: `查看${howToCookDish.name}详情` }));

    const detail = screen.getByRole("complementary", { name: "菜品详情" });
    const stepItems = within(detail).getAllByRole("listitem").filter((item) =>
      completeSteps.includes(item.textContent ?? ""),
    );

    expect(stepItems.map((item) => item.textContent)).toEqual(completeSteps);
  });

  it("keeps long dish details inside a scrollable content region", async () => {
    const user = userEvent.setup();
    const data = buildAppData();
    const longDish = {
      ...data.dishes[0],
      id: "test-long-detail",
      name: "长篇做法菜",
      ingredients: Array.from({ length: 18 }, (_, index) => ({
        name: `食材${index + 1}`,
        role: "main" as const,
      })),
      steps: Array.from({ length: 24 }, (_, index) => `第 ${index + 1} 步，继续处理食材。`),
    };

    render(<LibraryPage data={{ ...data, dishes: [longDish, ...data.dishes] }} />);

    await user.type(screen.getByRole("searchbox", { name: "搜索菜名或食材" }), longDish.name);

    const results = screen.getByRole("region", { name: "筛选结果" });
    await user.click(within(results).getByRole("button", { name: `查看${longDish.name}详情` }));

    const detail = screen.getByRole("complementary", { name: "菜品详情" });
    const scrollRegion = within(detail).getByRole("region", { name: `${longDish.name}详情内容` });

    expect(scrollRegion).toHaveClass("dish-detail__scroll");
    expect(within(scrollRegion).getByText("第 24 步，继续处理食材。")).toBeInTheDocument();
  });

  it.each(FILTER_CASES)("filters dishes by $label control", async ({ fieldLabel, filters, mode, value }) => {
    const user = userEvent.setup();
    const data = buildAppData();
    const expectedDishes = filterDishes(data.dishes, filters);

    expect(expectedDishes.length).toBeGreaterThan(0);

    render(<LibraryPage data={data} />);

    const control = screen.getByLabelText(fieldLabel);
    if (mode === "select") {
      await user.selectOptions(control, value);
    } else {
      await user.type(control, value);
    }

    expect(screen.getByText(`找到 ${expectedDishes.length} 道菜`)).toBeInTheDocument();
    const results = screen.getByRole("region", { name: "筛选结果" });
    expect(within(results).getByRole("heading", { name: expectedDishes[0].name })).toBeInTheDocument();
  });
});
