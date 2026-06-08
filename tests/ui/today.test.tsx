import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TodayPage } from "../../src/pages/TodayPage";
import { buildAppData } from "../../src/core/data";

describe("TodayPage", () => {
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
});
