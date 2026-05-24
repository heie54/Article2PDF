import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('preview CSS keeps wide article tables inside the editable paper', () => {
  assert.match(
    css,
    /\.article-content table \{[^}]*width: 100% !important;[^}]*max-width: 100% !important;[^}]*table-layout: fixed;/s
  );
  assert.match(css, /\.article-content col,\s*\.article-content colgroup \{[^}]*width: auto !important;/s);
  assert.match(
    css,
    /\.article-content th,\s*\.article-content td \{[^}]*width: auto !important;[^}]*white-space: normal !important;[^}]*overflow-wrap: anywhere;/s
  );
});
