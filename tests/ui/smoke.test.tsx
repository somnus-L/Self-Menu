import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "../../src/App";

describe("App", () => {
  it("renders the recommendation headline", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "今天午餐吃什么？" })).toBeInTheDocument();
  });
});
