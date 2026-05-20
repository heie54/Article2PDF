# AGENTS.md

## Project Name

Article2PDF

## Project Overview

Article2PDF is a Windows-first desktop application for converting web articles into clean, well-formatted PDF files.

The application should not simply print the original webpage. Instead, it should extract the main article content, remove non-article elements, rebuild a clean article document, apply user-controlled formatting, and export the rebuilt document as a PDF.

The intended workflow is:

1. The user enters a webpage URL.
2. The application fetches the webpage content.
3. The application detects and extracts the main article.
4. The application removes unrelated elements such as ads, navigation bars, sidebars, QR codes, sharing widgets, recommendations, comments, and footers.
5. The application rebuilds the article as a clean internal HTML document.
6. The user previews the cleaned article and adjusts formatting options.
7. The application exports the cleaned article to a PDF file using the Edge/WebView2 rendering engine.
8. The user chooses where to save the PDF file locally.

## Product Goal

The goal is to provide a reliable “web article cleaning and PDF export” tool, especially for Chinese news and article websites where the browser’s built-in print feature often includes too many unrelated page elements.

The product should focus on clean extraction, readable formatting, predictable PDF output, and user control before export.

## Platform Scope

The current target platform is Windows.

The application should be designed with Microsoft Edge / WebView2 in mind.

Cross-platform support is not required in the first stage.

## Current Stage Scope

The first stage should focus on a minimal working product.

The first stage must support:

- URL input
- webpage fetching
- character encoding handling
- article extraction
- basic DOM cleaning
- article preview
- basic formatting settings
- clean HTML generation
- PDF export to a local file

The first stage must not include:

- SQLite
- browsing history
- article collection or favorites
- cloud synchronization
- account system
- batch export
- Edge browser extension
- OCR
- AI summarization
- EPUB export
- Markdown export

## Core Technical Stack

### Desktop Application

- Tauri 2
- Rust
- WebView2 on Windows

### Frontend

- Vue 3
- TypeScript
- Vite
- Tailwind CSS or UnoCSS

### Article Extraction Core

- Node.js sidecar
- jsdom
- Mozilla Readability

### Webpage Fetching

- Node.js fetch or undici
- raw byte response handling
- character encoding detection
- Chinese webpage encoding support
- UTF-8 normalization before DOM parsing

### Encoding Handling

The application must not assume that every webpage is UTF-8.

The webpage fetching module should support Chinese webpage encodings such as UTF-8, GBK, and GB2312.

Encoding should be determined from multiple signals, including:

- HTTP response headers
- HTML meta charset
- automatic charset detection
- safe fallback behavior

### PDF Export

The application should export PDF files from the rebuilt clean article HTML, not from the original webpage.

The preferred PDF export path is WebView2 PrintToPdf.

If direct WebView2 PrintToPdf integration is difficult during the early implementation, the architecture should still preserve a dedicated PDF export module and a clean HTML generation step. Do not replace the design with printing the original webpage.

### Configuration Storage

User formatting preferences may be stored in a local JSON file or through a lightweight Tauri-compatible store.

Do not introduce SQLite in the first stage.

## Architectural Principle

The application must follow this core pipeline:

Original webpage URL  
→ fetch webpage content  
→ normalize encoding  
→ parse DOM  
→ remove obvious noise  
→ extract main article  
→ apply post-processing cleanup  
→ generate clean internal article HTML  
→ preview  
→ export clean HTML to PDF

The application must not follow this incorrect pipeline:

Original webpage URL  
→ open webpage directly  
→ print the original webpage

## Core Modules

### 1. URL Input Module

Responsibilities:

- Accept a webpage URL from the user.
- Validate the URL format.
- Start the article extraction process.
- Display loading status.
- Display user-friendly error messages.

The first stage should support manual URL input only.

### 2. Webpage Fetching Module

Suggested location:

- `core-node/src/fetcher`

Responsibilities:

- Request webpage content by URL.
- Use a realistic browser-like User-Agent.
- Read the response as raw bytes.
- Detect the correct character encoding.
- Decode the response into a normalized UTF-8 HTML string.
- Return the normalized HTML to the extraction pipeline.

Important requirements:

- Do not assume UTF-8.
- Do not rely only on a direct text response.
- Handle common Chinese webpage encodings.
- Provide structured errors when fetching or decoding fails.

### 3. DOM Cleaning Module

Suggested location:

- `core-node/src/cleaner`

Responsibilities:

- Remove scripts, styles, iframes, forms, and other irrelevant technical elements.
- Remove common noise areas such as navigation, footer, sharing widgets, QR codes, recommendations, related articles, comments, and sidebars.
- Clean empty or useless nodes.
- Prepare the DOM for more accurate article extraction.

Important requirements:

- Avoid overly broad selector rules that may accidentally remove valid article content.
- Do not aggressively delete all elements whose class names contain short ambiguous strings.
- Separate cleaning rules into strong rules, weak rules, and future site-specific rules.

### 4. Article Extraction Module

Suggested location:

- `core-node/src/extractor`

Responsibilities:

- Parse normalized HTML into a DOM.
- Run the DOM cleaning step.
- Extract the main article using Mozilla Readability.
- Return a structured article document.
- Include title, author, source, site name, publication time if available, excerpt, content HTML, plain text, image list, and extraction timestamp.
- Return structured errors when extraction fails.

The extraction module should be modular so that site-specific rules can be added later.

### 5. Site Rules Module

Suggested location:

- `core-node/src/site-rules`

Responsibilities:

- Provide site-specific extraction and cleanup rules for known websites.
- Improve extraction quality for Chinese news and article websites.
- Serve as a fallback or enhancement layer when general article extraction is not accurate enough.

This module may be only a placeholder in the first stage.

Future target websites include:

- qstheory.cn
- xinhuanet.com
- www3.xinhuanet.com
- cnr.cn
- people.com.cn
- gov.cn
- cctv.com

### 6. Article Boundary Cleanup Module

Responsibilities:

- Remove content that appears after the real article body.
- Detect common ending markers such as editor lines, responsibility editor lines, sharing sections, QR code prompts, copyright notices, recommendations, and site declarations.
- Avoid deleting legitimate article text by using conservative boundary rules.

This module can be basic in the first stage and improved in the second stage.

### 7. Image Processing Module

Suggested location:

- `core-node/src/image-processor`

Responsibilities:

- Preserve real article images.
- Remove QR codes, sharing icons, logos, buttons, and advertisement images.
- Handle lazy-loaded images.
- Prepare images so that they are available during PDF export.

Important requirements:

- Do not remove all images by default.
- Article images and captions should be preserved when they are part of the article.
- The first stage may provide only basic image preservation and a user option to keep or hide images.

### 8. Article Data Model

The project should use a structured article document model.

The model should represent:

- original URL
- title
- author
- source
- site name
- publication time
- excerpt
- cleaned content HTML
- plain text content
- image list
- extraction timestamp

The image model should represent:

- original image URL
- optional local path
- alternative text
- optional caption
- whether the image should be kept

The formatting model should represent:

- page size
- margin size
- font family
- font size
- line height
- whether to keep images
- whether to show source URL
- whether to show export time

### 9. Article Preview Module

Responsibilities:

- Display the cleaned article.
- Show title, author, source, publication time, text content, images, and captions.
- Apply formatting settings in real time.
- Allow the user to verify the extraction result before exporting.

Future enhancements may include:

- removing individual paragraphs
- removing individual images
- selecting article start and end points
- restoring the original extraction result

### 10. Formatting Settings Module

The first stage should support:

- A4 page size
- small, medium, and large margins
- system default font, Microsoft YaHei, and SimSun
- common font sizes
- common line heights
- keep or hide images
- show or hide source URL
- show or hide export time

The preview should update when formatting settings change.

### 11. Clean HTML Template Module

Suggested location:

- `core-node/src/template`
- `templates/article.html`
- `templates/print.css`

Responsibilities:

- Convert the structured article document and formatting settings into a complete clean HTML document.
- Use project-owned CSS instead of the original webpage’s CSS.
- Prepare the document for predictable PDF rendering.
- Apply print-friendly styles such as page size, margins, readable typography, image scaling, and page-break behavior.

Important requirements:

- Do not reuse the original webpage layout.
- Do not print the original webpage.
- The generated HTML should be clean, minimal, and stable.

### 12. PDF Export Module

Suggested location:

- `src-tauri/src/pdf`

Responsibilities:

- Receive the current article document and formatting settings.
- Generate a temporary clean HTML file.
- Open a system save-file dialog for the PDF output path.
- Export the clean HTML to PDF using WebView2 PrintToPdf.
- Save the PDF file to the selected local path.
- Clean up temporary files after export.

Important requirements:

- Do not store PDF export history in the first stage.
- Do not use SQLite in the first stage.
- Do not silently save files without user selection.
- Do not export the original webpage directly.

### 13. Configuration Module

Responsibilities:

- Save and load user formatting preferences.
- Use lightweight local storage such as a JSON file or Tauri-compatible store.
- Avoid database usage in the first stage.

## First Stage MVP Requirements

The first stage is complete only when the following are true:

1. The desktop application can start successfully.
2. The user can enter a webpage URL.
3. The application can fetch the webpage content.
4. The application can normalize webpage encoding.
5. The application can extract the article body.
6. The frontend can display a cleaned article preview.
7. The user can adjust basic formatting settings.
8. Formatting changes are reflected in the preview.
9. The application can generate a clean internal HTML document.
10. The application can provide a PDF export flow.
11. The PDF output is saved directly to a user-selected local file.
12. The first stage does not use SQLite.
13. The first stage does not store browsing or export history.
14. The first stage does not require an Edge browser extension.

## Second Stage Goals

The second stage should focus on improving extraction accuracy.

Planned improvements:

- site-specific rules
- better cleanup for Chinese news websites
- article boundary detection
- duplicate title removal
- smart image filtering
- caption preservation
- better metadata extraction
- manual correction in preview
- clearer error reporting

Priority websites:

- qstheory.cn
- xinhuanet.com
- www3.xinhuanet.com
- cnr.cn
- people.com.cn
- gov.cn
- cctv.com

## Third Stage Goals

The third stage should focus on product quality and formatting.

Planned improvements:

- multiple PDF templates
- header and footer
- page numbers
- table of contents
- image compression
- better print styles
- HTML export
- Markdown export

## Fourth Stage Goals

The fourth stage may introduce an Edge browser extension.

The extension should support:

- one-click export from the current Edge page
- selected-area export
- sending current page URL or DOM to the desktop application
- communication through Native Messaging
- better support for login-required pages
- better support for dynamically rendered pages

The browser extension must not be part of the first-stage implementation.

## Development Rules

1. Focus on the requested stage only.
2. Do not implement future-stage features unless explicitly asked.
3. Do not introduce SQLite in the first stage.
4. Do not implement browsing history in the first stage.
5. Do not implement an Edge extension in the first stage.
6. Do not print the original webpage directly.
7. Always rebuild a clean internal article HTML before PDF export.
8. Keep the project modular.
9. Keep extraction, cleaning, formatting, preview, and PDF export separated.
10. Prefer simple, maintainable implementations over complex premature optimizations.
11. Preserve extension points for site-specific rules.
12. If WebView2 PrintToPdf is difficult to complete immediately, keep the PDF module interface and clean HTML generation in place, and mark the WebView2 export step clearly as pending.
13. Do not silently change the technical direction without explaining the reason.
14. Keep the project buildable after each major change.
15. Provide clear error handling for fetch, decode, extraction, template generation, and export failures.

## Acceptance Philosophy

The first version does not need to perfectly handle every website.

The first version should prove the main workflow:

URL input  
→ article extraction  
→ clean preview  
→ formatting  
→ clean HTML generation  
→ PDF export

Accuracy improvements should be implemented in later stages through site rules, boundary cleanup, image filtering, and manual correction tools.