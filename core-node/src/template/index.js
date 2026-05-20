const FONT_MAP = {
  system: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  'microsoft-yahei': '"Microsoft YaHei", "微软雅黑", sans-serif',
  simsun: '"SimSun", "宋体", serif',
};

const MARGIN_MAP = {
  small: '12mm',
  medium: '18mm',
  large: '25mm',
};

export function generateCleanHtml(article, settings) {
  const body = settings.keepImages ? article.contentHtml : stripImages(article.contentHtml);
  const exportTime = new Date().toLocaleString('zh-CN');

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(article.title || 'Article2PDF')}</title>
  <style>
    @page { size: ${settings.pageSize}; margin: ${MARGIN_MAP[settings.marginSize]}; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: #1f2933;
      background: #fff;
      font-family: ${FONT_MAP[settings.fontFamily]};
      font-size: ${Number(settings.fontSize)}px;
      line-height: ${Number(settings.lineHeight)};
    }
    main { max-width: 760px; margin: 0 auto; }
    h1 { margin: 0 0 14px; font-size: 1.8em; line-height: 1.25; }
    .meta { margin-bottom: 22px; color: #5f6b7a; font-size: 0.9em; }
    .meta span + span::before { content: " | "; color: #9aa4b2; }
    .source-url, .export-time { margin-top: 24px; color: #697586; font-size: 0.85em; word-break: break-all; }
    article p { margin: 0 0 1em; }
    article img { display: block; max-width: 100%; height: auto; margin: 14px auto; page-break-inside: avoid; }
    figure { margin: 1.2em 0; page-break-inside: avoid; }
    figcaption { color: #697586; font-size: 0.9em; text-align: center; }
    blockquote { margin: 1em 0; padding-left: 1em; border-left: 3px solid #d0d7de; color: #4b5563; }
    table { width: 100%; border-collapse: collapse; }
    td, th { border: 1px solid #d0d7de; padding: 6px 8px; }
  </style>
</head>
<body>
  <main>
    <h1>${escapeHtml(article.title || '未命名文章')}</h1>
    <div class="meta">${renderMeta(article)}</div>
    <article>${body}</article>
    ${settings.showSourceUrl ? `<div class="source-url">来源 URL：${escapeHtml(article.originalUrl)}</div>` : ''}
    ${settings.showExportTime ? `<div class="export-time">导出时间：${escapeHtml(exportTime)}</div>` : ''}
  </main>
</body>
</html>`;
}

function renderMeta(article) {
  const parts = [article.siteName || article.source, article.author, article.publishedTime].filter(Boolean);
  return parts.map((part) => `<span>${escapeHtml(part)}</span>`).join('');
}

function stripImages(html) {
  return html.replace(/<figure[\s\S]*?<\/figure>/gi, '').replace(/<img\b[^>]*>/gi, '');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
