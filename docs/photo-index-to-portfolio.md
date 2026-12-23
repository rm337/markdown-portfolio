# Private Photo Index To Public Portfolio

This workflow connects the existing Complete Photo Index and Lightroom inventory to the website without publishing the private archive.

## Boundaries

- The Complete Photo Index CSV and Lightroom records remain private inputs.
- Raw paths, drive names, usernames, Lightroom locations, internal notes, and unpublished filenames are written only beneath `.private-photo-index/`, which Git ignores.
- Unknown records default to `private/unreviewed`.
- Filename matches are candidates only. They are never treated as proof that two files are the same photograph.
- Duplicate detection is report-only and does not move, rename, or delete anything.
- The website continues to use `portfolio.json`; no gallery redesign or browser loading of the private index is required.

## Current public baseline

Create the safe public photography manifest from photographs that are already published in `portfolio.json`:

```powershell
node scripts/photo-catalog-pipeline.mjs snapshot
```

This writes only approved public fields to `data/photography-manifest.json`.

## Reconcile a private index

Use the existing index output; do not run the drive scanner again:

```powershell
node scripts/photo-catalog-pipeline.mjs reconcile --index "<private-index-csv>"
```

The local review file is `.private-photo-index/review.csv`. Its states are `private/unreviewed` and `candidate`. A candidate is only a possible filename match to an existing public asset.

To approve a record, create a local CSV with these columns:

```text
recordId,status,publicId,title,publicImagePath,alt,category,medium,year,orientation,aspectRatio,description,featured,pixelsUrl
```

Use `approved` while preparing a record and `published` only after Robert authorizes website publication. The `publicImagePath` must point to a real web image beneath `assets/images/`. The approval CSV may be kept beneath `.private-photo-index/`.

Apply reviewed approvals to the public manifest:

```powershell
node scripts/photo-catalog-pipeline.mjs reconcile --index "<private-index-csv>" --approvals ".private-photo-index\approvals.csv"
```

Only `approved` or `published` rows can enter the public manifest. Local paths and unsupported external URLs are rejected.

## Publish approved records

After reviewing the public manifest, explicitly sync records marked `published` into the existing website catalog:

```powershell
node scripts/photo-catalog-pipeline.mjs sync
node scripts/build-discovery-assets.mjs
```

The sync step never publishes `private/unreviewed`, `candidate`, or merely `approved` records. Pixels links are optional and must be explicitly supplied or already verified; Pixels is not used as the archive.

## Dashboard approval bridge

The local dashboard now provides **Prepare Approved Photos**. It reads the
existing dashboard decisions and cache directly; it does not create another
photo inventory.

```powershell
node scripts/prepare-approved-photos.mjs
```

For records explicitly marked **Approved for website prep**, the bridge:

1. Requires the indexed source to be currently available.
2. Hashes the source to prevent duplicate publication.
3. Creates a metadata-free, maximum-2200-pixel JPEG beneath
   `assets/images/portfolio/approved-photography/` without changing the source.
4. Writes only sanitized fields to `data/photography-manifest.json`.
5. Uses the existing manifest-to-`portfolio.json` sync and discovery builder.
6. Records `on-website` separately in `.private-photo-index/decisions.json` and
   `.private-photo-index/website-preparation.json`.

Unavailable approved sources remain approved and show `source-offline`. The
incremental checker retries approved offline records after watched locations
become available. Unsupported RAW sources show `preparation-error`; the bridge
never edits Lightroom catalogs or attempts to overwrite a RAW original.

The preparation states are: `approved`, `ready-for-website`, `on-website`,
`source-offline`, `preparation-error`, and `duplicate-blocked`. Unreviewed and
candidate records are ignored.
