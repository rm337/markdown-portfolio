import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";
import { syncPortfolioData, validatePublicRecord } from "./photo-catalog-pipeline.mjs";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const allowedTypes = new Set(["Photography", "Digital Art", "Painting", "Drawing", "Mixed Media", "Other"]);
const supportedRaster = new Set([".jpg", ".jpeg", ".png", ".bmp", ".gif", ".tif", ".tiff"]);

const defaults = {
  databasePath: path.join(repositoryRoot, ".private-photo-index", "dashboard-cache.sqlite"),
  decisionsPath: path.join(repositoryRoot, ".private-photo-index", "decisions.json"),
  draftsPath: path.join(repositoryRoot, ".private-photo-index", "website-drafts.json"),
  publicationsPath: path.join(repositoryRoot, ".private-photo-index", "website-publications.json"),
  previewDirectory: path.join(repositoryRoot, ".private-photo-index", "website-preview"),
  manifestPath: path.join(repositoryRoot, "data", "photography-manifest.json"),
  portfolioPath: path.join(repositoryRoot, "portfolio.json"),
  publicRoot: repositoryRoot,
  photographyDirectory: path.join(repositoryRoot, "assets", "images", "portfolio", "approved-photography"),
  artworkDirectory: path.join(repositoryRoot, "assets", "images", "portfolio", "approved-artwork"),
  skipDiscovery: false
};

function cleanText(value, limit = 1000) {
  const text = String(value ?? "").trim().slice(0, limit);
  if (/(?:^|[\s("'=])[a-z]:[\\/]/i.test(text) || /^\\\\/.test(text) || /file:\/\//i.test(text)) throw new Error("Public fields cannot contain private filesystem paths.");
  return text;
}
function slug(value) { return cleanText(value, 80).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 58) || "untitled"; }
async function readJson(file, fallback) { try { return JSON.parse(await fsp.readFile(file, "utf8")); } catch (error) { if (error.code === "ENOENT") return structuredClone(fallback); throw error; } }
async function writeJson(file, value) { await fsp.mkdir(path.dirname(file), { recursive: true }); const temporary = `${file}.tmp`; await fsp.writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`); await fsp.rename(temporary, file); }
async function hashFile(file) { const hash = crypto.createHash("sha256"); for await (const chunk of fs.createReadStream(file)) hash.update(chunk); return hash.digest("hex"); }

function convertToJpeg(source, target) {
  const script = String.raw`Add-Type -AssemblyName System.Drawing
$sourcePath=$env:INK_SOURCE; $targetPath=$env:INK_TARGET
$image=[System.Drawing.Image]::FromFile($sourcePath)
try {try{$orientation=$image.GetPropertyItem(274).Value[0];switch($orientation){3{$image.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone)};6{$image.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone)};8{$image.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone)}}}catch{};$maximum=2200.0;$scale=[Math]::Min(1.0,[Math]::Min($maximum/$image.Width,$maximum/$image.Height));$width=[Math]::Max(1,[int][Math]::Round($image.Width*$scale));$height=[Math]::Max(1,[int][Math]::Round($image.Height*$scale));$bitmap=New-Object System.Drawing.Bitmap($width,$height,[System.Drawing.Imaging.PixelFormat]::Format24bppRgb);try{$graphics=[System.Drawing.Graphics]::FromImage($bitmap);try{$graphics.Clear([System.Drawing.Color]::White);$graphics.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic;$graphics.DrawImage($image,0,0,$width,$height)}finally{$graphics.Dispose()};$codec=[System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|Where-Object MimeType -eq 'image/jpeg'|Select-Object -First 1;$parameters=New-Object System.Drawing.Imaging.EncoderParameters(1);$parameters.Param[0]=New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality,[long]85);try{$bitmap.Save($targetPath,$codec,$parameters)}finally{$parameters.Dispose()}}finally{$bitmap.Dispose()}}finally{if($null-ne$image){$image.Dispose()}}`;
  const result = spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], { encoding: "utf8", windowsHide: true, timeout: 120000, env: { ...process.env, INK_SOURCE: source, INK_TARGET: target } });
  if (result.status !== 0 || !fs.existsSync(target)) throw new Error((result.stderr || result.stdout || "Preview conversion failed").trim());
}

function config(options) { return { ...defaults, ...options }; }
function recordFor(databasePath, id) { const db = new DatabaseSync(databasePath, { readOnly: true }); try { return db.prepare("SELECT id,kind,filename,full_path,extension,availability,missing,size_bytes,modified_utc,sha256 FROM records WHERE id=?").get(id); } finally { db.close(); } }

export async function getWebsiteDraft(recordId, options = {}) {
  const c = config(options), drafts = await readJson(c.draftsPath, { schemaVersion: 1, items: {} }), publications = await readJson(c.publicationsPath, { schemaVersion: 1, items: {} });
  return { draft: drafts.items[recordId] || null, publication: publications.items[recordId] || null };
}

export async function saveWebsiteDraft(recordId, fields, options = {}) {
  const c = config(options), record = recordFor(c.databasePath, recordId);
  if (!record || record.kind !== "photo") throw new Error("Choose a photo or artwork record first.");
  if (record.availability !== "available" || record.missing || !fs.existsSync(record.full_path)) throw new Error("The source image is currently unavailable.");
  const extension = String(record.extension || path.extname(record.filename)).toLowerCase();
  if (!supportedRaster.has(extension)) throw new Error("This format needs a separate JPG, PNG, or TIFF web export. The original was not changed.");
  const workType = allowedTypes.has(fields.workType) ? fields.workType : "Photography", title = cleanText(fields.title, 180);
  if (!title) throw new Error("Public title is required.");
  const draft = { recordId, title, workType, category: cleanText(fields.category || workType, 120), year: cleanText(fields.year, 20) || null, medium: cleanText(fields.medium || (workType === "Photography" ? "Photography" : workType), 160), description: cleanText(fields.description, 1200), alt: cleanText(fields.alt, 500), featured: Boolean(fields.featured), publishStatus: fields.publishStatus === "ready" ? "ready" : "draft", updatedUtc: new Date().toISOString() };
  if (!draft.alt) throw new Error("Alt text is required.");
  const drafts = await readJson(c.draftsPath, { schemaVersion: 1, items: {} }); drafts.items[recordId] = draft; drafts.updatedUtc = draft.updatedUtc; await writeJson(c.draftsPath, drafts);
  await fsp.mkdir(c.previewDirectory, { recursive: true }); convertToJpeg(record.full_path, path.join(c.previewDirectory, `${recordId}.jpg`));
  return { draft, previewUrl: recordId };
}

export async function publishWebsiteDraft(recordId, options = {}) {
  const c = config(options), record = recordFor(c.databasePath, recordId), drafts = await readJson(c.draftsPath, { schemaVersion: 1, items: {} }), draft = drafts.items[recordId];
  if (!draft || draft.publishStatus !== "ready") throw new Error("Save the website details as Ready to publish before publishing.");
  if (!record || record.availability !== "available" || record.missing || !fs.existsSync(record.full_path)) throw new Error("The source image is currently unavailable.");
  const publications = await readJson(c.publicationsPath, { schemaVersion: 1, items: {} });
  const existingPublication = publications.items[recordId]?.status === "on-website" ? publications.items[recordId] : null;
  const sourceSha256 = record.sha256 || await hashFile(record.full_path);
  const duplicate = Object.entries(publications.items).find(([id, item]) => id !== recordId && item.status === "on-website" && item.sourceSha256 === sourceSha256);
  if (duplicate) throw new Error("An identical image is already on the website.");
  const publicId = existingPublication?.publicId || `${slug(draft.title)}-${crypto.createHash("sha256").update(recordId).digest("hex").slice(0, 8)}`;
  const outputDirectory = draft.workType === "Photography" ? c.photographyDirectory : c.artworkDirectory, output = path.join(outputDirectory, `${publicId}.jpg`), preview = path.join(c.previewDirectory, `${recordId}.jpg`);
  if (existingPublication?.publicImage) { const oldOutput = path.resolve(c.publicRoot, existingPublication.publicImage), allowedOld = [path.resolve(c.photographyDirectory), path.resolve(c.artworkDirectory)].some((base) => oldOutput.startsWith(`${base}${path.sep}`)); if (allowedOld && oldOutput !== path.resolve(output)) await fsp.rm(oldOutput, { force: true }); }
  await fsp.mkdir(outputDirectory, { recursive: true }); if (!fs.existsSync(preview)) convertToJpeg(record.full_path, preview); await fsp.copyFile(preview, output);
  const image = path.relative(c.publicRoot, output).replaceAll("\\", "/"), now = new Date().toISOString();
  let portfolio = await readJson(c.portfolioPath, { works: [] });
  if (existingPublication) {
    if (existingPublication.workType === "Photography") { const oldManifest = await readJson(c.manifestPath, { schemaVersion: 1, items: [] }); oldManifest.items = (oldManifest.items || []).filter((entry) => entry.id !== publicId); portfolio = syncPortfolioData(portfolio, oldManifest); await writeJson(c.manifestPath, oldManifest); }
    else portfolio.works = (portfolio.works || []).filter((work) => work.id !== publicId);
  }
  if (draft.workType === "Photography") {
    const manifest = await readJson(c.manifestPath, { schemaVersion: 1, items: [] }), items = new Map((manifest.items || []).map((item) => [item.id, item]));
    items.set(publicId, validatePublicRecord({ id: publicId, title: draft.title, image, alt: draft.alt, category: draft.category, medium: draft.medium, year: draft.year, orientation: null, aspectRatio: null, description: draft.description, approvalStatus: "published", publicationStatus: "published", featured: draft.featured, pixelsUrl: null }));
    const updatedManifest = { ...manifest, generatedUtc: now, items: [...items.values()] }; portfolio = syncPortfolioData(portfolio, updatedManifest); await writeJson(c.manifestPath, updatedManifest);
  } else {
    portfolio.works = [...(portfolio.works || []), { id: publicId, type: draft.workType === "Digital Art" ? "Digital Artwork" : draft.workType, medium: draft.medium, title: draft.title, category: draft.category, collection: draft.category, year: draft.year, src: image, thumb: image, alt: draft.alt, featured: draft.featured, printAvailable: false, originalAvailable: false, inquiryType: "artwork", status: "Published", source: "dashboard-approved-artwork", desc: draft.description }];
  }
  await writeJson(c.portfolioPath, portfolio);
  publications.items[recordId] = { status: "on-website", publicId, publicImage: image, workType: draft.workType, sourceSha256, publishedUtc: now }; publications.updatedUtc = now; await writeJson(c.publicationsPath, publications);
  const decisions = await readJson(c.decisionsPath, { schemaVersion: 1, items: {} }); decisions.items[recordId] = { ...(decisions.items[recordId] || {}), websiteStatus: "published", updatedUtc: now }; await writeJson(c.decisionsPath, decisions);
  if (!c.skipDiscovery) { const build = spawnSync(process.execPath, [path.join(repositoryRoot, "scripts", "build-discovery-assets.mjs")], { cwd: repositoryRoot, encoding: "utf8", windowsHide: true, timeout: 180000 }); if (build.status !== 0) throw new Error((build.stderr || build.stdout || "Website catalog rebuild failed").trim()); }
  return publications.items[recordId];
}

export async function removeWebsitePublication(recordId, confirmed, options = {}) {
  if (!confirmed) throw new Error("Removal confirmation is required.");
  const c = config(options), publications = await readJson(c.publicationsPath, { schemaVersion: 1, items: {} }), item = publications.items[recordId];
  if (!item || item.status !== "on-website") throw new Error("This record is not currently published by the dashboard.");
  let portfolio = await readJson(c.portfolioPath, { works: [] });
  if (item.workType === "Photography") { const manifest = await readJson(c.manifestPath, { schemaVersion: 1, items: [] }); manifest.items = (manifest.items || []).filter((entry) => entry.id !== item.publicId); manifest.generatedUtc = new Date().toISOString(); await writeJson(c.manifestPath, manifest); portfolio = syncPortfolioData(portfolio, manifest); }
  else portfolio.works = (portfolio.works || []).filter((work) => work.id !== item.publicId);
  await writeJson(c.portfolioPath, portfolio);
  const output = path.resolve(c.publicRoot, item.publicImage), allowed = [path.resolve(c.photographyDirectory), path.resolve(c.artworkDirectory)].some((base) => output.startsWith(`${base}${path.sep}`)); if (allowed) await fsp.rm(output, { force: true });
  item.status = "removed"; item.removedUtc = new Date().toISOString(); publications.updatedUtc = item.removedUtc; await writeJson(c.publicationsPath, publications);
  const decisions = await readJson(c.decisionsPath, { schemaVersion: 1, items: {} }); decisions.items[recordId] = { ...(decisions.items[recordId] || {}), websiteStatus: "not-listed", updatedUtc: item.removedUtc }; await writeJson(c.decisionsPath, decisions);
  if (!c.skipDiscovery) { const build = spawnSync(process.execPath, [path.join(repositoryRoot, "scripts", "build-discovery-assets.mjs")], { cwd: repositoryRoot, encoding: "utf8", windowsHide: true, timeout: 180000 }); if (build.status !== 0) throw new Error((build.stderr || build.stdout || "Website catalog rebuild failed").trim()); }
  return { removed: true, originalUntouched: true };
}

async function selfTest() {
  const temp = await fsp.mkdtemp(path.join(os.tmpdir(), "ink-website-flow-")), source = path.join(temp, "source.png"), duplicateSource = path.join(temp, "duplicate.png"), png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFElEQVR4nGP4z8DAwMDAxMDAwMAAAAwBAQDJ/pLvAAAAAElFTkSuQmCC", "base64");
  await fsp.writeFile(source, png); await fsp.writeFile(duplicateSource, png); const before = await hashFile(source), databasePath = path.join(temp, "cache.sqlite"), db = new DatabaseSync(databasePath); db.exec("CREATE TABLE records(id TEXT PRIMARY KEY,kind TEXT,filename TEXT,full_path TEXT,extension TEXT,availability TEXT,missing INTEGER,size_bytes INTEGER,modified_utc TEXT,sha256 TEXT)"); const insert = db.prepare("INSERT INTO records VALUES(?,?,?,?,?,?,?,?,?,?)"); insert.run("fixture", "photo", "source.png", source, ".png", "available", 0, png.length, new Date().toISOString(), before); insert.run("duplicate", "photo", "duplicate.png", duplicateSource, ".png", "available", 0, png.length, new Date().toISOString(), before); db.close();
  const opts = { databasePath, decisionsPath: path.join(temp, "decisions.json"), draftsPath: path.join(temp, "drafts.json"), publicationsPath: path.join(temp, "publications.json"), previewDirectory: path.join(temp, "private-preview"), manifestPath: path.join(temp, "data", "photography-manifest.json"), portfolioPath: path.join(temp, "portfolio.json"), publicRoot: temp, photographyDirectory: path.join(temp, "assets", "images", "photos"), artworkDirectory: path.join(temp, "assets", "images", "art"), skipDiscovery: true }; await writeJson(opts.decisionsPath, { schemaVersion: 1, items: {} }); await writeJson(opts.manifestPath, { schemaVersion: 1, items: [] }); await writeJson(opts.portfolioPath, { works: [] });
  await saveWebsiteDraft("fixture", { title: "Fixture Photo", workType: "Photography", category: "Photography", medium: "Photography", description: "Fixture description", alt: "Fixture photo alt text", featured: true, publishStatus: "ready" }, opts); const previewPrivate = fs.existsSync(path.join(opts.previewDirectory, "fixture.jpg")) && (await readJson(opts.manifestPath, {})).items.length === 0; const published = await publishWebsiteDraft("fixture", opts); let portfolio = await readJson(opts.portfolioPath, {}); const visible = portfolio.works.some((work) => work.title === "Fixture Photo");
  await saveWebsiteDraft("fixture", { title: "Edited Fixture Photo", workType: "Photography", category: "Photography", medium: "Black and White Photography", description: "Edited description", alt: "Edited fixture alt text", featured: false, publishStatus: "ready" }, opts); await publishWebsiteDraft("fixture", opts); portfolio = await readJson(opts.portfolioPath, {}); const metadataEditable = portfolio.works.some((work) => work.title === "Edited Fixture Photo" && work.medium === "Black and White Photography");
  await saveWebsiteDraft("duplicate", { title: "Duplicate", workType: "Photography", category: "Photography", medium: "Photography", description: "Duplicate", alt: "Duplicate alt", publishStatus: "ready" }, opts); let duplicateBlocked = false; try { await publishWebsiteDraft("duplicate", opts); } catch { duplicateBlocked = true; }
  const removed = await removeWebsitePublication("fixture", true, opts); await saveWebsiteDraft("fixture", { title: "Fixture Artwork", workType: "Digital Art", category: "Digital Art", medium: "Digital Painting", description: "Artwork description", alt: "Fixture artwork alt text", publishStatus: "ready" }, opts); await publishWebsiteDraft("fixture", opts); portfolio = await readJson(opts.portfolioPath, {}); const artworkSupported = portfolio.works.some((work) => work.type === "Digital Artwork" && work.title === "Fixture Artwork"); await removeWebsitePublication("fixture", true, opts); portfolio = await readJson(opts.portfolioPath, {}); const after = await hashFile(source); const assertions = { previewPrivate, explicitPublish: visible && published.status === "on-website", metadataEditable, artworkSupported, duplicateBlocked, removedFromCatalog: removed.removed && !portfolio.works.length, originalUntouched: before === after, noPrivatePathPublic: !JSON.stringify(await readJson(opts.manifestPath, {})).includes(temp) }; if (Object.values(assertions).some((value) => !value)) throw new Error(JSON.stringify(assertions)); console.log(JSON.stringify({ ok: true, ...assertions }, null, 2));
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href && process.argv.includes("--self-test")) selfTest().catch((error) => { console.error(error); process.exitCode = 1; });
