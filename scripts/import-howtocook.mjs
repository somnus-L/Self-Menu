import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const usage = "Usage: npm run import:howtocook -- --source <dir> [--output <file>]";
const defaultOutput = "src/data/dishes.generated.json";
const allMonths = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const categoryMap = new Map([
  ["meat_dish", "meat"],
  ["vegetable_dish", "vegetable"],
  ["aquatic", "aquatic"],
  ["soup", "soup"],
  ["breakfast", "breakfast"],
  ["staple", "staple"],
  ["dessert", "dessert"],
  ["drink", "drink"],
]);
const unitAliases = new Map([
  ["g", "g"],
  ["克", "g"],
  ["ml", "ml"],
  ["毫升", "ml"],
  ["个", "个"],
  ["只", "只"],
  ["颗", "颗"],
  ["勺", "勺"],
]);
const knownUnsupportedUnits = new Set(["瓣", "根", "片", "块", "斤", "公斤"]);
const chineseQuantityUnitPattern =
  /[一二两三四五六七八九十半几多]+(?:[大小])?(?:汤匙|茶匙|小勺|大勺|公斤|毫升|碗|杯|匙|把|撮|条|朵|节|枚|张|滴|瓶|袋|盒|罐|块|片|瓣|根|斤|克|升|两|个|只|颗|勺|g|ml)/i;
const quantityOrNoteSignals = [/\d/, /\s/, chineseQuantityUnitPattern, /少许/, /适量/, /按口味/, /若干/, /些许/, /适当/, /[（(][^）)]*[）)]/];

function parseArgs(argv) {
  const args = { output: defaultOutput };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--source") {
      args.source = argv[index + 1];
      index += 1;
    } else if (arg === "--output") {
      args.output = argv[index + 1];
      index += 1;
    } else if (arg === "--help" || arg === "-h") {
      args.help = true;
    }
  }

  return args;
}

async function collectMarkdownFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        return collectMarkdownFiles(entryPath);
      }
      return entry.isFile() && entry.name.endsWith(".md") ? [entryPath] : [];
    }),
  );

  return files.flat().sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));
}

function toPosixPath(value) {
  return value.split(path.sep).join("/");
}

function slugRelativePath(relativePath) {
  return toPosixPath(relativePath)
    .replace(/\.md$/i, "")
    .normalize("NFKC")
    .replace(/\//g, "-")
    .replace(/\s+/g, "-")
    .replace(/[^0-9A-Za-z_\-\u3400-\u9FFF]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function getSectionLines(markdown, heading) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  if (start === -1) {
    return [];
  }

  const section = [];
  for (const line of lines.slice(start + 1)) {
    if (/^##\s+/.test(line.trim())) {
      break;
    }
    section.push(line);
  }
  return section;
}

function parseName(markdown, fallbackName) {
  const title = markdown.match(/^#\s+(.+?)\s*$/m)?.[1]?.trim();
  return (title ? title.replace(/的做法$/, "") : fallbackName).trim();
}

function parseDifficulty(markdown) {
  const raw = markdown.match(/预估烹饪难度[:：]\s*([★☆]+)/)?.[1];
  const difficulty = raw ? [...raw].filter((char) => char === "★").length : undefined;
  return difficulty >= 1 && difficulty <= 5 ? difficulty : undefined;
}

function parseCalories(markdown) {
  const raw = markdown.match(/预估卡路里[:：]\s*(\d+(?:\.\d+)?)\s*大卡/)?.[1];
  return raw === undefined ? undefined : Number(raw);
}

function hasQuantityOrNoteSignal(item) {
  return quantityOrNoteSignals.some((pattern) => pattern.test(item));
}

function parseIngredientLine(line, relativePath) {
  const trimmed = line.trim();
  const item = trimmed.match(/^[-*]\s+(.+)$/)?.[1]?.trim();
  if (!item) {
    return undefined;
  }

  const adequateMatch = item.match(/^(.+?)\s+适量$/);
  if (adequateMatch) {
    return {
      name: adequateMatch[1].trim(),
      unit: "适量",
      role: "main",
    };
  }

  const amountUnitMatch = item.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(\S+)$/);
  if (!amountUnitMatch) {
    if (hasQuantityOrNoteSignal(item)) {
      throw new Error(`Unsupported ingredient quantity in ${toPosixPath(relativePath)}: ${trimmed}`);
    }
    return { name: item, role: "main" };
  }

  const unit = amountUnitMatch[3];
  const normalizedUnit = unitAliases.get(unit);
  if (!normalizedUnit) {
    const recognizedSuffix = knownUnsupportedUnits.has(unit) ? unit : `unknown unit ${unit}`;
    throw new Error(`Unsupported ingredient unit in ${toPosixPath(relativePath)}: ${trimmed} (${recognizedSuffix})`);
  }

  return {
    name: amountUnitMatch[1].trim(),
    amount: Number(amountUnitMatch[2]),
    unit: normalizedUnit,
    role: "main",
  };
}

function parseIngredients(markdown, relativePath) {
  return getSectionLines(markdown, "计算")
    .map((line) => parseIngredientLine(line, relativePath))
    .filter(Boolean);
}

function parseSteps(markdown) {
  return getSectionLines(markdown, "操作")
    .map((line) => line.trim().match(/^\d+[.)、]\s*(.+)$/)?.[1]?.trim())
    .filter(Boolean);
}

function parseCategory(relativePath) {
  const parts = toPosixPath(relativePath).split("/");
  const category = categoryMap.get(parts[1]);
  if (!category) {
    throw new Error(`Unsupported HowToCook category in ${relativePath}`);
  }
  return category;
}

function buildDish(markdown, relativePath) {
  const name = parseName(markdown, path.basename(relativePath, ".md"));
  const category = parseCategory(relativePath);
  const totalKcal = parseCalories(markdown);
  const difficulty = parseDifficulty(markdown);

  return {
    id: `howtocook-${slugRelativePath(relativePath)}`,
    name,
    category,
    cuisines: [],
    provinces: [],
    tastes: [],
    seasons: allMonths,
    source: {
      type: "howtocook",
      path: toPosixPath(relativePath),
    },
    serving: {
      basePeople: 2.5,
      portionLabel: "2-3人份",
    },
    ingredients: parseIngredients(markdown, relativePath),
    ...(totalKcal !== undefined
      ? {
          estimatedCalories: {
            totalKcal,
            source: "recipe",
            confidence: "medium",
          },
        }
      : {}),
    cooking: {
      ...(difficulty !== undefined ? { difficulty } : {}),
      methods: [],
    },
    recommendation: {
      mealTypes: category === "breakfast" ? ["breakfast"] : ["lunch"],
      isCurated: false,
      digestionBurden: "medium",
      oilLevel: "medium",
      spiceLevel: "medium",
    },
    steps: parseSteps(markdown),
  };
}

function assertUniqueDishIds(dishes) {
  const seen = new Map();

  for (const dish of dishes) {
    const existingPath = seen.get(dish.id);
    if (existingPath) {
      throw new Error(`Duplicate HowToCook id ${dish.id}: ${existingPath} and ${dish.source.path}`);
    }
    seen.set(dish.id, dish.source.path);
  }
}

async function importHowToCook(sourceRoot, outputFile) {
  const dishesRoot = path.join(sourceRoot, "dishes");
  const files = await collectMarkdownFiles(dishesRoot);
  const dishes = [];

  for (const file of files) {
    const markdown = await readFile(file, "utf8");
    const relativePath = path.relative(sourceRoot, file);
    dishes.push(buildDish(markdown, relativePath));
  }
  assertUniqueDishIds(dishes);

  await mkdir(path.dirname(outputFile), { recursive: true });
  await writeFile(outputFile, `${JSON.stringify(dishes, null, 2)}\n`, "utf8");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage);
    return;
  }
  if (!args.source) {
    console.error(usage);
    process.exitCode = 1;
    return;
  }

  try {
    await importHowToCook(path.resolve(args.source), path.resolve(args.output));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

await main();
