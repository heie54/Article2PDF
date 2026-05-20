import test from 'node:test';
import assert from 'node:assert/strict';
import { extractArticleFromHtml } from '../src/extractor/index.js';

test('extracts a structured article document', () => {
  const html = `
    <!doctype html>
    <html>
      <head>
        <title>测试文章 - 示例网</title>
        <meta property="og:site_name" content="示例网">
        <meta name="author" content="张三">
        <meta name="description" content="这是一篇测试文章">
      </head>
      <body>
        <article>
          <h1>测试文章</h1>
          <p>第一段正文，内容足够让 Readability 识别。</p>
          <p>第二段正文，继续描述文章主题和背景信息。</p>
          <figure><img src="/photo.jpg" alt="现场图片"><figcaption>图片说明</figcaption></figure>
        </article>
      </body>
    </html>
  `;

  const article = extractArticleFromHtml(html, 'https://example.com/news/1');

  assert.equal(article.originalUrl, 'https://example.com/news/1');
  assert.match(article.title, /测试文章/);
  assert.equal(article.author, '张三');
  assert.equal(article.siteName, '示例网');
  assert.match(article.textContent, /第一段正文/);
  assert.equal(article.images[0].originalUrl, 'https://example.com/photo.jpg');
  assert.equal(article.images[0].keep, true);
});
