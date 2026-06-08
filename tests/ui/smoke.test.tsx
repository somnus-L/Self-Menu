import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../../src/App";

describe("App", () => {
  it("opens the recipe library from the recommendation shell", async () => {
    const user = userEvent.setup();

    render(<App />);

    expect(screen.getByRole("heading", { name: "今天午餐吃什么？" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "菜品库" }));

    expect(screen.getByRole("heading", { name: "全部菜品" })).toBeInTheDocument();
  });

  it("filters today candidates by ingredient keyword", async () => {
    const user = userEvent.setup();

    render(<App />);

    await user.type(screen.getByRole("searchbox", { name: "搜索想吃的菜" }), "猪肉末");

    expect(screen.getByRole("heading", { name: "冬瓜丸子汤" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "小炒黄牛肉" })).not.toBeInTheDocument();
  });

  it("changes the today candidate order when randomizing", async () => {
    const user = userEvent.setup();

    render(<App />);

    const getCandidateNames = () =>
      screen
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent);

    const before = getCandidateNames();

    await user.click(screen.getByRole("button", { name: "随机推荐" }));

    expect(getCandidateNames()).not.toEqual(before);
    expect(screen.getByRole("heading", { name: "午餐候选" })).toBeInTheDocument();
  });
});
