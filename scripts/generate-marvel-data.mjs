import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = join(root, "all_marvels.txt");
const outputPath = join(root, "app", "_lib", "marvels.json");

const CATEGORY_KINDS = {
  "MCU Movies": "movie",
  "MCU Live-Action Series": "series",
  "MCU Animation and Specials": "special",
  Sony: "mixed",
  "20th Century Fox": "mixed",
  "Other Live-Action Movies": "movie",
  "Other Live-Action Series": "series",
  "TV Movies and Pilots": "special",
  "ABC, Netflix, Hulu and Freeform": "series",
  "Animated Series": "series",
  "Animated Movies and Specials": "special",
  "Animated Shorts": "special",
  "MCU and Fox Extras": "special",
  "LEGO Marvel": "special",
  "Marvel Anime Series": "series",
  "Other Animation": "mixed",
  "Announced for 2027–2028": "upcoming",
};

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const raw = readFileSync(sourcePath, "utf8").replace(/^\uFEFF/, "");
const lines = raw.split(/\r?\n/);

const [datePart, authorPart] = (lines[1] ?? "").split("·").map((part) => part.trim());
const title = (lines[0] ?? "Marvel Master List").trim();
const date = datePart || "Dec 3, 2026";
const author = (authorPart || "@Prabal Bhandary").replace(/^@/, "");

const categories = [];
const seenSlugs = new Set();
let current = null;

for (const rawLine of lines.slice(2)) {
  const line = rawLine.trim();
  if (!line) continue;

  const itemMatch = line.match(/^(\d+)\.\s+(.+)$/);
  if (!itemMatch) {
    const name = line;
    let slug = slugify(name);
    let suffix = 2;
    while (seenSlugs.has(slug)) {
      slug = `${slugify(name)}-${suffix++}`;
    }
    seenSlugs.add(slug);

    current = {
      id: slug,
      name,
      kind: CATEGORY_KINDS[name] ?? "mixed",
      items: [],
    };
    categories.push(current);
    continue;
  }

  if (!current) {
    throw new Error(`Found an item before a category: ${line}`);
  }

  const order = Number(itemMatch[1]);
  const rest = itemMatch[2].trim();
  const yearMatch = rest.match(/\(([^()]*)\)\s*$/);
  if (!yearMatch) {
    throw new Error(`Could not find a year for: ${line}`);
  }

  const inside = yearMatch[1].trim();
  const itemTitle = rest.slice(0, yearMatch.index).trim();
  const upcoming = /upcoming/i.test(inside);
  const years = inside.replace(/,\s*upcoming/i, "").trim();
  const year = Number.parseInt(years, 10);

  current.items.push({
    id: `${current.id}-${String(order).padStart(3, "0")}`,
    title: itemTitle,
    years,
    year: Number.isNaN(year) ? null : year,
    upcoming: upcoming || current.kind === "upcoming",
    ongoing: /–\s*$/.test(years),
    order,
  });
}

const total = categories.reduce((sum, category) => sum + category.items.length, 0);
const upcoming = categories.reduce(
  (sum, category) => sum + category.items.filter((item) => item.upcoming).length,
  0,
);

const output = {
  meta: {
    title,
    date,
    author,
    total,
    upcoming,
    categories: categories.length,
    source: "all_marvels.txt",
  },
  categories,
};

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");

console.log(
  `Wrote ${total} titles across ${categories.length} categories to ${outputPath}`,
);
