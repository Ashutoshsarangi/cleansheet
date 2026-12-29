# CleanSheet

**Privacy-first, 100% browser-based CSV cleaner, deduplicator, and formatter.**

No uploads. No backend. No sign-up. Your spreadsheets never leave your device.

## Live App

Once GitHub Pages is enabled in **Settings → Pages → Build and deployment → Source: GitHub Actions**, the live app deploys automatically to:

- `https://ashutoshsarangi.github.io/cleansheet/`

## Features

- **Zero-upload privacy** — all parsing, cleaning, and exporting runs locally in JavaScript.
- **One-click sample datasets** — try with a messy Contacts CSV or Telecom Billing Log.
- **Live cleaning rules:**
  - Trim & collapse extra spaces
  - Remove completely empty rows
  - Lowercase detected email addresses
  - Standardize dates to ISO `YYYY-MM-DD`
  - Remove duplicate rows (all columns or specific key column, case-insensitive)
  - Per-column casing (`Title Case`, `lowercase`, `UPPERCASE`) & hide/exclude columns
  - Find & Replace (plain text or regex, all columns or single column)
- **Visual Highlights view** — inspect every modified cell and removed row before downloading.
- **Reusable Recipes** — export/import your cleaning settings as JSON.
- **Multiple export formats** — CSV, Excel UTF-8 BOM CSV, TSV, JSON, or Copy to Clipboard.

## Running Locally

Because CleanSheet uses plain HTML, CSS, and JavaScript with zero build step, open `index.html` directly or serve locally:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Roadmap & Feedback

Vote on upcoming Pro features (`.xlsx` multi-sheet support, batch cleaning, fuzzy duplicate matching, spreadsheet diff) via [GitHub Issues](https://github.com/Ashutoshsarangi/cleansheet/issues).
