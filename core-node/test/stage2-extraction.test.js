import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { extractArticleFromHtml } from '../src/extractor/index.js';
import { findSiteRule } from '../src/site-rules/index.js';
import { scoreArticleCandidates } from '../src/scorer/index.js';

const longChineseText =
  '这是第一段正文内容，围绕政策背景、实施路径和社会反响展开，包含完整语义和足够长度，用来模拟中文新闻网站的主体段落。';

test('site rules cover priority Chinese news domains', () => {
  for (const host of [
    'qstheory.cn',
    'xinhuanet.com',
    'www3.xinhuanet.com',
    'cnr.cn',
    'people.com.cn',
    'gov.cn',
    'cctv.com',
  ]) {
    assert.ok(findSiteRule(`https://${host}/article/1`), host);
  }
});

test('extracts with site rule, removes duplicate title and trims tail noise', () => {
  const html = `
    <!doctype html>
    <html>
      <head>
        <title>推动高质量发展取得新成效 - 新华网</title>
        <meta property="og:site_name" content="新华网">
      </head>
      <body>
        <div class="top-nav">首页 新闻 客户端</div>
        <main>
          <h1 class="title">推动高质量发展取得新成效</h1>
          <div class="info">来源：新华社 时间：2026-05-20 10:30 作者：李明</div>
          <div id="detail">
            <h1>推动高质量发展取得新成效</h1>
            <p>${longChineseText}</p>
            <p>${longChineseText}第二段继续说明主要事实和现场情况，保持正文信息密度。</p>
            <figure>
              <img src="/news/main.jpg" alt="会议现场">
              <figcaption>会议现场。新华社记者 摄</figcaption>
            </figure>
            <p>${longChineseText}第三段提供更多背景，确保候选区评分可以识别为正文。</p>
            <p>责任编辑：王强</p>
            <div class="related"><a href="/r1">相关阅读</a><a href="/r2">推荐阅读</a></div>
            <p>版权声明：转载本文请注明来源。</p>
          </div>
        </main>
        <div class="share">分享到：微信 微博</div>
      </body>
    </html>
  `;

  const article = extractArticleFromHtml(html, 'https://www.xinhuanet.com/politics/2026-05/20/c_1.htm');

  assert.equal(article.title, '推动高质量发展取得新成效');
  assert.equal(article.source, '新华社');
  assert.equal(article.author, '李明');
  assert.equal(article.publishedTime, '2026-05-20 10:30');
  assert.equal((article.contentHtml.match(/推动高质量发展取得新成效/g) || []).length, 0);
  assert.doesNotMatch(article.textContent, /相关阅读|推荐阅读|版权声明|分享到/);
  assert.equal(article.images.length, 1);
  assert.equal(article.images[0].keep, true);
  assert.equal(article.quality.level, 'good');
});

test('candidate scoring favors long body over link-heavy recommendation blocks', () => {
  const dom = new JSDOM(`
    <body>
      <div class="recommend"><a>推荐阅读</a><a>热点新闻</a><a>更多精彩</a></div>
      <section class="article-content">
        <p>${longChineseText}</p>
        <p>${longChineseText}</p>
        <p>${longChineseText}</p>
      </section>
    </body>
  `);

  const [best] = scoreArticleCandidates(dom.window.document, '测试标题');

  assert.equal(best.element.className, 'article-content');
  assert.ok(best.score > 100);
});

test('falls back to candidate scoring and reports low quality for short content', () => {
  const html = `
    <html><body>
      <div class="layout">
        <div class="crumb">当前位置：首页 &gt; 新闻</div>
        <div class="content">
          <h1>短文章</h1>
          <p>正文太短。</p>
        </div>
        <div class="side"><a>热门文章</a><a>猜你喜欢</a></div>
      </div>
    </body></html>
  `;

  const article = extractArticleFromHtml(html, 'https://example.com/a');

  assert.equal(article.title, '短文章');
  assert.equal(article.quality.level, 'low');
  assert.ok(article.quality.warnings.includes('TEXT_TOO_SHORT'));
});

test('filters obvious non-article images but preserves uncertain body images', () => {
  const html = `
    <html><body>
      <article>
        <h1>图片测试</h1>
        <p>${longChineseText}</p>
        <img src="/logo.png" alt="网站logo" width="80" height="30">
        <p>${longChineseText}</p>
        <img src="/photo.jpg" alt="现场图片" width="640" height="360">
        <div class="share"><img src="/wx-qrcode.png" alt="扫描二维码"></div>
        <p>${longChineseText}</p>
      </article>
    </body></html>
  `;

  const article = extractArticleFromHtml(html, 'https://example.com/a');

  assert.equal(article.images.length, 1);
  assert.equal(article.images[0].originalUrl, 'https://example.com/photo.jpg');
  assert.doesNotMatch(article.contentHtml, /logo\.png|wx-qrcode\.png/);
});

test('does not choose qrcode share blocks before the real article body', () => {
  const html = `
    <html>
      <head><title>求是网评论员：好政绩面面观之三：既要抓好经济增长，也要办好民生实事</title></head>
      <body>
        <div class="content">
          <p>扫描二维码分享到手机</p>
          <img src="/qrcode.png" alt="扫描二维码">
          <p>微信分享</p>
        </div>
        <div class="articlebox">
          <h1>求是网评论员：好政绩面面观之三：既要抓好经济增长，也要办好民生实事</h1>
          <div class="info">2026-04-21 来源：求是网</div>
          <div class="content">
            <p>民生是人民幸福之基、社会和谐之本。推动高质量发展，既要看经济增长的速度，也要看群众获得感的成色。</p>
            <p>各地区各部门要坚持以人民为中心的发展思想，把就业、教育、医疗、养老等民生实事办到群众心坎上。</p>
            <p>衡量政绩不能只看一时一地的数据变化，还要看发展是否可持续、群众是否真正受益。</p>
          </div>
        </div>
      </body>
    </html>
  `;

  const article = extractArticleFromHtml(html, 'https://www.qstheory.cn/qshyjx/2026-04/21/c_113.htm');

  assert.match(article.textContent, /民生是人民幸福之基/);
  assert.doesNotMatch(article.textContent, /扫描二维码|微信分享/);
  assert.doesNotMatch(article.contentHtml, /qrcode\.png/);
});

test('removes nested duplicate title from selected article content', () => {
  const title = '求是网评论员：好政绩面面观之三：既要抓好经济增长，也要办好民生实事';
  const html = `
    <html>
      <head><title>${title}</title></head>
      <body>
        <div class="articlebox">
          <h1>${title}</h1>
          <div class="content">
            <div class="inner">
              <h2>${title}</h2>
              <p>第一段正文内容足够完整，用来说明这篇文章的真实正文已经开始，不应再保留重复标题。</p>
              <p>第二段正文继续展开事实、观点和背景，保证提取结果有正常的段落结构。</p>
              <p>第三段正文补充政策含义和现实要求，形成稳定的正文候选区。</p>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;

  const article = extractArticleFromHtml(html, 'https://www.qstheory.cn/qshyjx/2026-04/21/c_114.htm');

  assert.equal(article.title, title);
  assert.equal((article.contentHtml.match(new RegExp(title, 'g')) || []).length, 0);
  assert.match(article.textContent, /第一段正文内容足够完整/);
});
