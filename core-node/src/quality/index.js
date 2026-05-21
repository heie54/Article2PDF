import { chineseLength, textOf } from '../text-utils/index.js';

const NOISE_WORDS = ['相关阅读', '推荐阅读', '猜你喜欢', '热门文章', '分享到', '二维码', '版权声明', '返回顶部', '客户端'];

export function assessArticleQuality(articleElement, title, images) {
  const text = textOf(articleElement);
  const textLength = chineseLength(text) || text.length;
  const paragraphs = [...articleElement.querySelectorAll('p')].filter((p) => textOf(p).length > 12).length;
  const linkText = [...articleElement.querySelectorAll('a')].map(textOf).join('');
  const linkRatio = text.length ? linkText.length / text.length : 0;
  const shortNavigationLines = [...articleElement.querySelectorAll('p,div,li')]
    .map(textOf)
    .filter((line) => line.length > 0 && line.length <= 8).length;
  const noiseHits = NOISE_WORDS.filter((word) => text.includes(word)).length;
  const warnings = [];

  if (textLength < 120) warnings.push('TEXT_TOO_SHORT');
  if (paragraphs < 2) warnings.push('TOO_FEW_PARAGRAPHS');
  if (linkRatio > 0.25) warnings.push('LINK_DENSITY_HIGH');
  if (!title) warnings.push('TITLE_MISSING');
  if (noiseHits >= 2) warnings.push('NOISE_WORDS_HIGH');
  if (shortNavigationLines >= 8) warnings.push('NAVIGATION_TEXT_HIGH');
  if (images.length > Math.max(10, paragraphs * 3)) warnings.push('IMAGE_COUNT_HIGH');

  const level = warnings.length >= 3 || warnings.includes('TEXT_TOO_SHORT') ? 'low' : warnings.length ? 'medium' : 'good';
  return {
    level,
    warnings,
    metrics: {
      textLength,
      paragraphs,
      linkRatio: Number(linkRatio.toFixed(3)),
      noiseHits,
      imageCount: images.length,
      shortNavigationLines,
    },
  };
}
