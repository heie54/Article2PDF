#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { fetchHtml } from './fetcher/index.js';
import { extractArticleFromHtml } from './extractor/index.js';
import { generateCleanHtml } from './template/index.js';

async function main() {
  const [command, payload] = process.argv.slice(2);

  if (command === 'extract') {
    const { url } = JSON.parse(payload ?? '{}');
    const fetched = await fetchHtml(url);
    const article = extractArticleFromHtml(fetched.html, fetched.url);
    writeJson({ ok: true, data: article });
    return;
  }

  if (command === 'extract-file') {
    const { file, url } = JSON.parse(payload ?? '{}');
    const html = await readFile(file, 'utf8');
    writeJson({ ok: true, data: extractArticleFromHtml(html, url) });
    return;
  }

  if (command === 'html') {
    const { article, settings } = JSON.parse(payload ?? '{}');
    writeJson({ ok: true, data: generateCleanHtml(article, settings) });
    return;
  }

  writeJson({
    ok: false,
    error: {
      code: 'UNKNOWN_COMMAND',
      message: `未知 Node core 命令：${command ?? ''}`,
    },
  });
  process.exitCode = 2;
}

function writeJson(value) {
  process.stdout.write(`${JSON.stringify(value)}\n`);
}

main().catch((error) => {
  writeJson({
    ok: false,
    error: {
      code: error?.code || error?.name || 'NODE_CORE_ERROR',
      message: error?.message || 'Node core 执行失败。',
      details: error?.details || null,
    },
  });
  process.exitCode = 1;
});
