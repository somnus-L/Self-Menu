import { access, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const usage =
  "Usage: npm run generate:dish-images -- --dishes <generated.json> [--custom <custom.json>] [--output <public-dir>] [--clean]";
const defaultDishesFile = "src/data/dishes.generated.json";
const defaultCustomFile = "src/data/custom-dishes.json";
const defaultOutputDir = "public/dish-images";
const imageExtensions = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const categoryColors = {
  aquatic: ["#dff3ff", "#2c7da0", "#f57f59"],
  breakfast: ["#fff1c7", "#df7b2f", "#5e8c61"],
  dessert: ["#ffe2ee", "#c6538c", "#7c4dff"],
  drink: ["#dcfce7", "#15803d", "#0f766e"],
  meat: ["#ffe1d6", "#d9480f", "#7f1d1d"],
  soup: ["#fff7d6", "#b7791f", "#2563eb"],
  staple: ["#efe7da", "#8a5a28", "#b45309"],
  vegetable: ["#e2f7d8", "#2f7d32", "#f97316"],
};
const categoryLabels = {
  aquatic: "水产",
  breakfast: "早餐",
  dessert: "甜品",
  drink: "饮品",
  meat: "荤菜",
  soup: "汤羹",
  staple: "主食",
  vegetable: "素菜",
};

function parseArgs(argv) {
  const args = {
    custom: defaultCustomFile,
    dishes: defaultDishesFile,
    output: defaultOutputDir,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--dishes") {
      args.dishes = argv[index + 1];
      index += 1;
    } else if (arg === "--custom") {
      args.custom = argv[index + 1];
      index += 1;
    } else if (arg === "--output") {
      args.output = argv[index + 1];
      index += 1;
    } else if (arg === "--source") {
      args.source = argv[index + 1];
      index += 1;
    } else if (arg === "--remote-media-base") {
      args.remoteMediaBase = argv[index + 1];
      index += 1;
    } else if (arg === "--download-timeout-ms") {
      args.downloadTimeoutMs = Number.parseInt(argv[index + 1], 10);
      index += 1;
    } else if (arg === "--download-retries") {
      args.downloadRetries = Number.parseInt(argv[index + 1], 10);
      index += 1;
    } else if (arg === "--clean") {
      args.clean = true;
    } else if (arg === "--help" || arg === "-h") {
      args.help = true;
    }
  }

  return args;
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function toPosixPath(value) {
  return value.split(path.sep).join("/");
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function splitTitle(value) {
  const chars = [...value];
  if (chars.length <= 8) {
    return [value];
  }

  return [chars.slice(0, 8).join(""), chars.slice(8, 16).join("")];
}

function svgForDish(dish) {
  const [background, primary, accent] = categoryColors[dish.category] ?? categoryColors.staple;
  const titleLines = splitTitle(dish.name);
  const label = categoryLabels[dish.category] ?? "菜品";
  const tastes = dish.tastes.slice(0, 2).join(" / ") || "家常";
  const mainIngredient = dish.ingredients[0]?.name ?? label;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640" role="img" aria-label="${escapeXml(
    dish.name,
  )}">
  <defs>
    <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="${background}"/>
      <stop offset="1" stop-color="#fffaf1"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="#6b4f32" flood-opacity="0.16"/>
    </filter>
  </defs>
  <rect width="960" height="640" fill="url(#bg)"/>
  <circle cx="804" cy="116" r="86" fill="${accent}" opacity="0.18"/>
  <circle cx="112" cy="536" r="92" fill="${primary}" opacity="0.12"/>
  <g filter="url(#shadow)">
    <ellipse cx="480" cy="366" rx="250" ry="118" fill="#fffdf8"/>
    <ellipse cx="480" cy="350" rx="208" ry="88" fill="${background}"/>
    <path d="M318 344c70-74 250-78 326 0-64 54-254 59-326 0z" fill="${primary}" opacity="0.88"/>
    <path d="M360 334c44-32 194-35 244 0-62 24-178 26-244 0z" fill="${accent}" opacity="0.72"/>
    <circle cx="414" cy="330" r="18" fill="#fff7d6" opacity="0.9"/>
    <circle cx="534" cy="326" r="15" fill="#ffffff" opacity="0.75"/>
    <circle cx="598" cy="348" r="12" fill="#ffe8a3" opacity="0.9"/>
  </g>
  <text x="64" y="92" font-family="Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="34" font-weight="700" fill="${primary}">${escapeXml(
    label,
  )}</text>
  <text x="64" y="514" font-family="Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="24" font-weight="700" fill="#6b4f32">${escapeXml(
    tastes,
  )}</text>
  <text x="64" y="556" font-family="Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="22" fill="#7c6a56">${escapeXml(
    mainIngredient,
  )}</text>
  ${titleLines
    .map(
      (line, index) =>
        `<text x="64" y="${172 + index * 76}" font-family="Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="66" font-weight="800" fill="#2f261d">${escapeXml(
          line,
        )}</text>`,
    )
    .join("\n  ")}
</svg>
`;
}

async function collectImageFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        return collectImageFiles(entryPath);
      }

      return entry.isFile() && imageExtensions.has(path.extname(entry.name).toLowerCase()) ? [entryPath] : [];
    }),
  );

  return nested.flat().sort((first, second) => first.localeCompare(second, "zh-Hans-CN"));
}

function isGeneratedImageFile(filename) {
  return filename.includes(".image2.") && imageExtensions.has(path.extname(filename).toLowerCase());
}

async function existingGeneratedImage(dishId, outputDir) {
  const entries = await readdir(outputDir, { withFileTypes: true }).catch(() => []);
  const prefix = `${dishId}.image2.`;
  const generatedImage = entries
    .filter((entry) => entry.isFile() && entry.name.startsWith(prefix) && isGeneratedImageFile(entry.name))
    .map((entry) => entry.name)
    .sort((first, second) => first.localeCompare(second, "zh-Hans-CN"))[0];

  return generatedImage;
}

function isGitLfsPointerBuffer(buffer) {
  return buffer.subarray(0, 80).toString("utf8").startsWith("version https://git-lfs.github.com/spec/v1");
}

async function isGitLfsPointer(filePath) {
  return isGitLfsPointerBuffer(await readFile(filePath));
}

function imageExtensionFromBuffer(buffer) {
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return ".jpg";
  }
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return ".png";
  }
  if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") {
    return ".webp";
  }
  return undefined;
}

function remoteImageUrl(sourceRoot, imagePath, remoteMediaBase) {
  const relativePath = toPosixPath(path.relative(sourceRoot, imagePath));
  const encodedPath = relativePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  return `${remoteMediaBase.replace(/\/$/, "")}/${encodedPath}`;
}

async function firstImageCandidate(imagePaths, sourceRoot, remoteMediaBase) {
  const lfsPointerPaths = [];

  for (const imagePath of imagePaths) {
    if (!(await isGitLfsPointer(imagePath))) {
      return { kind: "local", path: imagePath };
    }
    lfsPointerPaths.push(imagePath);
  }

  if (!sourceRoot || !remoteMediaBase) {
    return undefined;
  }

  const remotePath = lfsPointerPaths[0];
  return remotePath
    ? {
        extension: path.extname(remotePath).toLowerCase(),
        kind: "remote",
        url: remoteImageUrl(sourceRoot, remotePath, remoteMediaBase),
      }
    : undefined;
}

function markdownImageLinks(markdown) {
  return Array.from(markdown.matchAll(/!\[[^\]]*]\(([^)]+)\)/g))
    .map((match) => match[1].trim().replace(/^<|>$/g, ""))
    .filter((link) => link && !/^https?:\/\//i.test(link))
    .map((link) => link.replace(/#.*/, ""));
}

async function findSourceImage(dish, sourceRoot, remoteMediaBase) {
  if (!sourceRoot || !dish.source?.path) {
    return undefined;
  }

  const markdownPath = path.join(sourceRoot, dish.source.path);
  if (!(await fileExists(markdownPath))) {
    return undefined;
  }

  const markdown = await readFile(markdownPath, "utf8");
  const markdownDir = path.dirname(markdownPath);
  const markdownImages = [];
  for (const link of markdownImageLinks(markdown)) {
    const imagePath = path.resolve(markdownDir, decodeURIComponent(link));
    if (imageExtensions.has(path.extname(imagePath).toLowerCase()) && (await fileExists(imagePath))) {
      markdownImages.push(imagePath);
    }
  }
  const markdownImage = await firstImageCandidate(markdownImages, sourceRoot, remoteMediaBase);
  if (markdownImage) {
    return markdownImage;
  }

  const recipeFolderName = path.basename(markdownDir);
  const markdownName = path.basename(markdownPath, ".md");
  if (recipeFolderName !== markdownName) {
    return undefined;
  }

  const localImages = await collectImageFiles(markdownDir);
  return firstImageCandidate(localImages, sourceRoot, remoteMediaBase);
}

async function copyLocalImage(sourceImage, dishId, outputDir) {
  const buffer = await readFile(sourceImage.path);
  const extension = imageExtensionFromBuffer(buffer) ?? path.extname(sourceImage.path).toLowerCase();
  const filename = `${dishId}${extension}`;
  await writeFile(path.join(outputDir, filename), buffer);
  return filename;
}

async function fetchRemoteImageBuffer(url, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      return undefined;
    }

    return Buffer.from(await response.arrayBuffer());
  } catch {
    return undefined;
  } finally {
    clearTimeout(timeout);
  }
}

async function downloadRemoteImage(sourceImage, dishId, outputDir, timeoutMs, retries) {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const buffer = await fetchRemoteImageBuffer(sourceImage.url, timeoutMs);
    if (!buffer) {
      continue;
    }

    const extension = imageExtensionFromBuffer(buffer);
    if (isGitLfsPointerBuffer(buffer) || !extension) {
      continue;
    }

    const filename = `${dishId}${extension}`;
    await writeFile(path.join(outputDir, filename), buffer);
    return filename;
  }

  return undefined;
}

async function ensureDishImage(dish, outputDir) {
  const filename = await existingGeneratedImage(dish.id, outputDir);
  if (filename) {
    dish.image = `/dish-images/${filename}`;
    return "existingGenerated";
  }

  if (typeof dish.image === "string" && dish.image.startsWith("/dish-images/")) {
    delete dish.image;
  }

  return "missing";
}

async function updateDishFile(filePath, outputDir) {
  const dishes = JSON.parse(await readFile(filePath, "utf8"));
  const counts = { existingGenerated: 0, missing: 0 };

  for (const dish of dishes) {
    const result = await ensureDishImage(dish, outputDir);
    counts[result] += 1;
  }

  await writeFile(filePath, `${JSON.stringify(dishes, null, 2)}\n`, "utf8");
  return { counts, dishes: dishes.length };
}

async function cleanOutputDir(outputDir) {
  if (path.basename(outputDir) !== "dish-images") {
    throw new Error(`Refusing to clean unexpected image output directory: ${outputDir}`);
  }

  const entries = await readdir(outputDir, { withFileTypes: true }).catch(() => []);
  await Promise.all(
    entries
      .filter((entry) => !entry.isFile() || !isGeneratedImageFile(entry.name))
      .map((entry) => rm(path.join(outputDir, entry.name), { recursive: true, force: true })),
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage);
    return;
  }

  const outputDir = path.resolve(args.output);
  await mkdir(outputDir, { recursive: true });
  if (args.clean) {
    await cleanOutputDir(outputDir);
  }

  const results = [];
  for (const filePath of [args.dishes, args.custom].filter(Boolean)) {
    const absoluteFilePath = path.resolve(filePath);
    if (!(await fileExists(absoluteFilePath))) {
      continue;
    }

    const result = await updateDishFile(absoluteFilePath, outputDir);
    results.push(`${toPosixPath(path.relative(process.cwd(), absoluteFilePath))}: ${result.dishes} dishes, ${result.counts.existingGenerated} generated images, ${result.counts.missing} missing images`);
  }

  console.log(results.join("\n"));
}

await main();
