import { compactChineseText, textOf, textSimilarity } from '../text-utils/index.js';

const DEFAULT_TAIL_MARKERS = [
  /^责任编辑[:：\s]/,
  /^编辑[:：\s]/,
  /^审核[:：\s]/,
  /^监制[:：\s]/,
  /^分享到[:：\s]/,
  /^扫描二维码/,
  /^版权声明/,
  /^网站声明/,
  /^转载请注明/,
  /^相关阅读/,
  /^推荐阅读/,
  /^更多精彩/,
  /^返回顶部$/,
  /^打印$/,
  /^关闭$/,
  /^字号[:：]/,
];

export function cleanArticleBoundary(articleElement, siteRule = null) {
  const markers = [
    ...DEFAULT_TAIL_MARKERS,
    ...(siteRule?.tailMarkers ?? []).map((marker) => stringToMarker(marker)),
  ];
  const children = [...articleElement.children];
  const minKeepIndex = Math.max(1, Math.floor(children.length * 0.35));

  for (let index = 0; index < children.length; index += 1) {
    const child = children[index];
    const text = compactChineseText(textOf(child));
    if (!text || text.length > 80 || index < minKeepIndex) continue;
    if (!markers.some((pattern) => pattern.test(text))) continue;
    if (!tailLooksNoisy(children.slice(index))) continue;

    for (const node of children.slice(index)) {
      node.remove();
    }
    break;
  }

  removeTrailingTinyNoise(articleElement, markers);
  return articleElement;
}

export function removeDuplicateLeadingTitle(articleElement, title) {
  if (!title) return articleElement;
  const first = firstMeaningfulDescendant(articleElement);
  if (isDuplicateTitleNode(first, title)) {
    first.remove();
  }
  for (const node of [...articleElement.querySelectorAll('h1,h2,h3,p')].slice(0, 4)) {
    if (isDuplicateTitleNode(node, title)) {
      node.remove();
    }
  }
  return articleElement;
}

function isDuplicateTitleNode(node, title) {
  if (!node) return false;
  const tag = node.tagName?.toLowerCase();
  const text = textOf(node);
  if (!['h1', 'h2', 'h3', 'p', 'div'].includes(tag)) return false;
  if (text.length > Math.max(36, title.length * 1.6)) return false;
  return textSimilarity(text, title) >= 0.82;
}

function firstMeaningfulDescendant(articleElement) {
  let current = [...articleElement.children].find((child) => textOf(child) || child.querySelector('img'));
  while (current && wrapperWithSingleTextPath(current)) {
    const next = [...current.children].find((child) => textOf(child) || child.querySelector('img'));
    if (!next) break;
    current = next;
  }
  return current;
}

function wrapperWithSingleTextPath(element) {
  const tag = element.tagName?.toLowerCase();
  if (!['div', 'section', 'article', 'main'].includes(tag)) return false;
  const ownText = [...element.childNodes]
    .filter((node) => node.nodeType === 3)
    .map((node) => node.textContent?.trim() ?? '')
    .join('');
  if (ownText) return false;
  const first = [...element.children].find((child) => textOf(child) || child.querySelector('img'));
  return Boolean(first && ['div', 'section', 'article', 'main', 'h1', 'h2', 'h3', 'p'].includes(first.tagName.toLowerCase()));
}

function tailLooksNoisy(nodes) {
  const text = nodes.map(textOf).join('');
  const links = nodes.flatMap((node) => [...node.querySelectorAll('a')]).map(textOf).join('');
  const linkRatio = text.length ? links.length / text.length : 0;
  const shortNodes = nodes.filter((node) => textOf(node).length < 40).length;
  const noiseTextHits = /(相关阅读|推荐阅读|版权声明|网站声明|分享到|二维码|返回顶部|打印|关闭)/.test(text);
  return noiseTextHits || linkRatio > 0.25 || shortNodes >= Math.max(2, Math.floor(nodes.length * 0.6));
}

function removeTrailingTinyNoise(articleElement, markers) {
  let changed = true;
  while (changed) {
    changed = false;
    const last = [...articleElement.children].reverse().find((child) => textOf(child) || child.querySelector('img'));
    if (!last) return;
    const text = compactChineseText(textOf(last));
    if (text.length <= 80 && markers.some((pattern) => pattern.test(text))) {
      last.remove();
      changed = true;
    }
  }
}

function stringToMarker(marker) {
  const escaped = String(marker).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped}`);
}
