import { archiveCleanTemplate } from './templates/archive-clean.js';
import { compactPrintTemplate } from './templates/compact-print.js';
import { standardReadingTemplate } from './templates/standard-reading.js';
import { normalizeFormattingSettings } from './settings.js';

export const DEFAULT_TEMPLATE_ID = 'standard-reading';

const TEMPLATE_REGISTRY = [standardReadingTemplate, compactPrintTemplate, archiveCleanTemplate];

export function getArticleTemplates() {
  return TEMPLATE_REGISTRY.map(({ id, name, description, defaultStyle }) => ({
    id,
    name,
    description,
    defaultStyle,
  }));
}

export function getArticleTemplate(templateId = DEFAULT_TEMPLATE_ID) {
  return (
    TEMPLATE_REGISTRY.find((template) => template.id === templateId) ??
    TEMPLATE_REGISTRY.find((template) => template.id === DEFAULT_TEMPLATE_ID)
  );
}

export function renderArticleHtml(article, settings) {
  const normalized = normalizeFormattingSettings(settings);
  const template = getArticleTemplate(normalized.templateId);
  return template.render(article, { ...normalized, templateId: template.id });
}
