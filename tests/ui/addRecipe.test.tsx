import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AddRecipePage } from "../../src/pages/AddRecipePage";

function exportedJson(): string {
  return (screen.getByLabelText("导出 JSON") as HTMLTextAreaElement).value;
}

describe("AddRecipePage", () => {
  it("exports manual recipe JSON with edited field values", async () => {
    const user = userEvent.setup();

    render(<AddRecipePage />);

    await user.clear(screen.getByLabelText("菜名"));
    await user.type(screen.getByLabelText("菜名"), "酸辣土豆丝");
    await user.clear(screen.getByLabelText("菜系"));
    await user.type(screen.getByLabelText("菜系"), "家常菜");
    await user.clear(screen.getByLabelText("省份"));
    await user.type(screen.getByLabelText("省份"), "全国");
    await user.clear(screen.getByLabelText("口味"));
    await user.type(screen.getByLabelText("口味"), "酸辣、家常");
    await user.clear(screen.getByLabelText("基础人数"));
    await user.type(screen.getByLabelText("基础人数"), "3");
    await user.clear(screen.getByLabelText("主料"));
    await user.type(screen.getByLabelText("主料"), "土豆");
    await user.clear(screen.getByLabelText("主料用量"));
    await user.type(screen.getByLabelText("主料用量"), "450");
    await user.clear(screen.getByLabelText("烹饪分钟"));
    await user.type(screen.getByLabelText("烹饪分钟"), "18");
    await user.clear(screen.getByLabelText("热量 kcal"));
    await user.type(screen.getByLabelText("热量 kcal"), "520");
    await user.clear(screen.getByLabelText("做法"));
    await user.type(screen.getByLabelText("做法"), "土豆切丝。{enter}大火快炒。");
    await user.click(screen.getByRole("button", { name: "生成 JSON" }));

    const dish = JSON.parse(exportedJson());

    expect(dish).toMatchObject({
      id: "custom-suan-la-tu-dou-si",
      name: "酸辣土豆丝",
      category: "vegetable",
      cuisines: ["家常菜"],
      provinces: ["全国"],
      tastes: ["酸辣", "家常"],
      serving: {
        basePeople: 3,
        portionLabel: "3人份",
      },
      ingredients: [{ name: "土豆", amount: 450, unit: "g", role: "main", scalable: true }],
      estimatedCalories: { totalKcal: 520, source: "manual", confidence: "medium" },
      cooking: { minutes: 18, methods: [] },
      steps: ["土豆切丝。", "大火快炒。"],
      source: { type: "custom" },
    });
  });

  it("shows validation errors when the dish name is empty", async () => {
    const user = userEvent.setup();

    render(<AddRecipePage />);

    await user.clear(screen.getByLabelText("菜名"));
    await user.click(screen.getByRole("button", { name: "生成 JSON" }));

    expect(screen.getByRole("alert")).toHaveTextContent("name is required");
    expect(screen.getByLabelText("导出 JSON")).toHaveValue("");
    expect(screen.getByLabelText("菜名")).toHaveAttribute("aria-invalid", "true");
  });

  it("rejects non-decimal numeric input instead of accepting JavaScript number syntax", async () => {
    const user = userEvent.setup();

    render(<AddRecipePage />);

    await user.type(screen.getByLabelText("菜名"), "家常豆腐");
    await user.clear(screen.getByLabelText("基础人数"));
    await user.type(screen.getByLabelText("基础人数"), "1e2");
    await user.click(screen.getByRole("button", { name: "生成 JSON" }));

    expect(screen.getByRole("alert")).toHaveTextContent("basePeople must be greater than 0");
    expect(screen.getByLabelText("基础人数")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("导出 JSON")).toHaveValue("");
  });
});
