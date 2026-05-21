import { baseCss, renderDocument } from '../shared.js';

export const archiveCleanTemplate = {
  id: 'archive-clean',
  name: '简洁存档模板',
  description: '适合资料归档，样式克制，重点展示标题、来源、时间、正文和原文链接。',
  defaultStyle: {
    density: 'plain',
    margin: 'medium',
    emphasis: 'archive',
  },
  render(article, settings) {
    return renderDocument(
      article,
      settings,
      this,
      baseCss(settings, {
        maxWidth: settings.contentWidth === 'wide' ? '820px' : settings.contentWidth === 'narrow' ? '640px' : '720px',
        color: '#111827',
        paragraphMargin: settings.paragraphSpacing === 'wide' ? '0 0 1.15em' : settings.paragraphSpacing === 'compact' ? '0 0 0.65em' : '0 0 0.85em',
        imageMargin: '10px auto',
        figureMargin: '1em 0',
        titleMargin: '0 0 12px',
        titleSize: '1.55em',
        titleExtra: 'font-weight: 700;',
        mainExtra: 'border-top: 3px solid #111827; padding-top: 18px;',
        metaColor: '#4b5563',
        metaMarginBottom: '20px',
        sourceMarginTop: '28px',
      })
    );
  },
};
