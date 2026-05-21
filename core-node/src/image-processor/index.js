import { markerOf, textOf } from '../text-utils/index.js';

const NOISE_URL = [/qrcode/i, /qr[-_]?code/i, /logo/i, /share/i, /weixin/i, /wx/i, /icon/i, /button/i, /ad(s)?[._/-]/i];
const NOISE_TEXT = [/二维码|扫码|微信|分享|logo|广告|客户端|下载|按钮/];
const NOISE_PARENT = [/share|social|qrcode|qr-code|weixin|comment|recommend|related|footer|sidebar|ad/i, /分享|二维码|广告|推荐|评论/];

export function processArticleImages(articleElement, baseUrl, siteRule = null) {
  const images = [];
  const removeUrlPatterns = [...NOISE_URL, ...(siteRule?.imageRules?.removeUrlPatterns ?? [])];
  const removeTextPatterns = [...NOISE_TEXT, ...(siteRule?.imageRules?.removeTextPatterns ?? [])];

  for (const img of [...articleElement.querySelectorAll('img')]) {
    const raw = firstImageUrl(img);
    if (!raw) {
      img.remove();
      continue;
    }

    let originalUrl;
    try {
      originalUrl = new URL(raw, baseUrl).href;
      img.setAttribute('src', originalUrl);
    } catch {
      img.remove();
      continue;
    }

    const alt = img.getAttribute('alt') || img.getAttribute('title') || null;
    const caption = findCaption(img);
    if (shouldRemoveImage(img, originalUrl, alt, removeUrlPatterns, removeTextPatterns)) {
      removeImageNode(img);
      continue;
    }

    images.push({
      originalUrl,
      localPath: null,
      alt,
      caption,
      keep: true,
    });
  }

  return images;
}

function firstImageUrl(img) {
  return (
    img.getAttribute('src') ||
    img.getAttribute('data-src') ||
    img.getAttribute('data-original') ||
    img.getAttribute('data-actualsrc') ||
    img.getAttribute('data-url')
  );
}

function shouldRemoveImage(img, url, alt, removeUrlPatterns, removeTextPatterns) {
  const text = `${alt ?? ''} ${img.getAttribute('title') ?? ''}`;
  const parentMarker = parentMarkers(img);
  const width = Number(img.getAttribute('width') || 0);
  const height = Number(img.getAttribute('height') || 0);
  const smallDecorative = width > 0 && height > 0 && (width < 120 || height < 80);
  const hasCaption = Boolean(findCaption(img));
  const nearBodyText = surroundingTextLength(img) > 30;

  if (removeUrlPatterns.some((pattern) => pattern.test(url))) return true;
  if (removeTextPatterns.some((pattern) => pattern.test(text))) return true;
  if (NOISE_PARENT.some((pattern) => pattern.test(parentMarker))) return true;
  if (smallDecorative && !hasCaption && !nearBodyText) return true;
  return false;
}

function parentMarkers(img) {
  const markers = [];
  let node = img.parentElement;
  let depth = 0;
  while (node && depth < 4) {
    markers.push(markerOf(node), textOf(node).slice(0, 40));
    node = node.parentElement;
    depth += 1;
  }
  return markers.join(' ');
}

function surroundingTextLength(img) {
  const previous = img.previousElementSibling ? textOf(img.previousElementSibling).length : 0;
  const next = img.nextElementSibling ? textOf(img.nextElementSibling).length : 0;
  const parent = img.parentElement ? textOf(img.parentElement).length : 0;
  return Math.max(previous + next, parent);
}

function removeImageNode(img) {
  const figure = img.closest('figure');
  if (figure && figure.querySelectorAll('img').length <= 1) {
    figure.remove();
  } else {
    img.remove();
  }
}

function findCaption(img) {
  const figure = img.closest('figure');
  if (figure) {
    const caption = figure.querySelector('figcaption')?.textContent?.trim();
    if (caption) return caption;
  }
  const next = img.nextElementSibling;
  if (next && /^(figcaption|span|p|div)$/i.test(next.tagName) && /图|摄|资料图片|现场/.test(textOf(next))) {
    return textOf(next);
  }
  return null;
}
