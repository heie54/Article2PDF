import chardet from 'chardet';
import iconv from 'iconv-lite';
import { fetch } from 'undici';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 Article2PDF/0.1';

const FALLBACK_ENCODING = 'utf-8';

export class FetchError extends Error {
  constructor(message, details = null) {
    super(message);
    this.name = 'FetchError';
    this.code = 'FETCH_ERROR';
    this.details = details;
  }
}

export class DecodeError extends Error {
  constructor(message, details = null) {
    super(message);
    this.name = 'DecodeError';
    this.code = 'DECODE_ERROR';
    this.details = details;
  }
}

export async function fetchHtml(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new FetchError('请输入有效的网页 URL。', url);
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new FetchError('仅支持 http 和 https 网页地址。', parsed.protocol);
  }

  let response;
  try {
    response = await fetch(parsed.href, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.7',
      },
      redirect: 'follow',
    });
  } catch (error) {
    throw new FetchError('网页抓取失败，请检查网络或 URL。', String(error?.message ?? error));
  }

  if (!response.ok) {
    throw new FetchError(`网页请求失败：HTTP ${response.status}`, response.statusText);
  }

  const contentType = response.headers.get('content-type') ?? '';
  const arrayBuffer = await response.arrayBuffer();
  const decoded = decodeHtml(Buffer.from(arrayBuffer), { contentType });

  return {
    url: response.url || parsed.href,
    html: decoded.html,
    encoding: decoded.encoding,
    contentType,
  };
}

export function decodeHtml(buffer, { contentType = '' } = {}) {
  const candidates = [
    detectEncodingFromHeader(contentType),
    detectEncodingFromMeta(buffer),
    normalizeEncoding(chardet.detect(buffer)),
    FALLBACK_ENCODING,
  ].filter(Boolean);

  const encoding = candidates[0];

  try {
    return {
      encoding,
      html: iconv.decode(buffer, encoding),
    };
  } catch (error) {
    throw new DecodeError('网页编码解析失败。', String(error?.message ?? error));
  }
}

export function detectEncodingFromHeader(contentType) {
  const match = /charset\s*=\s*["']?([^;"'\s]+)/i.exec(contentType);
  return normalizeEncoding(match?.[1]);
}

export function detectEncodingFromMeta(buffer) {
  const head = buffer.subarray(0, Math.min(buffer.length, 4096)).toString('latin1');
  const charsetMatch = /<meta[^>]+charset\s*=\s*["']?\s*([^"'>\s/;]+)/i.exec(head);
  if (charsetMatch?.[1]) {
    return normalizeEncoding(charsetMatch[1]);
  }

  const contentTypeMatch = /<meta[^>]+http-equiv\s*=\s*["']?content-type["']?[^>]+content\s*=\s*["'][^"']*charset\s*=\s*([^"'\s;]+)/i.exec(head);
  return normalizeEncoding(contentTypeMatch?.[1]);
}

function normalizeEncoding(value) {
  if (!value) return null;
  const lower = String(value).trim().toLowerCase();
  if (lower === 'gb2312' || lower === 'gb18030') return lower;
  if (lower === 'gbk' || lower === 'cp936') return 'gbk';
  if (lower === 'utf8') return 'utf-8';
  if (iconv.encodingExists(lower)) return lower;
  return null;
}
