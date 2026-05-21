# Article2PDF

Article2PDF is a Windows-first desktop app for turning web articles into clean, readable PDF files.

The app does not print the original webpage directly. It fetches the page, normalizes the encoding, extracts the main article, rebuilds a clean internal HTML document, lets the user preview and adjust formatting, then exports that cleaned document to PDF.

## Current Version

- Version: `0.1.0`
- Target platform: Windows x64
- Desktop stack: Tauri 2, Rust, WebView2
- Frontend stack: Vue 3, TypeScript, Vite
- Extraction core: Node.js sidecar, jsdom, Mozilla Readability

## MVP Features

- Manual URL input
- Webpage fetching with raw byte handling
- UTF-8, GBK, and GB2312-oriented charset handling
- Article extraction and conservative DOM cleanup
- Clean article preview
- Basic formatting settings
- Clean project-owned HTML generation
- PDF export from the cleaned HTML
- HTML and Markdown export helpers

Not included in the first-stage scope: SQLite, browsing history, favorites, accounts, cloud sync, batch export, browser extension, OCR, AI summarization, EPUB export.

## Architecture

The intended pipeline is:

```text
Original webpage URL
-> fetch webpage content
-> normalize encoding
-> parse DOM
-> remove obvious noise
-> extract main article
-> apply post-processing cleanup
-> generate clean internal article HTML
-> preview
-> export clean HTML to PDF
```

The project deliberately avoids this incorrect flow:

```text
Original webpage URL
-> open webpage directly
-> print the original webpage
```

## Project Layout

```text
core-node/       Node.js article fetching, decoding, cleaning, extraction, templates
src/             Vue frontend
src-tauri/       Tauri/Rust desktop shell, settings, export commands, PDF flow
docs/            Project notes and design documents
pdf/             Local export/test output, ignored by git
release/         Local GitHub Release staging folder, ignored by git
```

## Development

Install dependencies:

```powershell
npm install
npm --prefix core-node install
```

Run the frontend/Tauri app in development:

```powershell
npm run tauri dev
```

Build the frontend:

```powershell
npm run build
```

Run tests:

```powershell
npm run test:core
cargo test --manifest-path src-tauri/Cargo.toml
```

## Release Packaging

The latest local release packaging was prepared for `0.1.0` under `release/`.

Recommended GitHub Release asset:

- `Article2PDF-0.1.0-windows-x64-portable.zip`

Optional installer assets:

- `Article2PDF_0.1.0_x64-setup.exe`
- `Article2PDF_0.1.0_x64_en-US.msi`

The portable package includes `article2pdf.exe`, `WebView2Loader.dll`, `core-node/`, and `runtime/node.exe`, so it is the easiest asset to distribute for this stage.

The Tauri installers include `core-node` resources but do not bundle `node.exe`; installed builds currently require Node.js to be available on `PATH`.

`release/` is intentionally ignored by git. Upload release assets to GitHub Releases instead of committing generated binaries to the repository.

## Verification Used For 0.1.0 Packaging

```powershell
npm run build
npm run test:core
cargo test
npm run tauri build
```

The portable package was also checked for the required executable, WebView2 loader, `core-node` files, local Node runtime, and SHA256 checksums.
