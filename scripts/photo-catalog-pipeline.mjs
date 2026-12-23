import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultManifest = path.join(root, "data", "photography-manifest.json");
const defaultPortfolio = path.join(root, "portfolio.json");
const defaultReview = path.join(root, ".private-photo-index", "review.csv");
const imageExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".tif", ".tiff", ".bmp", ".heic", ".dng", ".cr2", ".cr3", ".nef", ".arw", ".orf", ".raf", ".rw2", ".raw", ".psd", ".psb"]);
const publicFields = new Set(["id", "title", "image", "alt", "category", "medium", "year", "orientation", "aspectRatio", "description", "approvalStatus", "publicationStatus", "featured", "pixelsUrl"]);

function argMap(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith("--")) out._.push(argv[i]);
    else out[argv[i].slice(2)] = argv[i + 1]?.startsWith("--") || argv[i + 1] === undefined ? true : argv[++i];
  }
  return out;
}

function csvCell(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function csvLine(values) {
  return `${values.map(csvCell).join(",")}\r\n`;
}

export async function* readCsv(filePath) {
  const stream = fs.createReadStream(filePath, { encoding: "utf8" });
  let field = "", row = [], quoted = false, headers;
  for await (const chunk of stream) {
    for (let i = 0; i < chunk.length; i += 1) {
      const char = chunk[i];
      if (quoted) {
        if (char === '"' && chunk[i + 1] === '"') { field += '"'; i += 1; }
        else if (char === '"') quoted = false;
        else field += char;
      } else if (char === '"') quoted = true;
      else if (char === ",") { row.push(field); field = ""; }
      else if (char === "\n") {
        row.push(field.replace(/\r$/, "")); field = "";
        if (!headers) headers = row;
        else if (row.some((value) => value !== "")) yield Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""]));
        row = [];
      } else field += char;
    }
  }
  if (field || row.length) {
    row.push(field.replace(/\r$/, ""));
    if (!headers) headers = row;
    else yield Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""]));
  }
}

function normalizeBase(value) {
  return path.basename(String(value || "")).toLowerCase().replace(/[^a-z0-9.]+/g, "-");
}

export function privateRecordId(row) {
  const identity = [row.FullPath, row.SizeBytes, row.ModifiedUtc].map((value) => String(value || "").trim().toLowerCase()).join("|");
  return `photo-${crypto.createHash("sha256").update(identity).digest("hex").slice(0, 20)}`;
}

function isPhoto(row) {
  return imageExtensions.has(String(row.Extension || path.extname(row.FileName || "")).toLowerCase());
}

function isPhotography(work) {
  return /photograph/i.test([work.type, work.medium, work.category].filter(Boolean).join(" "));
}

function safeText(value, field) {
  const text = String(value ?? "").trim();
  if (/(?:^|[\s("'=])[a-z]:[\\/]/i.test(text) || /^\\\\/.test(text) || /file:\/\//i.test(text)) throw new Error(`${field} contains a private filesystem location`);
  return text;
}

export function validatePublicRecord(record) {
  for (const key of Object.keys(record)) if (!publicFields.has(key)) throw new Error(`Unsupported public field: ${key}`);
  for (const [key, value] of Object.entries(record)) if (typeof value === "string") safeText(value, key);
  if (!/^assets\/images\/[a-z0-9_./-]+$/i.test(record.image || "") || record.image.includes("..")) throw new Error("image must be a safe repository asset path under assets/images/");
  if (!record.title || !record.alt || !record.medium || !record.category) throw new Error("title, image, alt, category, and medium are required");
  if (!["approved", "published"].includes(record.approvalStatus)) throw new Error("public records must be approved or published");
  if (!["approved", "published"].includes(record.publicationStatus)) throw new Error("publicationStatus must be approved or published");
  if (record.pixelsUrl && !/^https:\/\/(?:www\.)?(?:pixels\.com|fineartamerica\.com)\//i.test(record.pixelsUrl)) throw new Error("pixelsUrl must be an approved Pixels or Fine Art America URL");
  return record;
}

function publicId(seed) {
  const slug = String(seed || "photograph").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  return slug || `photograph-${crypto.randomUUID().slice(0, 8)}`;
}

export function snapshotItems(portfolio) {
  return (portfolio.works || []).filter(isPhotography).map((work) => validatePublicRecord({
    id: publicId(work.title || work.src),
    title: safeText(work.title, "title"),
    image: String(work.src || work.thumb || "").replaceAll("\\", "/"),
    alt: safeText(work.alt || `${work.title}, ${work.medium || "photography"}, by Robert Marleton.`, "alt"),
    category: safeText(work.category || "Photography", "category"),
    medium: safeText(work.medium || "Photography", "medium"),
    year: work.year || null,
    orientation: work.orientation || null,
    aspectRatio: work.aspectRatio || null,
    description: safeText(work.desc || work.description || "", "description"),
    approvalStatus: "published",
    publicationStatus: "published",
    featured: Boolean(work.featured),
    pixelsUrl: work.printUrl || work.printHref || null
  }));
}

async function writeJson(filePath, value) {
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  await fsp.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function snapshotPublic({ portfolioPath = defaultPortfolio, manifestPath = defaultManifest } = {}) {
  const portfolio = JSON.parse(await fsp.readFile(portfolioPath, "utf8"));
  const items = snapshotItems(portfolio);
  await writeJson(manifestPath, {
    schemaVersion: 1,
    generatedUtc: new Date().toISOString(),
    publicationPolicy: "Only Robert-approved public photography fields. No local paths or private archive metadata.",
    items
  });
  return { published: items.length, manifestPath };
}

function approvalToPublic(row) {
  const status = String(row.status || row.publicationStatus || "").trim().toLowerCase();
  if (!["approved", "published"].includes(status)) return null;
  return validatePublicRecord({
    id: publicId(row.publicId || row.title || row.recordId),
    title: safeText(row.title, "title"),
    image: String(row.publicImagePath || "").replaceAll("\\", "/"),
    alt: safeText(row.alt, "alt"),
    category: safeText(row.category || "Photography", "category"),
    medium: safeText(row.medium || "Photography", "medium"),
    year: row.year || null,
    orientation: row.orientation || null,
    aspectRatio: row.aspectRatio || null,
    description: safeText(row.description || "", "description"),
    approvalStatus: status,
    publicationStatus: status,
    featured: /^(true|yes|1)$/i.test(String(row.featured || "")),
    pixelsUrl: row.pixelsUrl || null
  });
}

export async function reconcileIndex({ indexPath, reviewPath = defaultReview, manifestPath = defaultManifest, approvalsPath } = {}) {
  if (!indexPath) throw new Error("--index is required");
  const duplicateCounts = new Map();
  let indexed = 0;
  for await (const row of readCsv(indexPath)) {
    if (!isPhoto(row)) continue;
    indexed += 1;
    const key = `${normalizeBase(row.FileName)}|${row.SizeBytes || ""}`;
    duplicateCounts.set(key, (duplicateCounts.get(key) || 0) + 1);
  }

  let manifest = { schemaVersion: 1, generatedUtc: new Date().toISOString(), publicationPolicy: "Approved public photography only.", items: [] };
  try { manifest = JSON.parse(await fsp.readFile(manifestPath, "utf8")); } catch (error) { if (error.code !== "ENOENT") throw error; }
  const publicByBase = new Map();
  for (const item of manifest.items || []) publicByBase.set(normalizeBase(item.image), item.id);
  await fsp.mkdir(path.dirname(reviewPath), { recursive: true });
  const approvalTemplatePath = path.join(path.dirname(reviewPath), "approvals.csv");
  try {
    await fsp.access(approvalTemplatePath);
  } catch {
    await fsp.writeFile(approvalTemplatePath, csvLine(["recordId", "status", "publicId", "title", "publicImagePath", "alt", "category", "medium", "year", "orientation", "aspectRatio", "description", "featured", "pixelsUrl"]), "utf8");
  }
  const writer = fs.createWriteStream(reviewPath, { encoding: "utf8" });
  writer.write(csvLine(["recordId", "reviewStatus", "fileName", "fullPath", "extension", "sizeBytes", "modifiedUtc", "duplicateCount", "possiblePublicMatchId", "matchBasis", "missingSource"]));
  const indexedIds = new Set();
  let duplicates = 0, candidates = 0, missing = 0;
  for await (const row of readCsv(indexPath)) {
    if (!isPhoto(row)) continue;
    const recordId = privateRecordId(row), key = `${normalizeBase(row.FileName)}|${row.SizeBytes || ""}`;
    indexedIds.add(recordId);
    const duplicateCount = duplicateCounts.get(key) || 1;
    const possiblePublicMatchId = publicByBase.get(normalizeBase(row.FileName)) || "";
    const missingSource = row.FullPath ? !fs.existsSync(row.FullPath) : true;
    if (duplicateCount > 1) duplicates += 1;
    if (possiblePublicMatchId) candidates += 1;
    if (missingSource) missing += 1;
    writer.write(csvLine([recordId, possiblePublicMatchId ? "candidate" : "private/unreviewed", row.FileName, row.FullPath, row.Extension, row.SizeBytes, row.ModifiedUtc, duplicateCount, possiblePublicMatchId, possiblePublicMatchId ? "filename-only; identity not asserted" : "", missingSource]));
  }
  await new Promise((resolve, reject) => { writer.end(resolve); writer.on("error", reject); });

  let approvedAdded = 0;
  if (approvalsPath) {
    const byId = new Map((manifest.items || []).map((item) => [item.id, item]));
    for await (const row of readCsv(approvalsPath)) {
      const status = String(row.status || row.publicationStatus || "").toLowerCase();
      if (!["approved", "published"].includes(status)) continue;
      if (!indexedIds.has(row.recordId)) throw new Error(`Approval references an unknown recordId: ${row.recordId}`);
      const item = approvalToPublic(row);
      byId.set(item.id, item); approvedAdded += 1;
    }
    manifest = { ...manifest, generatedUtc: new Date().toISOString(), items: [...byId.values()] };
    await writeJson(manifestPath, manifest);
  }

  const summary = { indexed, privateOrUnreviewed: indexed - candidates, candidates, recordsInDuplicateGroups: duplicates, missingSourcesInCurrentEnvironment: missing, approvedAdded, reviewPath, approvalTemplatePath, manifestChanged: Boolean(approvalsPath) };
  await writeJson(path.join(path.dirname(reviewPath), "summary.json"), { ...summary, reviewPath: path.basename(reviewPath) });
  return summary;
}

export function syncPortfolioData(portfolio, manifest) {
  const published = (manifest.items || []).filter((item) => item.publicationStatus === "published").map(validatePublicRecord);
  const works = portfolio.works || [];
  const firstPhoto = works.findIndex(isPhotography), priceById = new Map(works.filter((work) => work.id && work.price).map((work) => [work.id, work.price]));
  const thumbById = new Map(works.filter((work) => work.id && work.thumb && work.thumb !== work.src).map((work) => [work.id, work.thumb]));
  const nonPhotos = works.filter((work) => !isPhotography(work));
  const photoWorks = published.map((item) => ({
    id: item.id, type: "Photography", medium: item.medium, title: item.title, category: item.category, year: item.year,
    collection: item.pixelsUrl ? "Available on Pixels" : "Photography",
    src: item.image, thumb: thumbById.get(item.id) || item.image, printUrl: item.pixelsUrl || undefined, printHref: item.pixelsUrl || undefined,
    printAvailable: Boolean(item.pixelsUrl), originalAvailable: false, inquiryType: item.pixelsUrl ? "prints" : "photography",
    status: item.pixelsUrl ? "Available on Pixels" : "Published", source: item.pixelsUrl ? "pixels" : "approved-photography",
    alt: item.alt, featured: Boolean(item.featured), desc: item.description, ...(priceById.has(item.id) && !item.pixelsUrl ? { price: priceById.get(item.id) } : {})
  }));
  const insertAt = firstPhoto < 0 ? nonPhotos.length : Math.min(firstPhoto, nonPhotos.length);
  nonPhotos.splice(insertAt, 0, ...photoWorks);
  return { ...portfolio, works: nonPhotos };
}

export async function syncPortfolio({ portfolioPath = defaultPortfolio, manifestPath = defaultManifest } = {}) {
  const portfolio = JSON.parse(await fsp.readFile(portfolioPath, "utf8"));
  const manifest = JSON.parse(await fsp.readFile(manifestPath, "utf8"));
  const updated = syncPortfolioData(portfolio, manifest);
  await writeJson(portfolioPath, updated);
  return { published: manifest.items.filter((item) => item.publicationStatus === "published").length, portfolioPath };
}

async function main() {
  const args = argMap(process.argv.slice(2)), command = args._[0];
  if (command === "snapshot") console.log(JSON.stringify(await snapshotPublic({ portfolioPath: args.portfolio, manifestPath: args.manifest }), null, 2));
  else if (command === "reconcile") console.log(JSON.stringify(await reconcileIndex({ indexPath: args.index, reviewPath: args.review, manifestPath: args.manifest, approvalsPath: args.approvals }), null, 2));
  else if (command === "sync") console.log(JSON.stringify(await syncPortfolio({ portfolioPath: args.portfolio, manifestPath: args.manifest }), null, 2));
  else throw new Error("Usage: node scripts/photo-catalog-pipeline.mjs <snapshot|reconcile|sync> [--index file] [--review file] [--approvals file] [--manifest file] [--portfolio file]");
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) main().catch((error) => { console.error(error.message); process.exitCode = 1; });
