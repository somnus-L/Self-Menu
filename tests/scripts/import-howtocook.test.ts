import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Dish } from "../../src/core/types";

const execFileAsync = promisify(execFile);
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

async function runImporter(args: string[]) {
  return execFileAsync("node", ["scripts/import-howtocook.mjs", ...args], {
    cwd: repoRoot,
  });
}

async function createTempSource() {
  return mkdtemp(join(tmpdir(), "self-menu-howtocook-"));
}

async function writeRecipe(sourceRoot: string, relativePath: string, markdown: string) {
  const filePath = join(sourceRoot, relativePath);
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, markdown, "utf8");
}

async function importFromTempSource(sourceRoot: string): Promise<Dish[]> {
  const output = join(sourceRoot, "out", "dishes.json");
  await runImporter(["--source", sourceRoot, "--output", output]);
  return JSON.parse(await readFile(output, "utf8")) as Dish[];
}

describe("import-howtocook", () => {
  it("imports HowToCook markdown dishes into generated Dish JSON", async () => {
    const tmp = await createTempSource();
    const output = join(tmp, "nested", "dishes.json");

    try {
      await runImporter(["--source", "tests/fixtures/howtocook-sample", "--output", output]);

      const raw = await readFile(output, "utf8");
      expect(raw.endsWith("\n")).toBe(true);

      const dishes = JSON.parse(raw) as Dish[];
      expect(dishes).toHaveLength(1);
      expect(dishes[0]).toEqual({
        id: "howtocook-dishes-meat_dish-小炒黄牛肉-小炒黄牛肉",
        name: "小炒黄牛肉",
        category: "meat",
        cuisines: [],
        provinces: [],
        tastes: [],
        seasons: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        source: {
          type: "howtocook",
          path: "dishes/meat_dish/小炒黄牛肉/小炒黄牛肉.md",
        },
        serving: { basePeople: 2.5, portionLabel: "2-3人份" },
        ingredients: [
          { name: "黄牛肉", amount: 300, unit: "g", role: "main" },
          { name: "青椒", amount: 4, unit: "个", role: "main" },
          { name: "生抽", amount: 15, unit: "ml", role: "main" },
        ],
        estimatedCalories: {
          totalKcal: 620,
          source: "recipe",
          confidence: "medium",
        },
        cooking: { difficulty: 3, methods: [] },
        recommendation: {
          mealTypes: ["lunch"],
          isCurated: false,
          digestionBurden: "medium",
          oilLevel: "medium",
          spiceLevel: "medium",
        },
        steps: ["黄牛肉切薄片。", "青椒切段。", "热锅下油，大火快炒至牛肉变色。"],
      });
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("uses path-based stable ids so duplicate recipe names do not collide", async () => {
    const tmp = await createTempSource();

    try {
      await writeRecipe(
        tmp,
        "dishes/meat_dish/家常小炒/家常小炒.md",
        [
          "# 家常小炒的做法",
          "",
          "## 计算",
          "",
          "- 牛肉 100g",
          "",
          "## 操作",
          "",
          "1. 炒熟。",
          "",
        ].join("\n"),
      );
      await writeRecipe(
        tmp,
        "dishes/vegetable_dish/家常小炒/家常小炒.md",
        [
          "# 家常小炒的做法",
          "",
          "## 计算",
          "",
          "- 青菜 100g",
          "",
          "## 操作",
          "",
          "1. 炒熟。",
          "",
        ].join("\n"),
      );

      const dishes = (await importFromTempSource(tmp)).sort((a, b) => a.source.path!.localeCompare(b.source.path!));

      expect(dishes.map((dish) => dish.name)).toEqual(["家常小炒", "家常小炒"]);
      expect(dishes.map((dish) => dish.id)).toEqual([
        "howtocook-dishes-meat_dish-家常小炒-家常小炒",
        "howtocook-dishes-vegetable_dish-家常小炒-家常小炒",
      ]);
      expect(new Set(dishes.map((dish) => dish.id)).size).toBe(2);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("fails cleanly when lossy path slugs produce duplicate ids", async () => {
    const tmp = await createTempSource();
    const output = join(tmp, "out", "dishes.json");

    try {
      await writeRecipe(
        tmp,
        "dishes/meat_dish/a/b.md",
        [
          "# 路径甲的做法",
          "",
          "## 计算",
          "",
          "- 牛肉 100g",
          "",
          "## 操作",
          "",
          "1. 炒熟。",
          "",
        ].join("\n"),
      );
      await writeRecipe(
        tmp,
        "dishes/meat_dish/a-b.md",
        [
          "# 路径乙的做法",
          "",
          "## 计算",
          "",
          "- 牛肉 100g",
          "",
          "## 操作",
          "",
          "1. 炒熟。",
          "",
        ].join("\n"),
      );

      let error: { code?: number; stderr?: string } | undefined;
      try {
        await runImporter(["--source", tmp, "--output", output]);
      } catch (caught) {
        error = caught as { code?: number; stderr?: string };
      }

      expect(error).toMatchObject({ code: 1 });
      expect(error?.stderr).toContain("Duplicate HowToCook id howtocook-dishes-meat_dish-a-b");
      expect(error?.stderr).toContain("dishes/meat_dish/a/b.md");
      expect(error?.stderr).toContain("dishes/meat_dish/a-b.md");
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("parses adequate and bare ingredients without folding amounts into ingredient names", async () => {
    const tmp = await createTempSource();

    try {
      await writeRecipe(
        tmp,
        "dishes/soup/清汤/清汤.md",
        [
          "# 清汤的做法",
          "",
          "## 计算",
          "",
          "- 盐 适量",
          "- 蒜",
          "- 水 500ml",
          "- 面粉 100克",
          "- 生抽 15毫升",
          "- 五花肉",
          "- 十三香",
          "",
          "## 操作",
          "",
          "1. 煮开。",
          "",
        ].join("\n"),
      );

      const dishes = await importFromTempSource(tmp);

      expect(dishes[0].ingredients).toEqual([
        { name: "盐", unit: "适量", role: "main" },
        { name: "蒜", role: "main" },
        { name: "水", amount: 500, unit: "ml", role: "main" },
        { name: "面粉", amount: 100, unit: "g", role: "main" },
        { name: "生抽", amount: 15, unit: "ml", role: "main" },
        { name: "五花肉", role: "main" },
        { name: "十三香", role: "main" },
      ]);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("fails cleanly for amount plus unsupported ingredient units", async () => {
    const tmp = await createTempSource();
    const output = join(tmp, "out", "dishes.json");

    try {
      await writeRecipe(
        tmp,
        "dishes/meat_dish/蒜香肉/蒜香肉.md",
        [
          "# 蒜香肉的做法",
          "",
          "## 计算",
          "",
          "- 大蒜 3 瓣",
          "",
          "## 操作",
          "",
          "1. 炒熟。",
          "",
        ].join("\n"),
      );

      await expect(runImporter(["--source", tmp, "--output", output])).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringContaining("Unsupported ingredient unit in dishes/meat_dish/蒜香肉/蒜香肉.md: - 大蒜 3 瓣"),
      });
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("fails cleanly for quantity-like ingredient lines with unsupported notes", async () => {
    const tmp = await createTempSource();
    const output = join(tmp, "out", "dishes.json");

    try {
      await writeRecipe(
        tmp,
        "dishes/meat_dish/蒜香肉片/蒜香肉片.md",
        [
          "# 蒜香肉片的做法",
          "",
          "## 计算",
          "",
          "- 大蒜 3 瓣 切片",
          "",
          "## 操作",
          "",
          "1. 炒熟。",
          "",
        ].join("\n"),
      );

      await expect(runImporter(["--source", tmp, "--output", output])).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringContaining("Unsupported ingredient quantity in dishes/meat_dish/蒜香肉片/蒜香肉片.md: - 大蒜 3 瓣 切片"),
      });
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("fails cleanly for quantity words and notes that would pollute bare ingredient names", async () => {
    const tmp = await createTempSource();
    const output = join(tmp, "out", "dishes.json");

    try {
      await writeRecipe(
        tmp,
        "dishes/soup/调味汤/调味汤.md",
        [
          "# 调味汤的做法",
          "",
          "## 计算",
          "",
          "- 盐 少许",
          "",
          "## 操作",
          "",
          "1. 煮开。",
          "",
        ].join("\n"),
      );

      await expect(runImporter(["--source", tmp, "--output", output])).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringContaining("Unsupported ingredient quantity in dishes/soup/调味汤/调味汤.md: - 盐 少许"),
      });
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("fails cleanly for adequate ingredient lines with parenthetical taste notes", async () => {
    const tmp = await createTempSource();
    const output = join(tmp, "out", "dishes.json");

    try {
      await writeRecipe(
        tmp,
        "dishes/soup/甜汤/甜汤.md",
        [
          "# 甜汤的做法",
          "",
          "## 计算",
          "",
          "- 糖 适量（按口味）",
          "",
          "## 操作",
          "",
          "1. 煮开。",
          "",
        ].join("\n"),
      );

      await expect(runImporter(["--source", tmp, "--output", output])).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringContaining("Unsupported ingredient quantity in dishes/soup/甜汤/甜汤.md: - 糖 适量（按口味）"),
      });
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("fails cleanly for unmatched ingredient lines with whitespace", async () => {
    const tmp = await createTempSource();
    const output = join(tmp, "out", "dishes.json");

    try {
      await writeRecipe(
        tmp,
        "dishes/breakfast/鸡蛋餐/鸡蛋餐.md",
        [
          "# 鸡蛋餐的做法",
          "",
          "## 计算",
          "",
          "- 鸡蛋 两个",
          "",
          "## 操作",
          "",
          "1. 煮熟。",
          "",
        ].join("\n"),
      );

      await expect(runImporter(["--source", tmp, "--output", output])).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringContaining("Unsupported ingredient quantity in dishes/breakfast/鸡蛋餐/鸡蛋餐.md: - 鸡蛋 两个"),
      });
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("fails cleanly for no-space Chinese quantity and unit phrases", async () => {
    const tmp = await createTempSource();
    const output = join(tmp, "out", "dishes.json");

    try {
      await writeRecipe(
        tmp,
        "dishes/breakfast/鸡蛋饼/鸡蛋饼.md",
        [
          "# 鸡蛋饼的做法",
          "",
          "## 计算",
          "",
          "- 鸡蛋两个",
          "",
          "## 操作",
          "",
          "1. 煎熟。",
          "",
        ].join("\n"),
      );

      await expect(runImporter(["--source", tmp, "--output", output])).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringContaining("Unsupported ingredient quantity in dishes/breakfast/鸡蛋饼/鸡蛋饼.md: - 鸡蛋两个"),
      });
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("fails cleanly for no-space Chinese quantity with broader recipe units", async () => {
    const tmp = await createTempSource();
    const output = join(tmp, "out", "dishes.json");

    try {
      await writeRecipe(
        tmp,
        "dishes/soup/水汤/水汤.md",
        [
          "# 水汤的做法",
          "",
          "## 计算",
          "",
          "- 水一碗",
          "",
          "## 操作",
          "",
          "1. 煮开。",
          "",
        ].join("\n"),
      );

      await expect(runImporter(["--source", tmp, "--output", output])).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringContaining("Unsupported ingredient quantity in dishes/soup/水汤/水汤.md: - 水一碗"),
      });
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("fails cleanly for no-space Chinese quantity with size-modified units", async () => {
    const tmp = await createTempSource();
    const output = join(tmp, "out", "dishes.json");

    try {
      await writeRecipe(
        tmp,
        "dishes/dessert/糖水/糖水.md",
        [
          "# 糖水的做法",
          "",
          "## 计算",
          "",
          "- 糖一小勺",
          "",
          "## 操作",
          "",
          "1. 煮开。",
          "",
        ].join("\n"),
      );

      await expect(runImporter(["--source", tmp, "--output", output])).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringContaining("Unsupported ingredient quantity in dishes/dessert/糖水/糖水.md: - 糖一小勺"),
      });
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("fails with usage when --source is missing", async () => {
    await expect(runImporter(["--output", "ignored.json"])).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("Usage: npm run import:howtocook -- --source <dir>"),
    });
  });
});
