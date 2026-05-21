const COMMON_TAIL_MARKERS = [
  '责任编辑：',
  '责任编辑:',
  '编辑：',
  '编辑:',
  '审核：',
  '监制：',
  '分享到：',
  '扫描二维码',
  '版权声明',
  '网站声明',
  '转载请注明',
  '相关阅读',
  '推荐阅读',
  '更多精彩',
  '返回顶部',
  '字号：',
];

const COMMON_REMOVE_SELECTORS = [
  '.share',
  '.bdsharebuttonbox',
  '.weixin',
  '.qrcode',
  '.qr-code',
  '.ewm',
  '.recommend',
  '.related',
  '.comment',
  '.comments',
  '.ad',
  '.ads',
  '.advertisement',
  '.sidebar',
  '.right',
  '.footer',
  '.crumb',
  '.breadcrumb',
  '#share',
  '#comment',
];

const RULES = [
  {
    id: 'qstheory',
    domains: ['qstheory.cn'],
    contentSelectors: ['.article', '.articlebox', '.article-box', '.content', '#content', '.text'],
    titleSelectors: ['h1', '.title', '.article-title'],
    authorSelectors: ['meta[name="author"]', '.author'],
    sourceSelectors: ['.source', '.info', '.article-info', '.date-source'],
    publishedTimeSelectors: ['.time', '.date', '.info', '.article-info'],
  },
  {
    id: 'xinhuanet',
    domains: ['xinhuanet.com', 'www3.xinhuanet.com'],
    contentSelectors: ['#detail', '#p-detail', '.main-aticle', '.article', '.content', '.article-content'],
    titleSelectors: ['h1', '.title'],
    authorSelectors: ['.author', '.editor'],
    sourceSelectors: ['.source', '.info', '.h-info', '.article-info'],
    publishedTimeSelectors: ['.time', '.date', '.info', '.h-info', '.article-info'],
  },
  {
    id: 'cnr',
    domains: ['cnr.cn'],
    contentSelectors: ['.article-content', '.article', '.content', '#content', '.TRS_Editor'],
    titleSelectors: ['h1', '.title'],
    authorSelectors: ['.author'],
    sourceSelectors: ['.source', '.article-info', '.info'],
    publishedTimeSelectors: ['.time', '.date', '.article-info', '.info'],
  },
  {
    id: 'people',
    domains: ['people.com.cn'],
    contentSelectors: ['.rm_txt_con', '.article', '#rwb_zw', '.content', '.box_con'],
    titleSelectors: ['h1', '.title'],
    authorSelectors: ['.author'],
    sourceSelectors: ['.sou', '.source', '.info'],
    publishedTimeSelectors: ['.time', '.date', '.info'],
  },
  {
    id: 'gov',
    domains: ['gov.cn'],
    contentSelectors: ['.pages_content', '.article', '.content', '#UCAP-CONTENT', '.TRS_Editor'],
    titleSelectors: ['h1', '.article-title', '.title'],
    authorSelectors: ['.author'],
    sourceSelectors: ['.source', '.pages-date', '.article-info'],
    publishedTimeSelectors: ['.date', '.time', '.pages-date', '.article-info'],
  },
  {
    id: 'cctv',
    domains: ['cctv.com'],
    contentSelectors: ['.content_area', '.article', '.cnt_bd', '.content', '#content_area'],
    titleSelectors: ['h1', '.title'],
    authorSelectors: ['.author'],
    sourceSelectors: ['.source', '.info', '.function'],
    publishedTimeSelectors: ['.time', '.date', '.info', '.function'],
  },
].map((rule) => ({
  removeSelectors: COMMON_REMOVE_SELECTORS,
  keepSelectors: ['article', 'main', '.article', '.content', '.TRS_Editor'],
  tailMarkers: COMMON_TAIL_MARKERS,
  imageRules: {
    removeUrlPatterns: [/qrcode/i, /qr[-_]?code/i, /logo/i, /share/i, /weixin/i, /wx/i, /ad(s)?[._/-]/i],
    removeTextPatterns: [/二维码|扫码|微信|分享|logo|广告|客户端|下载/],
  },
  ...rule,
}));

export function allSiteRules() {
  return RULES;
}

export function findSiteRule(url) {
  let hostname = '';
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }

  return (
    RULES.find((rule) =>
      rule.domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))
    ) ?? null
  );
}

export function firstMatchingElement(document, selectors = []) {
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) return element;
  }
  return null;
}
