import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCleanHtml, getArticleTemplates } from '../src/template/index.js';

const article = {
  originalUrl: 'https://example.com/a',
  title: '干净文章',
  author: '作者',
  source: '来源',
  siteName: '站点',
  publishedTime: null,
  excerpt: '摘要',
  contentHtml: '<p>正文</p><img src="https://example.com/a.jpg">',
  textContent: '正文',
  images: [],
  extractedAt: '2026-05-20T00:00:00.000Z',
};

const baseSettings = {
  pageSize: 'A4',
  marginSize: 'medium',
  fontFamily: 'microsoft-yahei',
  fontSize: 16,
  lineHeight: 1.7,
  keepImages: false,
  showSourceUrl: true,
  showExportTime: true,
  templateId: 'standard-reading',
  paragraphSpacing: 'standard',
  firstLineIndent: false,
  contentWidth: 'standard',
  centerTitle: false,
  showExcerpt: false,
  monochrome: false,
  showHeader: false,
  headerContent: 'title',
  showFooter: false,
  footerContent: 'page-number',
  pageNumberMode: 'none',
  imageMaxWidth: 'fit',
  imageAlign: 'center',
  showCaptions: true,
  imageSpacing: 'standard',
  imageFailureMode: 'hide',
};

test('generates owned print html without original page layout', () => {
  const html = generateCleanHtml(
    article,
    baseSettings
  );

  assert.match(html, /@page/);
  assert.match(html, /干净文章/);
  assert.match(html, /https:\/\/example.com\/a/);
  assert.doesNotMatch(html, /<img /);
});

test('exposes the three stage 3.1 templates from the template registry', () => {
  const templates = getArticleTemplates();

  assert.deepEqual(
    templates.map((template) => template.id),
    ['standard-reading', 'compact-print', 'archive-clean']
  );
  assert.ok(templates.every((template) => template.name && template.description && template.defaultStyle));
});

test('renders different clean html for each template id', () => {
  const standard = generateCleanHtml(article, { ...baseSettings, templateId: 'standard-reading' });
  const compact = generateCleanHtml(article, { ...baseSettings, templateId: 'compact-print' });
  const archive = generateCleanHtml(article, { ...baseSettings, templateId: 'archive-clean' });

  assert.match(standard, /data-template="standard-reading"/);
  assert.match(compact, /data-template="compact-print"/);
  assert.match(archive, /data-template="archive-clean"/);
  assert.match(standard, /max-width: 760px/);
  assert.match(compact, /max-width: 700px/);
  assert.match(archive, /border-top: 3px solid #111827/);
  assert.notEqual(standard, compact);
  assert.notEqual(standard, archive);
});

test('falls back to standard reading template for unknown template ids', () => {
  const html = generateCleanHtml(article, { ...baseSettings, templateId: 'unknown-template' });

  assert.match(html, /data-template="standard-reading"/);
});

test('applies enhanced formatting settings to generated clean html', () => {
  const html = generateCleanHtml(article, {
    ...baseSettings,
    paragraphSpacing: 'wide',
    firstLineIndent: true,
    contentWidth: 'wide',
    centerTitle: true,
    showExcerpt: true,
    showSourceUrl: false,
    showExportTime: false,
    monochrome: true,
  });

  assert.match(html, /max-width: 860px/);
  assert.match(html, /text-align: center/);
  assert.match(html, /text-indent: 2em/);
  assert.match(html, /article p \{ margin: 0 0 1\.35em/);
  assert.match(html, /class="excerpt"/);
  assert.match(html, /这是一篇测试文章|摘要/);
  assert.match(html, /color: #111827/);
  assert.match(html, /border-left: 3px solid #111827/);
  assert.doesNotMatch(html, /来源 URL：/);
  assert.doesNotMatch(html, /导出时间：/);
});

test('normalizes missing enhanced settings to safe defaults', () => {
  const html = generateCleanHtml(article, {
    pageSize: 'A4',
    marginSize: 'medium',
    fontFamily: 'system',
    fontSize: 16,
    lineHeight: 1.7,
    keepImages: true,
    showSourceUrl: true,
    showExportTime: true,
    templateId: 'standard-reading',
  });

  assert.match(html, /max-width: 760px/);
  assert.doesNotMatch(html, /text-indent: 2em/);
  assert.doesNotMatch(html, /class="excerpt"/);
});

test('renders header, footer and simple page number styles for clean html', () => {
  const html = generateCleanHtml(article, {
    ...baseSettings,
    showHeader: true,
    headerContent: 'site',
    showFooter: true,
    footerContent: 'page-source',
    pageNumberMode: 'simple',
  });

  assert.match(html, /class="page-header"/);
  assert.match(html, /站点/);
  assert.match(html, /class="page-footer"/);
  assert.match(html, /class="page-number"/);
  assert.match(html, /counter\(page\)/);
  assert.match(html, /@page/);
  assert.match(html, /@bottom-center/);
});

test('falls back total page number mode to simple page number css', () => {
  const html = generateCleanHtml(article, {
    ...baseSettings,
    showFooter: true,
    footerContent: 'page-export-time',
    pageNumberMode: 'current-total',
  });

  assert.match(html, /data-page-number-mode="simple"/);
  assert.match(html, /counter\(page\)/);
  assert.doesNotMatch(html, /counter\(pages\)/);
});

test('applies image display settings to generated html', () => {
  const html = generateCleanHtml(
    {
      ...article,
      contentHtml:
        '<figure><img src="https://example.com/a.jpg"><figcaption>图片说明</figcaption></figure>',
    },
    {
      ...baseSettings,
      keepImages: true,
      imageMaxWidth: 'small',
      imageAlign: 'left',
      showCaptions: false,
      imageSpacing: 'wide',
      monochrome: true,
      imageFailureMode: 'hide',
    }
  );

  assert.match(html, /--article-image-max-width: 45%/);
  assert.match(html, /margin: 20px 0 20px 0/);
  assert.match(html, /filter: grayscale\(100%\) contrast\(0\.95\)/);
  assert.match(html, /img\[src=""], img:not\(\[src]\) \{ display: none; \}/);
  assert.match(html, /figcaption \{ display: none;/);
});

test('keeps wide tables printable inside the clean article page', () => {
  const html = generateCleanHtml(
    {
      ...article,
      contentHtml: `
        <table style="width: 1280px">
          <colgroup><col style="width: 240px"><col style="width: 240px"></colgroup>
          <tr>
            <th style="white-space: nowrap">Very long schedule column header</th>
            <th>Another long schedule column header</th>
          </tr>
          <tr>
            <td style="white-space: nowrap">This cell used to force the table wider than A4.</td>
            <td>Clean exports should wrap this content instead of clipping the right side.</td>
          </tr>
        </table>
      `,
    },
    {
      ...baseSettings,
      keepImages: true,
    }
  );

  assert.match(html, /article table \{[^}]*width: 100% !important;[^}]*max-width: 100% !important;[^}]*table-layout: fixed;/s);
  assert.match(html, /article col,\s*article colgroup \{[^}]*width: auto !important;/s);
  assert.match(html, /article td,\s*article th \{[^}]*width: auto !important;[^}]*white-space: normal !important;[^}]*overflow-wrap: anywhere;/s);
});
