import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCleanHtml } from '../src/template/index.js';

test('generates owned print html without original page layout', () => {
  const html = generateCleanHtml(
    {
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
    },
    {
      pageSize: 'A4',
      marginSize: 'medium',
      fontFamily: 'microsoft-yahei',
      fontSize: 16,
      lineHeight: 1.7,
      keepImages: false,
      showSourceUrl: true,
      showExportTime: true,
    }
  );

  assert.match(html, /@page/);
  assert.match(html, /干净文章/);
  assert.match(html, /https:\/\/example.com\/a/);
  assert.doesNotMatch(html, /<img /);
});
