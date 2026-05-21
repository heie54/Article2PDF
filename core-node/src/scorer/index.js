import { chineseLength, markerOf, punctuationCount, textOf, textSimilarity } from '../text-utils/index.js';

const BODY_MARKERS = [
  /article/i,
  /content/i,
  /main/i,
  /detail/i,
  /正文/,
  /内容/,
  /TRS_Editor/i,
];

const NOISE_MARKERS = [
  /nav|menu|footer|sidebar|share|social|comment|recommend|related|breadcrumb/i,
  /ad(s|vert|vertisement)?/i,
  /二维码|分享|评论|推荐|相关阅读|热门|导航|页脚|侧栏|面包屑/,
];

const CANDIDATE_SELECTOR =
  'article, main, section, div, [class*="article"], [class*="content"], [id*="article"], [id*="content"], [id*="detail"]';

export function scoreArticleCandidates(document, title = '') {
  const seen = new Set();
  const candidates = [];

  for (const element of document.querySelectorAll(CANDIDATE_SELECTOR)) {
    if (seen.has(element)) continue;
    seen.add(element);
    const metrics = scoreElement(element, title);
    if (metrics.textLength >= 8 || metrics.paragraphs > 0 || metrics.images > 0) {
      candidates.push({ element, ...metrics });
    }
  }

  return candidates.sort((a, b) => b.score - a.score);
}

export function scoreElement(element, title = '') {
  const text = textOf(element);
  const textLength = chineseLength(text) || text.length;
  const paragraphs = [...element.querySelectorAll('p')].filter((p) => textOf(p).length > 8).length;
  const punctuation = punctuationCount(text);
  const images = element.querySelectorAll('img').length;
  const linkText = [...element.querySelectorAll('a')].map(textOf).join('');
  const linkRatio = text.length ? linkText.length / text.length : 0;
  const marker = markerOf(element);
  const bodyMarkerHits = BODY_MARKERS.filter((pattern) => pattern.test(marker)).length;
  const noiseHits =
    NOISE_MARKERS.filter((pattern) => pattern.test(marker)).length +
    NOISE_MARKERS.filter((pattern) => pattern.test(text.slice(0, 160))).length;
  const depth = nodeDepth(element);
  const titleSimilarity = title ? Math.max(...headTexts(element).map((head) => textSimilarity(head, title)), 0) : 0;
  const shortLinkPenalty = linkRatio > 0.35 ? linkRatio * 180 : 0;

  const score =
    Math.min(textLength, 3000) * 0.35 +
    paragraphs * 28 +
    punctuation * 4 +
    Math.min(images, 8) * 8 +
    bodyMarkerHits * 45 +
    titleSimilarity * 45 +
    Math.min(depth, 12) * 2 -
    shortLinkPenalty -
    noiseHits * 55;

  return {
    score,
    textLength,
    paragraphs,
    punctuation,
    images,
    linkRatio,
    noiseHits,
    depth,
    titleSimilarity,
  };
}

function headTexts(element) {
  const heads = [...element.querySelectorAll('h1,h2,h3')].slice(0, 3).map(textOf);
  const firstParagraph = element.querySelector('p');
  if (firstParagraph) heads.push(textOf(firstParagraph));
  return heads.filter(Boolean);
}

function nodeDepth(element) {
  let depth = 0;
  let node = element;
  while (node?.parentElement) {
    depth += 1;
    node = node.parentElement;
  }
  return depth;
}
