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
  ["condiment", "staple"],
  ["staple", "staple"],
  ["staple_food", "staple"],
  ["semi-finished", "staple"],
  ["dessert", "dessert"],
  ["drink", "drink"],
]);
const cuisineRules = [
  {
    cuisine: "湘菜",
    provinces: ["湖南"],
    patterns: [/湘|湖南|剁椒|血浆鸭|湘祁|农家一碗香|小炒黄牛肉|小炒肉|手撕包菜/],
  },
  {
    cuisine: "川菜",
    provinces: ["四川", "重庆"],
    patterns: [/川|四川|重庆|麻婆|水煮|口水|回锅|鱼香|宫保|担担|钵钵|夫妻肺片|辣子鸡/],
  },
  {
    cuisine: "粤菜",
    provinces: ["广东"],
    patterns: [/粤|广东|广式|白切|豉汁|姜葱|叉烧|煲仔|艇仔|肠粉|双皮奶|啫啫|老火/],
  },
];
const tasteRules = [
  { taste: "麻辣", patterns: [/麻辣|椒麻|麻婆|花椒|藤椒/] },
  { taste: "酸辣", patterns: [/酸辣|酸汤|酸菜|酸爽/] },
  { taste: "香辣", patterns: [/香辣|辣子|剁椒|小米椒|干辣椒|辣椒|辣味|椒香|水煮|口水/] },
  { taste: "微辣", patterns: [/微辣|小辣/] },
  { taste: "清淡", patterns: [/清淡|少油|不辣|清蒸|白灼|清炖|清汤|凉拌|水油焖/] },
  { taste: "甜口", patterns: [/甜|糖|蜜|拔丝|蛋糕|冰淇淋|奶冻|果酱|糖浆|司康|蛋挞|雪媚娘/] },
  { taste: "鲜香", patterns: [/鲜香|鲜美|鲜味|海鲜|虾|鱼|蛏|蟹|汤|菇|鸡汤|排骨|牛腩|炖/] },
  { taste: "家常", patterns: [/家常|日常|快手/] },
];
const methodRules = [
  { method: "炒", patterns: [/炒|爆炒|快炒|煸/] },
  { method: "蒸", patterns: [/蒸/] },
  { method: "煮", patterns: [/煮|汆|焯/] },
  { method: "炖", patterns: [/炖|煲|熬/] },
  { method: "焖", patterns: [/焖|烧/] },
  { method: "煎", patterns: [/煎/] },
  { method: "炸", patterns: [/炸|油炸/] },
  { method: "烤", patterns: [/烤|空气炸锅/] },
  { method: "拌", patterns: [/拌|凉拌/] },
  { method: "卤", patterns: [/卤/] },
];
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
const chineseQuantityUnitSuffixPattern =
  /^(.+?)[一二两三四五六七八九十半几多]+(?:[大小])?(?:汤匙|茶匙|小勺|大勺|公斤|毫升|碗|杯|匙|把|撮|条|朵|节|枚|张|滴|瓶|袋|盒|罐|块|片|瓣|根|斤|克|升|两|个|只|颗|勺|g|ml)$/i;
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

function unique(values) {
  return Array.from(new Set(values));
}

function hasRuleMatch(context, rule) {
  return rule.patterns.some((pattern) => pattern.test(context));
}

function inferCuisineMetadata(markdown, name) {
  const context = `${name}\n${markdown}`;
  const cuisines = [];
  const provinces = [];

  for (const rule of cuisineRules) {
    if (hasRuleMatch(context, rule)) {
      cuisines.push(rule.cuisine);
      provinces.push(...rule.provinces);
    }
  }

  if (cuisines.length === 0) {
    cuisines.push("家常菜");
    provinces.push("全国");
  }

  return {
    cuisines: unique(cuisines),
    provinces: unique(provinces),
  };
}

function inferTastes(markdown, name, category) {
  const context = `${name}\n${markdown}`;
  const tastes = tasteRules.filter((rule) => hasRuleMatch(context, rule)).map((rule) => rule.taste);

  if (tastes.length === 0) {
    if (category === "dessert" || category === "drink") {
      tastes.push("甜口");
    } else if (category === "soup" || category === "vegetable" || category === "breakfast") {
      tastes.push("清淡", "家常");
    } else {
      tastes.push("家常", "鲜香");
    }
  }

  return unique(tastes).slice(0, 4);
}

function inferCookingMethods(markdown, name) {
  const context = `${name}\n${markdown}`;
  return methodRules.filter((rule) => hasRuleMatch(context, rule)).map((rule) => rule.method);
}

function inferCookingMinutes(category, difficulty) {
  const baseMinutes = {
    aquatic: 30,
    breakfast: 12,
    dessert: 45,
    drink: 10,
    meat: 35,
    soup: 35,
    staple: 30,
    vegetable: 15,
  };
  return baseMinutes[category] + Math.max(0, (difficulty ?? 2) - 2) * 5;
}

function inferRecommendation(category, tastes, methods) {
  const isLightCategory = category === "breakfast" || category === "drink" || category === "soup" || category === "vegetable";
  const mealTypes =
    category === "breakfast"
      ? ["breakfast"]
      : category === "dessert" || category === "drink"
        ? ["breakfast", "dinner"]
        : isLightCategory || category === "aquatic"
          ? ["lunch", "dinner"]
          : ["lunch"];
  const spicyTaste = tastes.find((taste) => taste === "麻辣" || taste === "香辣" || taste === "酸辣");
  const hasHeavyMethod = methods.some((method) => method === "炸" || method === "烤" || method === "煎");

  return {
    mealTypes,
    isCurated: false,
    digestionBurden: isLightCategory ? "light" : category === "meat" || hasHeavyMethod ? "heavy" : "medium",
    oilLevel: hasHeavyMethod ? "high" : isLightCategory ? "low" : "medium",
    spiceLevel: spicyTaste ? "hot" : tastes.includes("微辣") ? "mild" : "none",
  };
}

function hasQuantityOrNoteSignal(item) {
  return quantityOrNoteSignals.some((pattern) => pattern.test(item));
}

function stripIngredientNote(item) {
  return item.replace(/[（(].*$/, "").trim();
}

function extractIngredientName(item) {
  const withoutNote = stripIngredientNote(item);

  if (withoutNote.includes(" ")) {
    return withoutNote.split(/\s+/)[0]?.trim() ?? withoutNote;
  }

  const quantitySuffix = withoutNote.match(chineseQuantityUnitSuffixPattern)?.[1]?.trim();
  if (quantitySuffix) {
    return quantitySuffix;
  }

  const numericSuffix = withoutNote.match(/^(.+?)(?:\d+(?:\.\d+)?)(?:\D*)$/)?.[1]?.trim();
  return numericSuffix || withoutNote;
}

function parseIngredientLine(line, relativePath) {
  const trimmed = line.trim();
  let item = trimmed.match(/^[-*]\s+(.+)$/)?.[1]?.trim();
  if (!item) {
    return undefined;
  }

  const assignmentMatch = item.match(/^(.+?)\s*[：:=]\s*(.*)$/);
  if (assignmentMatch) {
    item = `${assignmentMatch[1].trim()} ${assignmentMatch[2].trim()}`.trim();
  }

  const adequateMatch = item.match(/^(.+?)\s*(?:适量|少许|若干|些许|适当)(?:[（(].*)?$/);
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
      return { name: extractIngredientName(item), role: "main" };
    }
    return { name: item, role: "main" };
  }

  const unit = amountUnitMatch[3];
  const normalizedUnit = unitAliases.get(unit);
  if (!normalizedUnit) {
    return { name: extractIngredientName(item), role: "main" };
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
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed || /^!\[[^\]]*]\([^)]+\)$/.test(trimmed)) {
        return undefined;
      }

      return (
        trimmed.match(/^\d+[.)、]\s*(.+)$/)?.[1]?.trim() ??
        trimmed.match(/^[-*]\s+(.+)$/)?.[1]?.trim() ??
        trimmed.match(/^>\s*(.+)$/)?.[1]?.trim() ??
        trimmed
      );
    })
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
  const id = `howtocook-${slugRelativePath(relativePath)}`;
  const { cuisines, provinces } = inferCuisineMetadata(markdown, name);
  const tastes = inferTastes(markdown, name, category);
  const methods = inferCookingMethods(markdown, name);

  return {
    id,
    name,
    category,
    cuisines,
    provinces,
    tastes,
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
      minutes: inferCookingMinutes(category, difficulty),
      ...(difficulty !== undefined ? { difficulty } : {}),
      methods,
    },
    recommendation: inferRecommendation(category, tastes, methods),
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
    if (toPosixPath(relativePath).split("/")[1] === "template") {
      continue;
    }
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
