import { renderArticleHtml } from './registry.js';

export function generateCleanHtml(article, settings) {
  return renderArticleHtml(article, settings);
}

export { DEFAULT_TEMPLATE_ID, getArticleTemplate, getArticleTemplates, renderArticleHtml } from './registry.js';
