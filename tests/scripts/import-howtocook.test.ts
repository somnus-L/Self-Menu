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
        cuisines: ["湘菜"],
        provinces: ["湖南"],
        tastes: ["家常", "鲜香"],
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
        cooking: { minutes: 40, difficulty: 3, methods: ["炒"] },
        recommendation: {
          mealTypes: ["lunch"],
          isCurated: false,
          digestionBurden: "heavy",
          oilLevel: "medium",
          spiceLevel: "none",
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

  it("imports extra HowToCook directories and skips templates", async () => {
    const tmp = await createTempSource();

    try {
      await writeRecipe(
        tmp,
        "dishes/condiment/油泼辣子/油泼辣子.md",
        ["# 油泼辣子的做法", "", "## 计算", "", "- 辣椒面 100g", "", "## 操作", "", "1. 泼热油。"].join(
          "\n",
        ),
      );
      await writeRecipe(
        tmp,
        "dishes/semi-finished/速冻水饺.md",
        ["# 速冻水饺的做法", "", "## 计算", "", "- 水饺 20个", "", "## 操作", "", "1. 煮熟。"].join(
          "\n",
        ),
      );
      await writeRecipe(
        tmp,
        "dishes/staple_food/白米饭/白米饭.md",
        ["# 白米饭的做法", "", "## 计算", "", "- 大米 200g", "", "## 操作", "", "1. 蒸熟。"].join(
          "\n",
        ),
      );
      await writeRecipe(
        tmp,
        "dishes/template/示例菜/示例菜.md",
        ["# 示例菜的做法", "", "## 计算", "", "- 示例 1个", "", "## 操作", "", "1. 不应导入。"].join(
          "\n",
        ),
      );

      const dishes = await importFromTempSource(tmp);

      expect(dishes.map((dish) => dish.name)).toEqual(["油泼辣子", "速冻水饺", "白米饭"]);
      expect(dishes.map((dish) => dish.category)).toEqual(["staple", "staple", "staple"]);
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

  it("parses colon and equals ingredient quantity separators", async () => {
    const tmp = await createTempSource();

    try {
      await writeRecipe(
        tmp,
        "dishes/aquatic/葱油鱼/葱油鱼.md",
        [
          "# 葱油鱼的做法",
          "",
          "## 计算",
          "",
          "- 鳊鱼：550 克",
          "- 老豆腐：400 克",
          "- 桂鱼 = 500g",
          "- 小葱 = 1 根（长度为 30cm）",
          "- 老抽：",
          "",
          "## 操作",
          "",
          "1. 蒸熟。",
          "",
        ].join("\n"),
      );

      const dishes = await importFromTempSource(tmp);

      expect(dishes[0].ingredients).toEqual([
        { name: "鳊鱼", amount: 550, unit: "g", role: "main" },
        { name: "老豆腐", amount: 400, unit: "g", role: "main" },
        { name: "桂鱼", amount: 500, unit: "g", role: "main" },
        { name: "小葱", role: "main" },
        { name: "老抽", role: "main" },
      ]);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("keeps complete HowToCook operation text instead of dropping non-numbered instructions", async () => {
    const tmp = await createTempSource();

    try {
      await writeRecipe(
        tmp,
        "dishes/meat_dish/完整步骤肉/完整步骤肉.md",
        [
          "# 完整步骤肉的做法",
          "",
          "## 计算",
          "",
          "- 牛肉 100g",
          "",
          "## 操作",
          "",
          "先把牛肉冲洗干净，擦干水分。",
          "",
          "1. 牛肉逆纹切片。",
          "- 加入调料抓匀。",
          "> 腌制时间可以按实际情况调整。",
          "2. 热锅大火快炒至变色。",
          "",
        ].join("\n"),
      );

      const dishes = await importFromTempSource(tmp);

      expect(dishes[0].steps).toEqual([
        "先把牛肉冲洗干净，擦干水分。",
        "牛肉逆纹切片。",
        "加入调料抓匀。",
        "腌制时间可以按实际情况调整。",
        "热锅大火快炒至变色。",
      ]);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("imports unsupported ingredient quantities without folding amounts into ingredient names", async () => {
    const tmp = await createTempSource();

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
          "- 大蒜 3 瓣 切片",
          "- 盐 少许",
          "- 糖 适量（按口味）",
          "- 鸡蛋 两个",
          "- 鸡蛋两个",
          "- 水一碗",
          "- 糖一小勺",
          "",
          "## 操作",
          "",
          "1. 煮开。",
          "",
        ].join("\n"),
      );

      const dishes = await importFromTempSource(tmp);

      expect(dishes[0].ingredients).toEqual([
        { name: "大蒜", role: "main" },
        { name: "大蒜", role: "main" },
        { name: "盐", unit: "适量", role: "main" },
        { name: "糖", unit: "适量", role: "main" },
        { name: "鸡蛋", role: "main" },
        { name: "鸡蛋", role: "main" },
        { name: "水", role: "main" },
        { name: "糖", role: "main" },
      ]);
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
