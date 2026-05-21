import { JSDOM } from 'jsdom';

export function generateMarkdown(article) {
  const lines = [];
  lines.push(`# ${escapeMarkdownText(article.title || '未命名文章')}`);
  lines.push('');

  const meta = [
    article.siteName || article.source ? `来源：${article.siteName || article.source}` : null,
    article.author ? `作者：${article.author}` : null,
    article.publishedTime ? `发布时间：${article.publishedTime}` : null,
    article.originalUrl ? `原文链接：${article.originalUrl}` : null,
  ].filter(Boolean);
  if (meta.length) {
    lines.push(...meta);
    lines.push('');
  }

  if (article.excerpt) {
    lines.push(`> ${escapeMarkdownText(article.excerpt)}`);
    lines.push('');
  }

  const dom = new JSDOM(`<article>${article.contentHtml ?? ''}</article>`, { url: article.originalUrl });
  const articleNode = dom.window.document.querySelector('article');
  const body = renderChildren(articleNode).trim();
  if (body) lines.push(body);

  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

function renderChildren(node, context = {}) {
  return [...(node?.childNodes ?? [])]
    .map((child) => renderNode(child, context))
    .filter((part) => part.trim())
    .join('\n\n');
}

function renderNode(node, context = {}) {
  if (node.nodeType === 3) return escapeMarkdownText(node.textContent ?? '');
  if (node.nodeType !== 1) return '';

  const tag = node.tagName.toLowerCase();
  const text = normalizeInline(node.textContent ?? '');

  if (/^h[1-6]$/.test(tag)) {
    const level = Math.min(Number(tag.slice(1)) + 1, 6);
    return `${'#'.repeat(level)} ${escapeMarkdownText(text)}`;
  }
  if (tag === 'p') return renderInlineChildren(node).trim();
  if (tag === 'br') return '\n';
  if (tag === 'blockquote') {
    return renderChildren(node)
      .split('\n')
      .map((line) => `> ${line}`)
      .join('\n');
  }
  if (tag === 'pre') {
    const code = node.querySelector('code')?.textContent ?? node.textContent ?? '';
    return `\`\`\`\n${code.trim()}\n\`\`\``;
  }
  if (tag === 'code') return `\`${(node.textContent ?? '').replace(/`/g, '\\`')}\``;
  if (tag === 'ul' || tag === 'ol') return renderList(node, tag === 'ol');
  if (tag === 'li') return renderInlineChildren(node).trim();
  if (tag === 'figure') return renderFigure(node);
  if (tag === 'img') return renderImage(node);
  if (tag === 'table') return renderTable(node);
  if (tag === 'script' || tag === 'style') return '';

  return renderChildren(node, context) || escapeMarkdownText(text);
}

function renderInlineChildren(node) {
  return [...node.childNodes].map(renderInlineNode).join('').replace(/[ \t]+/g, ' ');
}

function renderInlineNode(node) {
  if (node.nodeType === 3) return escapeMarkdownText(node.textContent ?? '');
  if (node.nodeType !== 1) return '';
  const tag = node.tagName.toLowerCase();
  if (tag === 'strong' || tag === 'b') return `**${renderInlineChildren(node)}**`;
  if (tag === 'em' || tag === 'i') return `*${renderInlineChildren(node)}*`;
  if (tag === 'code') return `\`${(node.textContent ?? '').replace(/`/g, '\\`')}\``;
  if (tag === 'a') {
    const href = node.getAttribute('href');
    const label = renderInlineChildren(node) || href || '';
    return href ? `[${label}](${href})` : label;
  }
  if (tag === 'img') return renderImage(node);
  if (tag === 'br') return '\n';
  return renderInlineChildren(node);
}

function renderList(node, ordered) {
  return [...node.children]
    .filter((child) => child.tagName?.toLowerCase() === 'li')
    .map((child, index) => `${ordered ? `${index + 1}.` : '-'} ${renderInlineChildren(child).trim()}`)
    .join('\n');
}

function renderFigure(node) {
  const img = node.querySelector('img');
  const caption = node.querySelector('figcaption')?.textContent?.trim();
  return [img ? renderImage(img) : '', caption ? `*${escapeMarkdownText(caption)}*` : ''].filter(Boolean).join('\n\n');
}

function renderImage(img) {
  const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
  if (!src) return '';
  const alt = img.getAttribute('alt') || img.getAttribute('title') || '';
  return `![${escapeMarkdownText(alt)}](${src})`;
}

function renderTable(table) {
  const rows = [...table.querySelectorAll('tr')].map((row) =>
    [...row.children].map((cell) => normalizeInline(cell.textContent ?? '')).filter(Boolean)
  );
  if (!rows.length) return '';
  const width = Math.max(...rows.map((row) => row.length));
  const normalized = rows.map((row) => [...row, ...Array(Math.max(0, width - row.length)).fill('')]);
  return [
    `| ${normalized[0].map(escapeMarkdownText).join(' | ')} |`,
    `| ${Array(width).fill('---').join(' | ')} |`,
    ...normalized.slice(1).map((row) => `| ${row.map(escapeMarkdownText).join(' | ')} |`),
  ].join('\n');
}

function normalizeInline(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function escapeMarkdownText(value) {
  return normalizeInline(value).replace(/([\\`*_{}\[\]()#+\-.!|>])/g, '\\$1');
}
