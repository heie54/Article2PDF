export function compactText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

export function compactChineseText(value) {
  return String(value ?? '').replace(/[\s\u3000]+/g, '').trim();
}

export function chineseLength(value) {
  return (String(value ?? '').match(/[\u3400-\u9fff]/g) || []).length;
}

export function punctuationCount(value) {
  return (String(value ?? '').match(/[，。！？；：、“”‘’《》（）,.!?;:]/g) || []).length;
}

export function normalizeForSimilarity(value) {
  return compactChineseText(value)
    .replace(/[^\u3400-\u9fff\w]/g, '')
    .replace(/[-_—|].*$/g, '')
    .toLowerCase();
}

export function textSimilarity(a, b) {
  const left = normalizeForSimilarity(a);
  const right = normalizeForSimilarity(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (left.includes(right) || right.includes(left)) {
    return Math.min(left.length, right.length) / Math.max(left.length, right.length);
  }

  const grams = (text) => {
    const result = new Set();
    for (let index = 0; index < text.length - 1; index += 1) {
      result.add(text.slice(index, index + 2));
    }
    return result;
  };
  const aGrams = grams(left);
  const bGrams = grams(right);
  if (!aGrams.size || !bGrams.size) return 0;
  let overlap = 0;
  for (const gram of aGrams) {
    if (bGrams.has(gram)) overlap += 1;
  }
  return overlap / Math.max(aGrams.size, bGrams.size);
}

export function textOf(element) {
  return compactText(element?.textContent ?? '');
}

export function markerOf(element) {
  if (!element?.getAttribute) return '';
  return compactText(
    `${element.getAttribute('class') ?? ''} ${element.getAttribute('id') ?? ''} ${
      element.getAttribute('role') ?? ''
    } ${element.getAttribute('aria-label') ?? ''}`
  );
}
