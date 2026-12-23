import test from "node:test";
import assert from "node:assert/strict";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { reconcileIndex, snapshotItems, syncPortfolioData, validatePublicRecord } from "../scripts/photo-catalog-pipeline.mjs";

const publicItem = {
  id: "published-photo", title: "Published Photo", image: "assets/images/portfolio/published.jpg",
  alt: "Published Photo by Robert Marleton.", category: "Photography", medium: "Black and White Photography",
  year: null, orientation: null, aspectRatio: null, description: "Public description.",
  approvalStatus: "published", publicationStatus: "published", featured: false, pixelsUrl: null
};

test("public records reject private paths and unapproved states", () => {
  assert.throws(() => validatePublicRecord({ ...publicItem, description: "C:\\Users\\name\\photo.jpg" }), /private filesystem/);
  assert.throws(() => validatePublicRecord({ ...publicItem, publicationStatus: "private" }), /publicationStatus/);
});

test("snapshot includes published photography but not artwork", () => {
  const items = snapshotItems({ works: [
    { type: "Photography", title: "Photo", src: "assets/images/photo.jpg", category: "Photography", medium: "Photography", desc: "A photo." },
    { type: "Artwork", title: "Art", src: "assets/images/art.jpg", category: "Artwork", medium: "Ink" }
  ] });
  assert.equal(items.length, 1);
  assert.equal(items[0].publicationStatus, "published");
});

test("portfolio sync includes only published manifest records", () => {
  const result = syncPortfolioData({ works: [{ type: "Artwork", title: "Keep" }, { type: "Photography", title: "Old", medium: "Photography" }] }, { items: [publicItem, { ...publicItem, id: "approved", title: "Approved Only", publicationStatus: "approved", approvalStatus: "approved" }] });
  assert.deepEqual(result.works.map((work) => work.title), ["Keep", "Published Photo"]);
});

test("reconciliation defaults unknown images to private and blocks path leakage into public manifest", async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "photo-pipeline-"));
  const indexPath = path.join(dir, "index.csv"), reviewPath = path.join(dir, "review.csv"), manifestPath = path.join(dir, "manifest.json");
  await fsp.writeFile(indexPath, 'FileName,Extension,FullPath,SizeBytes,ModifiedUtc\r\n"private.jpg",".jpg","C:\\Private\\private.jpg","123","2026-01-01"\r\n');
  await fsp.writeFile(manifestPath, `${JSON.stringify({ schemaVersion: 1, items: [publicItem] })}\n`);
  const summary = await reconcileIndex({ indexPath, reviewPath, manifestPath });
  const review = await fsp.readFile(reviewPath, "utf8");
  const manifest = await fsp.readFile(manifestPath, "utf8");
  assert.equal(summary.privateOrUnreviewed, 1);
  assert.equal(summary.missingSourcesInCurrentEnvironment, 1);
  assert.match(review, /private\/unreviewed/);
  assert.doesNotMatch(manifest, /C:\\Private/);
});

test("malformed approval fields cannot enter the public manifest", () => {
  assert.throws(() => validatePublicRecord({ ...publicItem, image: "../../private.jpg" }), /safe repository asset path/);
  assert.throws(() => validatePublicRecord({ ...publicItem, pixelsUrl: "https://example.com/photo" }), /Pixels or Fine Art America/);
});
