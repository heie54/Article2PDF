import { Readability } from '@mozilla/readability';
import { JSDOM } from 'jsdom';
import { cleanDocument } from '../cleaner/index.js';

export class ExtractionError extends Error {
  constructor(message, details = null) {
    super(message);
    this.name = 'ExtractionError';
    this.code = 'EXTRACTION_ERROR';
    this.details = details;
  }
}

export function extractArticleFromHtml(html, originalUrl) {
  const dom = new JSDOM(html, { url: originalUrl });
  const { document } = dom.window;
  const metadata = extractMetadata(document);

  cleanDocument(document);

  const article = new Readability(document, {
    charThreshold: 80,
    keepClasses: false,
  }).parse();

  if (!article?.content || !article?.textContent?.trim()) {
    throw new ExtractionError('未能识别到有效的文章正文。', originalUrl);
  }

  const contentDom = new JSDOM(`<article>${article.content}</article>`, { url: originalUrl });
  const images = collectImages(contentDom.window.document, originalUrl);

  return {
    originalUrl,
    title: article.title || metadata.title || '',
    author: article.byline || metadata.author || null,
    source: metadata.source,
    siteName: metadata.siteName,
    publishedTime: metadata.publishedTime,
    excerpt: article.excerpt || metadata.excerpt,
    contentHtml: contentDom.window.document.querySelector('article')?.innerHTML ?? article.content,
    textContent: article.textContent.trim(),
    images,
    extractedAt: new Date().toISOString(),
  };
}

function extractMetadata(document) {
  const meta = (selector) => document.querySelector(selector)?.getAttribute('content')?.trim() || null;
  return {
    title: document.querySelector('title')?.textContent?.trim() || null,
    author: meta('meta[name="author"], meta[property="article:author"]'),
    source: meta('meta[name="source"], meta[name="mediaid"], meta[property="og:site_name"]'),
    siteName: meta('meta[property="og:site_name"], meta[name="application-name"]'),
    publishedTime: meta('meta[property="article:published_time"], meta[name="publishdate"], meta[name="pubdate"], meta[name="date"]'),
    excerpt: meta('meta[name="description"], meta[property="og:description"]'),
  };
}

function collectImages(document, baseUrl) {
  return [...document.querySelectorAll('img')]
    .map((img) => {
      const raw = img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-original');
      if (!raw) return null;
      let originalUrl = raw;
      try {
        originalUrl = new URL(raw, baseUrl).href;
        img.setAttribute('src', originalUrl);
      } catch {
        return null;
      }
      return {
        originalUrl,
        localPath: null,
        alt: img.getAttribute('alt') || null,
        caption: findCaption(img),
        keep: true,
      };
    })
    .filter(Boolean);
}

function findCaption(img) {
  const figure = img.closest('figure');
  return figure?.querySelector('figcaption')?.textContent?.trim() || null;
}
