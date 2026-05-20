import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { cleanDocument } from '../src/cleaner/index.js';

test('removes strong noise nodes while preserving article content', () => {
  const dom = new JSDOM(`
    <main>
      <nav>导航</nav>
      <article>
        <h1>标题</h1>
        <p class="content">正文段落</p>
        <div class="share-tools">分享到微信</div>
        <aside>侧栏推荐</aside>
      </article>
      <footer>页脚</footer>
    </main>
  `);

  cleanDocument(dom.window.document);

  assert.equal(dom.window.document.querySelector('nav'), null);
  assert.equal(dom.window.document.querySelector('footer'), null);
  assert.equal(dom.window.document.querySelector('.share-tools'), null);
  assert.equal(dom.window.document.querySelector('aside'), null);
  assert.equal(dom.window.document.querySelector('.content')?.textContent, '正文段落');
});
