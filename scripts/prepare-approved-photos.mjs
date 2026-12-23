import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";
import { syncPortfolioData, validatePublicRecord } from "./photo-catalog-pipeline.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const privateRoot = path.join(root, ".private-photo-index");
const supportedRaster = new Set([".jpg", ".jpeg", ".png", ".bmp", ".gif", ".tif", ".tiff"]);

const defaults = {
  decisionsPath: path.join(privateRoot, "decisions.json"),
  databasePath: path.join(privateRoot, "dashboard-cache.sqlite"),
  statePath: path.join(privateRoot, "website-preparation.json"),
  lockPath: path.join(privateRoot, "website-preparation.lock"),
  manifestPath: path.join(root, "data", "photography-manifest.json"),
  portfolioPath: path.join(root, "portfolio.json"),
  publicRoot: root,
  outputDirectory: path.join(root, "assets", "images", "portfolio", "approved-photography")
};

function slugify(value) {
  return String(value || "photograph").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 58) || "photograph";
}

function readableTitle(filename) {
  return path.basename(filename, path.extname(filename)).replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim() || "Untitled Photograph";
}

async function readJson(filePath, fallback) {
  try { return JSON.parse(await fsp.readFile(filePath, "utf8")); }
  catch (error) { if (error.code === "ENOENT") return structuredClone(fallback); throw error; }
}

async function writeJsonAtomic(filePath, value) {
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.tmp`;
  await fsp.writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await fsp.rename(temporary, filePath);
}

async function sha256(filePath) {
  const hash = crypto.createHash("sha256");
  for await (const chunk of fs.createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

function convertToWebJpeg(source, target) {
  const script = String.raw`
Add-Type -AssemblyName System.Drawing
$sourcePath=$env:INKSPIRATIONS_SOURCE_IMAGE; $targetPath=$env:INKSPIRATIONS_TARGET_IMAGE
$image=[System.Drawing.Image]::FromFile($sourcePath)
try {
  $maximum=2200.0
  $scale=[Math]::Min(1.0,[Math]::Min($maximum/$image.Width,$maximum/$image.Height))
  $width=[Math]::Max(1,[int][Math]::Round($image.Width*$scale)); $height=[Math]::Max(1,[int][Math]::Round($image.Height*$scale))
  $bitmap=New-Object System.Drawing.Bitmap($width,$height,[System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  try {
    $graphics=[System.Drawing.Graphics]::FromImage($bitmap)
    try {
      $graphics.Clear([System.Drawing.Color]::White)
      $graphics.CompositingQuality=[System.Drawing.Drawing2D.CompositingQuality]::HighQuality
      $graphics.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $graphics.SmoothingMode=[System.Drawing.Drawing2D.SmoothingMode]::HighQuality
      $graphics.DrawImage($image,0,0,$width,$height)
    } finally { $graphics.Dispose() }
    $codec=[System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg' | Select-Object -First 1
    $parameters=New-Object System.Drawing.Imaging.EncoderParameters(1)
    $parameters.Param[0]=New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality,[long]85)
    try { $bitmap.Save($targetPath,$codec,$parameters) } finally { $parameters.Dispose() }
  } finally { $bitmap.Dispose() }
} finally { if($null -ne $image){ $image.Dispose() } }
`;
  const result = spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], { encoding: "utf8", windowsHide: true, timeout: 120000, env: { ...process.env, INKSPIRATIONS_SOURCE_IMAGE: source, INKSPIRATIONS_TARGET_IMAGE: target } });
  if (result.status !== 0 || !fs.existsSync(target)) throw new Error((result.stderr || result.stdout || "Image conversion failed").trim());
}

function acquireLock(lockPath) {
  try { const handle = fs.openSync(lockPath, "wx"); fs.writeFileSync(handle, String(process.pid)); fs.closeSync(handle); return true; }
  catch (error) { if (error.code === "EEXIST") return false; throw error; }
}

export async function prepareApprovedPhotos(options = {}) {
  const config = { ...defaults, ...options };
  if (!acquireLock(config.lockPath)) return { skipped: true, reason: "preparation-already-running" };
  const now = new Date().toISOString();
  let state = await readJson(config.statePath, { schemaVersion: 1, updatedUtc: null, running: false, lastRun: null, items: {} });
  state.running = true; state.lastStartedUtc = now; state.lastError = null;
  await writeJsonAtomic(config.statePath, state);
  try {
    const decisions = await readJson(config.decisionsPath, { schemaVersion: 1, items: {} });
    const manifest = await readJson(config.manifestPath, { schemaVersion: 1, generatedUtc: now, publicationPolicy: "Only Robert-approved public photography fields. No local paths or private archive metadata.", items: [] });
    const portfolio = await readJson(config.portfolioPath, { works: [] });
    const db = new DatabaseSync(config.databasePath, { readOnly: true });
    const recordQuery = db.prepare("SELECT id,kind,filename,full_path,extension,availability,missing,size_bytes,modified_utc FROM records WHERE id=?");
    const manifestById = new Map((manifest.items || []).map((item) => [item.id, item]));
    const publishedHashes = new Map(Object.entries(state.items || {}).filter(([, item]) => item.status === "on-website" && item.sourceSha256).map(([id, item]) => [item.sourceSha256, id]));
    const prepared = [], offline = [], errors = [], duplicates = [], ignored = [];
    for (const [recordId, decision] of Object.entries(decisions.items || {})) {
      if (decision.status !== "approved" && decision.websiteStatus !== "approved") { ignored.push(recordId); continue; }
      const record = recordQuery.get(recordId);
      if (!record || record.kind !== "photo") { state.items[recordId] = { status: "preparation-error", updatedUtc: now, error: "Approved record is not present in the photo index." }; errors.push(recordId); continue; }
      if (decision.websiteStatus === "published" && state.items[recordId]?.status === "on-website" && Number(state.items[recordId].sourceSize) === Number(record.size_bytes) && state.items[recordId].sourceModifiedUtc === record.modified_utc) continue;
      if (record.availability !== "available" || record.missing || !fs.existsSync(record.full_path)) { state.items[recordId] = { status: "source-offline", updatedUtc: now, error: null }; offline.push(recordId); continue; }
      try {
        const extension = String(record.extension || path.extname(record.filename)).toLowerCase();
        if (!supportedRaster.has(extension)) throw new Error("This source format needs a separate web export; the original and Lightroom catalog were not modified.");
        const sourceSha256 = await sha256(record.full_path), existingRecordId = publishedHashes.get(sourceSha256);
        if (existingRecordId && existingRecordId !== recordId) { state.items[recordId] = { status: "duplicate-blocked", updatedUtc: now, duplicateOf: existingRecordId, sourceSha256 }; duplicates.push(recordId); continue; }
        const title = String(decision.title || readableTitle(record.filename)).trim();
        const publicId = state.items[recordId]?.publicId || `${slugify(title)}-${recordId.slice(-8)}`;
        const fileName = `${publicId}.jpg`, target = path.join(config.outputDirectory, fileName);
        await fsp.mkdir(config.outputDirectory, { recursive: true });
        if (!fs.existsSync(target) || state.items[recordId]?.sourceSha256 !== sourceSha256) convertToWebJpeg(record.full_path, target);
        const relativeImage = path.relative(config.publicRoot, target).replaceAll("\\", "/");
        const medium = decision.colorMode === "black-and-white" ? "Black and White Photography" : "Photography";
        const publicItem = validatePublicRecord({ id: publicId, title, image: relativeImage, alt: `${title}, ${medium.toLowerCase()}, by Robert Marleton.`, category: "Photography", medium, year: null, orientation: null, aspectRatio: null, description: `${title}, a photograph by Robert Marleton.`, approvalStatus: "published", publicationStatus: "published", featured: false, pixelsUrl: decision.pixelsStatus === "published" && /^https:\/\/(?:www\.)?(?:pixels\.com|fineartamerica\.com)\//i.test(decision.pixelsUrl || "") ? decision.pixelsUrl : null });
        manifestById.set(publicId, publicItem);
        state.items[recordId] = { status: "ready-for-website", updatedUtc: now, publicId, publicImage: relativeImage, sourceSha256, sourceSize: Number(record.size_bytes), sourceModifiedUtc: record.modified_utc, error: null };
        prepared.push({ recordId, publicId }); publishedHashes.set(sourceSha256, recordId);
      } catch (error) { state.items[recordId] = { status: "preparation-error", updatedUtc: now, error: String(error.message || error).slice(0, 500) }; errors.push(recordId); }
    }
    db.close();
    if (prepared.length) {
      const updatedManifest = { ...manifest, generatedUtc: now, publicationPolicy: "Only Robert-approved public photography fields. No local paths or private archive metadata.", items: [...manifestById.values()] };
      const updatedPortfolio = syncPortfolioData(portfolio, updatedManifest);
      await writeJsonAtomic(config.manifestPath, updatedManifest);
      await writeJsonAtomic(config.portfolioPath, updatedPortfolio);
      if (!options.skipDiscovery) {
        const build = spawnSync(process.execPath, [path.join(root, "scripts", "build-discovery-assets.mjs")], { cwd: root, encoding: "utf8", windowsHide: true, timeout: 180000 });
        if (build.status !== 0) throw new Error((build.stderr || build.stdout || "Discovery build failed").trim());
      }
      for (const item of prepared) {
        decisions.items[item.recordId] = { ...decisions.items[item.recordId], websiteStatus: "published", preparationStatus: "on-website", publicId: item.publicId, updatedUtc: now };
        state.items[item.recordId] = { ...state.items[item.recordId], status: "on-website", updatedUtc: now };
      }
      await writeJsonAtomic(config.decisionsPath, decisions);
    }
    const summary = { completedUtc: new Date().toISOString(), approvedFound: Object.values(decisions.items || {}).filter((item) => item.status === "approved" || item.websiteStatus === "approved").length, prepared: prepared.length, sourceOffline: offline.length, preparationErrors: errors.length, duplicatesBlocked: duplicates.length, unapprovedIgnored: ignored.length };
    state = { ...state, running: false, updatedUtc: summary.completedUtc, lastRun: summary, lastError: null };
    await writeJsonAtomic(config.statePath, state);
    return summary;
  } catch (error) {
    state.running = false; state.updatedUtc = new Date().toISOString(); state.lastError = String(error.message || error).slice(0, 1000);
    await writeJsonAtomic(config.statePath, state); throw error;
  } finally { try { fs.rmSync(config.lockPath, { force: true }); } catch {} }
}

async function selfTest() {
  const temp = await fsp.mkdtemp(path.join(os.tmpdir(), "inkspirations-approved-")), output = path.join(temp, "assets", "images", "portfolio", "approved-photography");
  const source = path.join(temp, "approved.png"), duplicate = path.join(temp, "duplicate.png"), offline = path.join(temp, "offline.png");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFElEQVR4nGP4z8DAwMDAxMDAwMAAAAwBAQDJ/pLvAAAAAElFTkSuQmCC", "base64");
  await fsp.writeFile(source, png); await fsp.writeFile(duplicate, png);
  const databasePath = path.join(temp, "cache.sqlite"), db = new DatabaseSync(databasePath);
  db.exec("CREATE TABLE records(id TEXT PRIMARY KEY,kind TEXT,filename TEXT,full_path TEXT,extension TEXT,availability TEXT,missing INTEGER,size_bytes INTEGER,modified_utc TEXT)");
  const insert = db.prepare("INSERT INTO records VALUES(?,?,?,?,?,?,?,?,?)"), sourceStat = fs.statSync(source), duplicateStat = fs.statSync(duplicate);
  insert.run("approved-one", "photo", "approved.png", source, ".png", "available", 0, sourceStat.size, sourceStat.mtime.toISOString()); insert.run("duplicate-one", "photo", "duplicate.png", duplicate, ".png", "available", 0, duplicateStat.size, duplicateStat.mtime.toISOString()); insert.run("offline-one", "photo", "offline.png", offline, ".png", "drive-offline", 1, 0, ""); insert.run("unapproved-one", "photo", "private.png", source, ".png", "available", 0, sourceStat.size, sourceStat.mtime.toISOString()); db.close();
  const decisionsPath = path.join(temp, "decisions.json"), statePath = path.join(temp, "state.json"), manifestPath = path.join(temp, "data", "photography-manifest.json"), portfolioPath = path.join(temp, "portfolio.json");
  await writeJsonAtomic(decisionsPath, { schemaVersion: 1, items: { "approved-one": { status: "approved", title: "Approved Test", colorMode: "color", websiteStatus: "not-listed" }, "duplicate-one": { status: "approved", title: "Duplicate Test" }, "offline-one": { status: "approved", title: "Offline Test" }, "unapproved-one": { status: "unreviewed", title: "Private Test" } } });
  await writeJsonAtomic(manifestPath, { schemaVersion: 1, items: [] }); await writeJsonAtomic(portfolioPath, { works: [] });
  const result = await prepareApprovedPhotos({ decisionsPath, databasePath, statePath, lockPath: path.join(temp, "lock"), manifestPath, portfolioPath, publicRoot: temp, outputDirectory: output, skipDiscovery: true });
  const manifest = await readJson(manifestPath, {}), decisions = await readJson(decisionsPath, {}), state = await readJson(statePath, {});
  const assertions = { approvedPublished: result.prepared === 1 && manifest.items.length === 1, derivativeCreated: fs.existsSync(path.join(output, manifest.items[0].image.split("/").at(-1))), duplicateBlocked: result.duplicatesBlocked === 1, offlinePreserved: result.sourceOffline === 1 && state.items["offline-one"].status === "source-offline", unapprovedBlocked: !state.items["unapproved-one"] && result.unapprovedIgnored === 1, decisionReflected: decisions.items["approved-one"].websiteStatus === "published", privatePathsExcluded: !JSON.stringify(manifest).includes(temp) };
  if (Object.values(assertions).some((value) => !value)) throw new Error(`Approved-photo self-test failed: ${JSON.stringify(assertions)}`);
  console.log(JSON.stringify({ ok: true, ...assertions }, null, 2));
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  (process.argv.includes("--self-test") ? selfTest() : prepareApprovedPhotos()).then((result) => { if (result) console.log(JSON.stringify(result, null, 2)); }).catch((error) => { console.error(error.message); process.exitCode = 1; });
}
