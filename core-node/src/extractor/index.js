import { Readability } from '@mozilla/readability';
import { JSDOM } from 'jsdom';
import { cleanArticleBoundary, removeDuplicateLeadingTitle } from '../boundary/index.js';
import { cleanDocument } from '../cleaner/index.js';
import { processArticleImages } from '../image-processor/index.js';
import { assessArticleQuality } from '../quality/index.js';
import { scoreArticleCandidates, scoreElement } from '../scorer/index.js';
import { findSiteRule, firstMatchingElement } from '../site-rules/index.js';
import { compactText, textOf } from '../text-utils/index.js';

export class ExtractionError extends Error {
  constructor(message, details = null) {
    super(message);
    this.name = 'ExtractionError';
    this.code = 'EXTRACTION_ERROR';
    this.details = details;
  }
}

export function extractArticleFromHtml(html, originalUrl) {
  let dom;
  try {
    dom = new JSDOM(html, { url: originalUrl });
  } catch (error) {
    throw new ExtractionError('DOM 解析失败，无法读取网页内容。', error.message);
  }

  const siteRule = findSiteRule(originalUrl);
  const sourceDocument = dom.window.document;
  const metadata = extractMetadata(sourceDocument, siteRule);
  const candidates = [];

  const ruleDom = new JSDOM(html, { url: originalUrl });
  cleanDocument(ruleDom.window.document, { siteRule });
  const ruleCandidate = extractWithSiteRule(ruleDom.window.document, siteRule, metadata, originalUrl);
  if (ruleCandidate) candidates.push(ruleCandidate);

  const cleanedDom = new JSDOM(html, { url: originalUrl });
  cleanDocument(cleanedDom.window.document, { siteRule });

  const scoredCandidate = extractWithCandidateScoring(cleanedDom.window.document, metadata, originalUrl);
  if (scoredCandidate) candidates.push(scoredCandidate);

  const readabilityDom = new JSDOM(cleanedDom.serialize(), { url: originalUrl });
  const readabilityCandidate = extractWithReadability(readabilityDom.window.document, metadata, originalUrl);
  if (readabilityCandidate) candidates.push(readabilityCandidate);

  if (!candidates.length) {
    throw new ExtractionError('未能识别到有效的文章正文。', originalUrl);
  }

  const selected = candidates.sort((a, b) => b.selectionScore - a.selectionScore)[0];
  const contentDom = new JSDOM(`<article>${selected.contentHtml}</article>`, { url: originalUrl });
  const articleElement = contentDom.window.document.querySelector('article');
  const title = selected.title || metadata.title || textOf(articleElement.querySelector('h1,h2,h3'));
  cleanArticleBoundary(articleElement, siteRule);
  removeDuplicateLeadingTitle(articleElement, title);
  cleanDocument(contentDom.window.document, { siteRule });
  let images = processArticleImages(articleElement, originalUrl, siteRule);
  if (!images.length) {
    const salvaged = salvageBodyImages(sourceDocument, originalUrl);
    if (salvaged.length) {
      images = salvaged;
      for (const image of salvaged) {
        articleElement.insertAdjacentHTML(
          'beforeend',
          `<figure><img src="${escapeAttribute(image.originalUrl)}" alt="${escapeAttribute(image.alt ?? '')}">${
            image.caption ? `<figcaption>${escapeHtml(image.caption)}</figcaption>` : ''
          }</figure>`
        );
      }
    }
  }
  const contentHtml = articleElement.innerHTML;
  const textContent = textOf(articleElement);
  const quality = assessArticleQuality(articleElement, title, images);

  if (!textContent && images.length === 0) {
    throw new ExtractionError('正文为空，无法继续预览或导出。', originalUrl);
  }

  return {
    originalUrl,
    title,
    author: selected.author || metadata.author || null,
    source: selected.source || metadata.source || null,
    siteName: metadata.siteName,
    publishedTime: selected.publishedTime || metadata.publishedTime || null,
    excerpt: selected.excerpt || metadata.excerpt || null,
    contentHtml,
    textContent,
    images,
    extractedAt: new Date().toISOString(),
    extractionMethod: selected.method,
    quality,
  };
}

function extractWithSiteRule(document, siteRule, metadata, originalUrl) {
  if (!siteRule) return null;
  try {
    const containers = bestRuleContainers(document, siteRule, metadata.title);
    const container = containers[0]?.element ?? null;
    if (!container) return null;
    const title = textOf(firstMatchingElement(document, siteRule.titleSelectors)) || metadata.title;
    const mergedMetadata = extractMetadata(document, siteRule);
    const metrics = scoreElement(container, title);
    return {
      method: `site-rule:${siteRule.id}`,
      title,
      author: mergedMetadata.author,
      source: mergedMetadata.source,
      publishedTime: mergedMetadata.publishedTime,
      excerpt: mergedMetadata.excerpt,
      contentHtml: container.innerHTML,
      textContent: textOf(container),
      selectionScore: metrics.score + 35,
    };
  } catch {
    return null;
  }
}

function bestRuleContainers(document, siteRule, title) {
  const seen = new Set();
  const candidates = [];
  for (const selector of siteRule.contentSelectors ?? []) {
    for (const element of document.querySelectorAll(selector)) {
      if (seen.has(element)) continue;
      seen.add(element);
      const metrics = scoreElement(element, title);
      if (metrics.textLength < 30 && metrics.paragraphs === 0) continue;
      if (metrics.noiseHits >= 2 && metrics.paragraphs < 2) continue;
      candidates.push({ element, ...metrics });
    }
  }
  return candidates.sort((a, b) => b.score - a.score);
}

function extractWithReadability(document, metadata, originalUrl) {
  try {
    const cloned = document.cloneNode(true);
    const article = new Readability(cloned, {
      charThreshold: 40,
      keepClasses: false,
    }).parse();
    if (!article?.content || !article?.textContent?.trim()) return null;
    const dom = new JSDOM(`<article>${article.content}</article>`, { url: originalUrl });
    const element = dom.window.document.querySelector('article');
    const metrics = scoreElement(element, article.title || metadata.title);
    return {
      method: 'readability',
    title: article.title || metadata.title || textOf(element.querySelector('h1,h2,h3')) || '',
      author: article.byline || metadata.author || null,
      source: metadata.source,
      publishedTime: metadata.publishedTime,
      excerpt: article.excerpt || metadata.excerpt,
      contentHtml: article.content,
      textContent: article.textContent,
      selectionScore: metrics.score + element.querySelectorAll('img').length * 18,
    };
  } catch {
    return null;
  }
}

function extractWithCandidateScoring(document, metadata, originalUrl) {
  const [best] = scoreArticleCandidates(document, metadata.title);
  if (!best) return null;
  const title = textOf(best.element.querySelector('h1,h2')) || metadata.title || '';
  return {
    method: 'candidate-score',
    title,
    author: metadata.author,
    source: metadata.source,
    publishedTime: metadata.publishedTime,
    excerpt: metadata.excerpt,
    contentHtml: best.element.innerHTML,
    textContent: textOf(best.element),
    selectionScore: best.score + best.images * 60 + 80,
  };
}

function extractMetadata(document, siteRule = null) {
  const meta = (selector) => document.querySelector(selector)?.getAttribute('content')?.trim() || null;
  const title =
    textOf(firstMatchingElement(document, siteRule?.titleSelectors ?? [])) ||
    meta('meta[property="og:title"], meta[name="twitter:title"]') ||
    normalizeTitle(document.querySelector('title')?.textContent);
  const infoText = collectInfoText(document, siteRule);

  return {
    title,
    author:
      meta('meta[name="author"], meta[property="article:author"]') ||
      textFromSelectors(document, siteRule?.authorSelectors) ||
      matchInfo(infoText, /(?:作者|撰文|记者)[:：]\s*([^\s　|，。]+)/),
    source:
      meta('meta[name="source"], meta[name="mediaid"]') ||
      textFromSelectors(document, siteRule?.sourceSelectors, /来源[:：]\s*([^\s　|，。]+)/) ||
      matchInfo(infoText, /来源[:：]\s*([^\s　|，。]+)/) ||
      meta('meta[property="og:site_name"]'),
    siteName: meta('meta[property="og:site_name"], meta[name="application-name"]') || siteNameFromUrl(document.URL),
    publishedTime:
      meta('meta[property="article:published_time"], meta[name="publishdate"], meta[name="pubdate"], meta[name="date"]') ||
      textFromSelectors(document, siteRule?.publishedTimeSelectors, /(?:时间|发布时间|发布日期)[:：]?\s*([0-9]{4}[-年/][0-9]{1,2}[-月/][0-9]{1,2}(?:日)?(?:\s+[0-9]{1,2}:[0-9]{2}(?::[0-9]{2})?)?)/) ||
      matchInfo(infoText, /(?:时间|发布时间|发布日期)[:：]?\s*([0-9]{4}[-年/][0-9]{1,2}[-月/][0-9]{1,2}(?:日)?(?:\s+[0-9]{1,2}:[0-9]{2}(?::[0-9]{2})?)?)/),
    excerpt: meta('meta[name="description"], meta[property="og:description"]'),
  };
}

function collectInfoText(document, siteRule) {
  const selectors = [
    ...(siteRule?.sourceSelectors ?? []),
    ...(siteRule?.publishedTimeSelectors ?? []),
    '.info',
    '.meta',
    '.source',
    '.date',
    '.time',
    '.article-info',
  ];
  return selectors.map((selector) => textOf(document.querySelector(selector))).filter(Boolean).join(' | ');
}

function textFromSelectors(document, selectors = [], pattern = null) {
  for (const selector of selectors ?? []) {
    const text = textOf(document.querySelector(selector));
    if (!text) continue;
    if (!pattern) return cleanupMetadataText(text);
    const matched = text.match(pattern);
    if (matched?.[1]) return cleanupMetadataText(matched[1]);
  }
  return null;
}

function matchInfo(text, pattern) {
  const matched = compactText(text).match(pattern);
  return matched?.[1] ? cleanupMetadataText(matched[1]) : null;
}

function cleanupMetadataText(text) {
  return compactText(text)
    .replace(/^(来源|作者|时间|发布时间|发布日期)[:：]\s*/, '')
    .replace(/[|｜].*$/, '')
    .trim();
}

function normalizeTitle(title) {
  return compactText(title).replace(/\s*[-_|｜].*$/, '') || null;
}

function siteNameFromUrl(url) {
  try {
    return new URL(url).hostname.replace(/^www\d?\./, '');
  } catch {
    return null;
  }
}

function salvageBodyImages(document, originalUrl) {
  const root = document.querySelector('article, main, .article, .content, #content') ?? document.body;
  const result = [];
  for (const img of root.querySelectorAll('img')) {
    const raw = img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-original');
    if (!raw) continue;
    const marker = `${raw} ${img.getAttribute('alt') ?? ''} ${img.getAttribute('title') ?? ''}`;
    if (/qrcode|qr[-_]?code|logo|share|weixin|wx|icon|button|广告|二维码|扫码|分享/i.test(marker)) continue;
    try {
      result.push({
        originalUrl: new URL(raw, originalUrl).href,
        localPath: null,
        alt: img.getAttribute('alt') || null,
        caption: img.closest('figure')?.querySelector('figcaption')?.textContent?.trim() || null,
        keep: true,
      });
    } catch {
      // Ignore a single bad image URL; article extraction can still succeed.
    }
  }
  return result;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeAttribute(value) {
  return escapeHtml(value);
}
