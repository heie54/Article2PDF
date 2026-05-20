const STRONG_SELECTORS = [
  'script',
  'style',
  'noscript',
  'iframe',
  'form',
  'input',
  'button',
  'select',
  'textarea',
  'nav',
  'footer',
  'aside',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="contentinfo"]',
  '[aria-label="breadcrumb"]',
];

const NOISE_PATTERNS = [
  /(^|[-_\s])(share|sharing|social|wechat|weixin|qrcode|qr-code)([-_\s]|$)/i,
  /(^|[-_\s])(comment|comments|reply|recommend|related|sidebar)([-_\s]|$)/i,
  /(^|[-_\s])(nav|navbar|footer|breadcrumb|ad|ads|advertisement)([-_\s]|$)/i,
  /(分享|二维码|评论|推荐阅读|相关推荐|相关阅读|侧边栏|广告)/,
];

export function cleanDocument(document) {
  for (const selector of STRONG_SELECTORS) {
    document.querySelectorAll(selector).forEach((node) => node.remove());
  }

  document.querySelectorAll('[class], [id], [aria-label]').forEach((node) => {
    const marker = `${node.getAttribute('class') ?? ''} ${node.id ?? ''} ${node.getAttribute('aria-label') ?? ''}`;
    if (isNoiseMarker(marker) && !looksLikeArticleContainer(node)) {
      node.remove();
    }
  });

  removeEmptyNodes(document);
  return document;
}

function isNoiseMarker(marker) {
  return NOISE_PATTERNS.some((pattern) => pattern.test(marker));
}

function looksLikeArticleContainer(node) {
  const text = (node.textContent ?? '').replace(/\s+/g, '');
  const paragraphs = node.querySelectorAll?.('p')?.length ?? 0;
  const hasHeading = Boolean(node.querySelector?.('h1,h2'));
  return text.length > 300 || paragraphs >= 3 || (hasHeading && text.length > 120);
}

function removeEmptyNodes(document) {
  const candidates = [...document.querySelectorAll('div,section,span')].reverse();
  for (const node of candidates) {
    const text = (node.textContent ?? '').trim();
    if (!text && node.children.length === 0 && !node.querySelector('img,video,audio')) {
      node.remove();
    }
  }
}
