import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TodayPage } from "../../src/pages/TodayPage";
import { buildAppData } from "../../src/core/data";
import type { Dish, DishCategory } from "../../src/core/types";

function lunchDish(id: string, name: string, category: DishCategory): Dish {
  return {
    id,
    name,
    category,
    cuisines: ["湘菜"],
    provinces: ["湖南"],
    tastes: ["家常"],
    seasons: [6],
    source: { type: "custom" },
    serving: { basePeople: 2, portionLabel: "2人份" },
    ingredients: [{ name, role: "main" }],
    cooking: { minutes: 30, methods: ["炒"] },
    recommendation: {
      mealTypes: ["lunch"],
      isCurated: true,
      digestionBurden: "medium",
      oilLevel: "medium",
      spiceLevel: "none",
    },
  };
}

function lunchCandidateNames(): Array<string | null> {
  return within(screen.getByRole("region", { name: "午餐候选" }))
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
}

describe("TodayPage", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("generates lunch recommendation with scaled ingredients and shopping list", async () => {
    render(<TodayPage data={buildAppData()} />);

    expect(screen.getByDisplayValue("湘菜")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("就餐人数"));
    await userEvent.type(screen.getByLabelText("就餐人数"), "4");
    await userEvent.click(screen.getByRole("button", { name: "随机生成" }));

    expect(screen.getByText("午餐推荐")).toBeInTheDocument();
    const scaledIngredientSection = screen.getByRole("region", { name: "分菜用量" });

    expect(within(scaledIngredientSection).getAllByText(/4 人份/).length).toBeGreaterThan(0);
    expect(within(scaledIngredientSection).getAllByText(/\d+(?:\.\d+)? (?:g|ml|个|只|颗|勺)/).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText("合并采购清单")).toBeInTheDocument();
    expect(within(screen.getByLabelText("推荐摘要")).getByText("4 人")).toBeInTheDocument();
  });

  it("keeps lunch candidates stable for the same day and rotates them across dates", () => {
    const data = {
      ...buildAppData(),
      dishes: [
        lunchDish("meat-1", "小炒肉一号", "meat"),
        lunchDish("aquatic-1", "清蒸鱼一号", "aquatic"),
        lunchDish("vegetable-1", "炒青菜一号", "vegetable"),
        lunchDish("soup-1", "番茄汤一号", "soup"),
        lunchDish("meat-2", "小炒肉二号", "meat"),
        lunchDish("aquatic-2", "清蒸鱼二号", "aquatic"),
        lunchDish("vegetable-2", "炒青菜二号", "vegetable"),
        lunchDish("soup-2", "番茄汤二号", "soup"),
      ],
    };

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-16T12:00:00+08:00"));
    const todayRender = render(<TodayPage data={data} />);
    const todayCandidates = lunchCandidateNames();
    todayRender.unmount();

    vi.setSystemTime(new Date("2026-06-16T20:00:00+08:00"));
    const sameDayRender = render(<TodayPage data={data} />);
    expect(lunchCandidateNames()).toEqual(todayCandidates);
    sameDayRender.unmount();

    vi.setSystemTime(new Date("2026-06-17T12:00:00+08:00"));
    render(<TodayPage data={data} />);
    expect(lunchCandidateNames()).not.toEqual(todayCandidates);
  });
});
