import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../../src/App";

describe("App", () => {
  it("opens the recipe library from the recommendation shell", async () => {
    const user = userEvent.setup();

    render(<App />);

    expect(screen.getByRole("heading", { name: "今日午膳何如？" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "菜品库" }));

    expect(screen.getByRole("heading", { name: "全部菜品" })).toBeInTheDocument();
  });

  it("filters today candidates by ingredient keyword", async () => {
    const user = userEvent.setup();

    render(<App />);

    await user.type(screen.getByRole("searchbox", { name: "搜索想吃的菜" }), "猪肉末");

    const visibleCandidateNames = within(screen.getByRole("region", { name: "午餐候选" }))
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    const porkMinceMatches = ["酱炖蟹", "冬瓜酿肉", "蚂蚁上树", "肉饼炖蛋", "鲜肉烧卖", "冬瓜丸子汤"];

    expect(visibleCandidateNames.length).toBeGreaterThan(0);
    expect(visibleCandidateNames.every((name) => name !== null && porkMinceMatches.includes(name))).toBe(true);
    expect(screen.queryByRole("heading", { name: "小炒黄牛肉" })).not.toBeInTheDocument();
  });

  it("keeps one random recommendation action and updates the generated lunch", async () => {
    const user = userEvent.setup();

    render(<App />);

    const randomButtons = screen.getAllByRole("button", { name: /随机/ });
    expect(randomButtons).toHaveLength(1);
    expect(randomButtons[0]).toHaveAccessibleName("随机生成");

    await user.click(randomButtons[0]);
    const firstRecommendation = within(screen.getByRole("region", { name: "推荐菜品" }))
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    await user.click(randomButtons[0]);
    const secondRecommendation = within(screen.getByRole("region", { name: "推荐菜品" }))
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(secondRecommendation).not.toEqual(firstRecommendation);
    expect(screen.getByRole("heading", { name: "午餐候选" })).toBeInTheDocument();
  });
});
