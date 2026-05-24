export const FONT_MAP = {
  system: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  'microsoft-yahei': '"Microsoft YaHei", "微软雅黑", sans-serif',
  simsun: '"SimSun", "宋体", serif',
};

export const MARGIN_MAP = {
  small: '12mm',
  medium: '18mm',
  large: '25mm',
};

export const CONTENT_WIDTH_MAP = {
  narrow: '640px',
  standard: '760px',
  wide: '860px',
};

export const PARAGRAPH_SPACING_MAP = {
  compact: '0 0 0.55em',
  standard: '0 0 1em',
  wide: '0 0 1.35em',
};

export const IMAGE_WIDTH_MAP = {
  small: '45%',
  medium: '70%',
  large: '90%',
  fit: '100%',
};

export const IMAGE_SPACING_MAP = {
  compact: '8px',
  standard: '14px',
  wide: '20px',
};

export function renderDocument(article, settings, template, css) {
  const body = settings.keepImages ? article.contentHtml : stripImages(article.contentHtml);
  const exportTime = new Date().toLocaleString('zh-CN');
  const excerpt = settings.showExcerpt && article.excerpt ? `<div class="excerpt">${escapeHtml(article.excerpt)}</div>` : '';
  const header = renderHeader(article, settings);
  const footer = renderFooter(article, settings, exportTime);
  const pageNumberMode = effectivePageNumberMode(settings);

  return `<!doctype html>
<html lang="zh-CN" data-template="${escapeHtml(template.id)}" data-page-number-mode="${pageNumberMode}">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(article.title || 'Article2PDF')}</title>
  <style>${css}</style>
</head>
<body>
  ${header}
  <main>
    <h1>${escapeHtml(article.title || '未命名文章')}</h1>
    <div class="meta">${renderMeta(article)}</div>
    ${excerpt}
    <article>${body}</article>
    ${settings.showSourceUrl ? `<div class="source-url">来源 URL：${escapeHtml(article.originalUrl)}</div>` : ''}
    ${settings.showExportTime ? `<div class="export-time">导出时间：${escapeHtml(exportTime)}</div>` : ''}
  </main>
  ${footer}
</body>
</html>`;
}

export function baseCss(settings, overrides = {}) {
  const margin = overrides.margin ?? MARGIN_MAP[settings.marginSize] ?? MARGIN_MAP.medium;
  const fontSize = overrides.fontSize ?? `${Number(settings.fontSize)}px`;
  const lineHeight = overrides.lineHeight ?? Number(settings.lineHeight);
  const maxWidth = overrides.maxWidth ?? CONTENT_WIDTH_MAP[settings.contentWidth] ?? CONTENT_WIDTH_MAP.standard;
  const paragraphMargin = overrides.paragraphMargin ?? PARAGRAPH_SPACING_MAP[settings.paragraphSpacing] ?? PARAGRAPH_SPACING_MAP.standard;
  const imageMargin = overrides.imageMargin ?? '14px auto';
  const monochrome = Boolean(settings.monochrome);
  const textColor = monochrome ? '#111827' : overrides.color ?? '#1f2933';
  const metaColor = monochrome ? '#374151' : overrides.metaColor ?? '#5f6b7a';
  const borderColor = monochrome ? '#111827' : '#d0d7de';
  const titleAlign = settings.centerTitle ? 'text-align: center;' : '';
  const paragraphIndent = settings.firstLineIndent ? ' text-indent: 2em;' : '';
  const pageNumberMode = effectivePageNumberMode(settings);
  const showMarginFooter = settings.showFooter && settings.footerContent.includes('page') && pageNumberMode === 'simple';
  const imageMaxWidth = IMAGE_WIDTH_MAP[settings.imageMaxWidth] ?? IMAGE_WIDTH_MAP.fit;
  const imageGap = IMAGE_SPACING_MAP[settings.imageSpacing] ?? IMAGE_SPACING_MAP.standard;
  const imageMarginValue = imageMarginFor(settings.imageAlign, imageGap, imageMargin);
  const imageFilter = monochrome ? 'filter: grayscale(100%) contrast(0.95);' : '';
  const captionCss = settings.showCaptions ? '' : 'figcaption { display: none; }';
  const failureCss =
    settings.imageFailureMode === 'placeholder'
      ? 'img[src=""], img:not([src]) { display: block; min-height: 42px; border: 1px dashed #9ca3af; }'
      : 'img[src=""], img:not([src]) { display: none; }';

  return `
    @page {
      size: ${settings.pageSize};
      margin: ${margin};
      ${showMarginFooter ? '@bottom-center { content: "第 " counter(page) " 页"; }' : ''}
    }
    * { box-sizing: border-box; }
    :root { --article-image-max-width: ${imageMaxWidth}; }
    body {
      margin: 0;
      color: ${textColor};
      background: #fff;
      font-family: ${FONT_MAP[settings.fontFamily] ?? FONT_MAP.system};
      font-size: ${fontSize};
      line-height: ${lineHeight};
    }
    main { max-width: ${maxWidth}; margin: 0 auto; ${overrides.mainExtra ?? ''} }
    h1 { margin: ${overrides.titleMargin ?? '0 0 14px'}; font-size: ${overrides.titleSize ?? '1.8em'}; line-height: 1.25; ${titleAlign} ${overrides.titleExtra ?? ''} }
    .meta { margin-bottom: ${overrides.metaMarginBottom ?? '22px'}; color: ${metaColor}; font-size: ${overrides.metaSize ?? '0.9em'}; }
    .meta span + span::before { content: " | "; color: ${monochrome ? '#6b7280' : '#9aa4b2'}; }
    .excerpt { margin: 0 0 1.2em; padding: 0.85em 1em; border-left: 3px solid ${borderColor}; color: ${metaColor}; background: ${monochrome ? '#fff' : '#f8fafc'}; }
    .source-url, .export-time { margin-top: ${overrides.sourceMarginTop ?? '24px'}; color: ${metaColor}; font-size: ${overrides.sourceSize ?? '0.85em'}; word-break: break-all; }
    article p { margin: ${paragraphMargin};${paragraphIndent} }
    .page-header, .page-footer {
      max-width: ${maxWidth};
      margin: 0 auto;
      color: ${metaColor};
      font-size: ${overrides.headerFooterSize ?? '0.82em'};
      line-height: 1.4;
    }
    .page-header { margin-bottom: ${overrides.headerMarginBottom ?? '16px'}; padding-bottom: 8px; border-bottom: 1px solid ${borderColor}; }
    .page-footer { margin-top: ${overrides.footerMarginTop ?? '24px'}; padding-top: 8px; border-top: 1px solid ${borderColor}; text-align: center; }
    .page-number::after { content: "第 " counter(page) " 页"; }
    article img { display: block; max-width: min(100%, var(--article-image-max-width)); height: auto; margin: ${imageMarginValue}; page-break-inside: avoid; ${imageFilter} }
    ${failureCss}
    figure { margin: ${overrides.figureMargin ?? imageGap + ' 0'}; page-break-inside: avoid; }
    figcaption { color: ${metaColor}; font-size: 0.9em; text-align: center; }
    ${captionCss}
    blockquote { margin: 1em 0; padding-left: 1em; border-left: 3px solid ${borderColor}; color: ${monochrome ? '#111827' : '#4b5563'}; }
    article table { width: 100% !important; max-width: 100% !important; border-collapse: collapse; table-layout: fixed; font-size: 0.92em; line-height: 1.45; page-break-inside: auto; }
    article col, article colgroup { width: auto !important; }
    article td, article th { width: auto !important; min-width: 0 !important; max-width: none !important; border: 1px solid ${borderColor}; padding: 6px 8px; vertical-align: top; white-space: normal !important; overflow-wrap: anywhere; word-break: break-word; }
    article tr { page-break-inside: avoid; }
  `;
}

function renderHeader(article, settings) {
  if (!settings.showHeader) return '';
  const text =
    settings.headerContent === 'title'
      ? article.title || ''
      : settings.headerContent === 'site'
        ? article.siteName || article.source || ''
        : '';
  return `<div class="page-header">${escapeHtml(text)}</div>`;
}

function renderFooter(article, settings, exportTime) {
  if (!settings.showFooter) return '';
  const source = article.siteName || article.source || article.originalUrl || '';
  const pageNumber = settings.pageNumberMode === 'none' ? '' : '<span class="page-number"></span>';
  const parts = {
    'page-number': [pageNumber],
    'source-url': [article.originalUrl],
    'export-time': [`导出时间：${exportTime}`],
    'page-source': [pageNumber, source],
    'page-export-time': [pageNumber, `导出时间：${exportTime}`],
  }[settings.footerContent] ?? [pageNumber];

  return `<div class="page-footer">${parts.filter(Boolean).map((part) => String(part).startsWith('<') ? part : escapeHtml(part)).join(' · ')}</div>`;
}

function effectivePageNumberMode(settings) {
  if (!settings.showFooter || settings.pageNumberMode === 'none') return 'none';
  return 'simple';
}

function imageMarginFor(align, gap, fallback) {
  if (align === 'left') return `${gap} 0 ${gap} 0`;
  if (align === 'right') return `${gap} 0 ${gap} auto`;
  if (align === 'center') return `${gap} auto`;
  return fallback;
}

function renderMeta(article) {
  const parts = [article.siteName || article.source, article.author, article.publishedTime].filter(Boolean);
  return parts.map((part) => `<span>${escapeHtml(part)}</span>`).join('');
}

function stripImages(html) {
  return html.replace(/<figure[\s\S]*?<\/figure>/gi, '').replace(/<img\b[^>]*>/gi, '');
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
