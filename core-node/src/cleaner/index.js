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
  '.bdsharebuttonbox',
  '.share',
  '.share-box',
  '.social-share',
  '.qrcode',
  '.qr-code',
  '.ewm',
  '.login',
  '.login-tip',
  '.float',
  '.fixed',
  '.backtop',
  '.go-top',
  '.print',
];

const STRONG_NOISE_PATTERNS = [
  /(^|[-_\s])(share|sharing|social|wechat|weixin|qrcode|qr-code)([-_\s]|$)/i,
  /(^|[-_\s])(comment|comments|reply|sidebar|breadcrumb|footer)([-_\s]|$)/i,
  /(^|[-_\s])(advertisement|advert|ads)([-_\s]|$)/i,
  /(分享|二维码|评论区|侧边栏|面包屑|底部版权|广告)/,
];

const WEAK_NOISE_PATTERNS = [
  /(^|[-_\s])(recommend|related|hot|popular|guess|rank|right)([-_\s]|$)/i,
  /(^|[-_\s])(nav|navbar|crumb|toolbar|font-size|fontsize|print|backtop)([-_\s]|$)/i,
  /(推荐阅读|相关推荐|相关阅读|猜你喜欢|热门文章|右侧栏|返回顶部|字号|打印|登录提示)/,
];

export function cleanDocument(document, options = {}) {
  const siteRule = options.siteRule ?? null;
  for (const selector of STRONG_SELECTORS) {
    document.querySelectorAll(selector).forEach((node) => node.remove());
  }

  for (const selector of siteRule?.removeSelectors ?? []) {
    document.querySelectorAll(selector).forEach((node) => {
      if (!matchesAny(node, siteRule.keepSelectors ?? [])) node.remove();
    });
  }

  document.querySelectorAll('[class], [id], [aria-label]').forEach((node) => {
    const marker = `${node.getAttribute('class') ?? ''} ${node.id ?? ''} ${node.getAttribute('aria-label') ?? ''}`;
    if (isStrongNoiseMarker(marker) && !looksLikeArticleContainer(node)) {
      node.remove();
      return;
    }
    if (isWeakNoiseMarker(marker) && weakNodeLooksLikeNoise(node)) {
      node.remove();
    }
  });

  document.querySelectorAll('div,section,p,figure').forEach((node) => {
    if (looksLikeQrShareBlock(node)) {
      node.remove();
    }
  });

  removeEmptyNodes(document);
  return document;
}

function isStrongNoiseMarker(marker) {
  return STRONG_NOISE_PATTERNS.some((pattern) => pattern.test(marker));
}

function isWeakNoiseMarker(marker) {
  return WEAK_NOISE_PATTERNS.some((pattern) => pattern.test(marker));
}

function looksLikeArticleContainer(node) {
  const text = (node.textContent ?? '').replace(/\s+/g, '');
  const paragraphs = node.querySelectorAll?.('p')?.length ?? 0;
  const hasHeading = Boolean(node.querySelector?.('h1,h2'));
  return text.length > 300 || paragraphs >= 3 || (hasHeading && text.length > 120);
}

function weakNodeLooksLikeNoise(node) {
  if (looksLikeArticleContainer(node)) return false;
  const text = (node.textContent ?? '').replace(/\s+/g, '');
  const links = [...(node.querySelectorAll?.('a') ?? [])].map((link) => link.textContent ?? '').join('');
  const linkRatio = text.length ? links.length / text.length : 0;
  return text.length < 180 || linkRatio > 0.35;
}

function matchesAny(node, selectors) {
  return selectors.some((selector) => {
    try {
      return node.matches?.(selector) || node.closest?.(selector);
    } catch {
      return false;
    }
  });
}

function looksLikeQrShareBlock(node) {
  if (looksLikeArticleContainer(node)) return false;
  const text = (node.textContent ?? '').replace(/\s+/g, '');
  if (!/(扫描二维码|分享到手机|微信分享|扫码分享|二维码分享)/.test(text)) return false;
  const hasQrImage = [...(node.querySelectorAll?.('img') ?? [])].some((img) => {
    const marker = `${img.getAttribute('src') ?? ''} ${img.getAttribute('alt') ?? ''} ${img.getAttribute('title') ?? ''}`;
    return /qr|qrcode|二维码|微信|weixin|wx/i.test(marker);
  });
  return hasQrImage || text.length <= 40;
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
