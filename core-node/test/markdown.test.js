import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMarkdown } from '../src/markdown/index.js';

test('generates markdown from cleaned article document', () => {
  const markdown = generateMarkdown({
    originalUrl: 'https://example.com/news/1',
    title: '干净文章',
    author: '作者',
    source: '来源',
    siteName: '站点',
    publishedTime: '2026-05-20',
    excerpt: '文章摘要',
    contentHtml: `
      <h2>小标题</h2>
      <p>第一段正文。</p>
      <blockquote><p>引用内容。</p></blockquote>
      <ul><li>列表一</li><li>列表二</li></ul>
      <pre><code>const ok = true;</code></pre>
      <figure><img src="https://example.com/a.jpg" alt="配图"><figcaption>图片说明</figcaption></figure>
    `,
  });

  assert.match(markdown, /^# 干净文章/m);
  assert.match(markdown, /来源：站点/);
  assert.match(markdown, /作者：作者/);
  assert.match(markdown, /发布时间：2026-05-20/);
  assert.match(markdown, /原文链接：https:\/\/example\.com\/news\/1/);
  assert.match(markdown, /^### 小标题/m);
  assert.match(markdown, /第一段正文。/);
  assert.match(markdown, /^> 引用内容。/m);
  assert.match(markdown, /^- 列表一/m);
  assert.match(markdown, /```[\s\S]*const ok = true;[\s\S]*```/);
  assert.match(markdown, /!\[配图\]\(https:\/\/example.com\/a.jpg\)/);
  assert.match(markdown, /\*图片说明\*/);
});

test('does not include original page noise when article document is clean', () => {
  const markdown = generateMarkdown({
    originalUrl: 'https://example.com/news/1',
    title: '正文',
    contentHtml: '<p>正文内容。</p>',
  });

  assert.match(markdown, /正文内容/);
  assert.doesNotMatch(markdown, /二维码|分享到|推荐阅读|导航|页脚/);
});
