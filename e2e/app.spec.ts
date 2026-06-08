import { expect, test } from "@playwright/test";

test("generates today recommendation and navigates library", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-06-08T12:00:00+08:00"));
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "今天午餐吃什么？" })).toBeVisible();
  await expect(page).toHaveScreenshot("today-initial.png", { fullPage: true });

  await page.locator("form.today-form").getByRole("button", { name: "随机生成" }).click();
  await expect(page.getByText("午餐推荐")).toBeVisible();
  await expect(page.getByText("合并采购清单")).toBeVisible();
  await expect(page).toHaveScreenshot("today-recommendation.png", { fullPage: true });

  await page.getByRole("button", { name: "菜品库" }).click();
  await expect(page.getByRole("heading", { name: "全部菜品" })).toBeVisible();
  await page.getByLabel("搜索菜名或食材").fill("小炒");
  await expect(page.getByLabel("筛选结果").getByRole("heading", { name: "小炒黄牛肉" })).toBeVisible();
});
