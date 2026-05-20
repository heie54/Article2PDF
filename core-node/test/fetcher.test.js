import test from 'node:test';
import assert from 'node:assert/strict';
import iconv from 'iconv-lite';
import { decodeHtml, detectEncodingFromMeta } from '../src/fetcher/index.js';

test('detects meta charset from html bytes', () => {
  const html = '<html><head><meta http-equiv="Content-Type" content="text/html; charset=gb2312"></head></html>';

  assert.equal(detectEncodingFromMeta(Buffer.from(html)), 'gb2312');
});

test('decodes gbk html into utf8 text', () => {
  const source = '<html><head><meta charset="gbk"></head><body>人民日报</body></html>';
  const buffer = iconv.encode(source, 'gbk');

  const decoded = decodeHtml(buffer, {
    contentType: 'text/html; charset=gbk',
  });

  assert.equal(decoded.encoding, 'gbk');
  assert.match(decoded.html, /人民日报/);
});
