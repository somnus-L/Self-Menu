import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Dish } from "../../src/core/types";

const execFileAsync = promisify(execFile);
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function testDish(id: string): Dish {
  return {
    id,
    name: id,
    category: "meat",
    cuisines: ["家常菜"],
    provinces: ["全国"],
    tastes: ["家常"],
    seasons: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    source: { type: "custom" },
    serving: { basePeople: 2, portionLabel: "2人份" },
    ingredients: [{ name: "牛肉", role: "main" }],
    cooking: { methods: ["炒"] },
    recommendation: {
      mealTypes: ["lunch"],
      isCurated: true,
      digestionBurden: "medium",
      oilLevel: "medium",
      spiceLevel: "none",
    },
    image: `/dish-images/${id}.jpg`,
  };
}

async function runGenerator(args: string[]) {
  return execFileAsync("node", ["scripts/generate-dish-images.mjs", ...args], {
    cwd: repoRoot,
  });
}

describe("generate-dish-images", () => {
  it("keeps existing generated images and does not recreate downloaded fallbacks", async () => {
    const tmp = await mkdtemp(join(tmpdir(), "self-menu-images-"));
    const outputDir = join(tmp, "dish-images");
    const dishesFile = join(tmp, "dishes.json");
    const missingCustomFile = join(tmp, "missing-custom.json");

    try {
      await mkdir(outputDir, { recursive: true });
      await writeFile(join(outputDir, "first.image2.png"), "generated", "utf8");
      await writeFile(join(outputDir, "first.jpg"), "downloaded", "utf8");
      await writeFile(join(outputDir, "legacy.svg"), "fallback", "utf8");
      await writeFile(dishesFile, JSON.stringify([testDish("first"), testDish("second")], null, 2), "utf8");

      await runGenerator(["--dishes", dishesFile, "--custom", missingCustomFile, "--output", outputDir, "--clean"]);

      const imageFiles = await readdir(outputDir);
      const dishes = JSON.parse(await readFile(dishesFile, "utf8")) as Dish[];

      expect(imageFiles).toEqual(["first.image2.png"]);
      expect(dishes[0].image).toBe("/dish-images/first.image2.png");
      expect(dishes[1].image).toBeUndefined();
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });
});
