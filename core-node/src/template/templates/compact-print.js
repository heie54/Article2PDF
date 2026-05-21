import { baseCss, MARGIN_MAP, renderDocument } from '../shared.js';

export const compactPrintTemplate = {
  id: 'compact-print',
  name: '紧凑打印模板',
  description: '适合节省纸张，页边距、字号、段落和图片间距更紧凑。',
  defaultStyle: {
    density: 'compact',
    margin: 'small',
    emphasis: 'paper-saving',
  },
  render(article, settings) {
    const compactFontSize = `${Math.max(12, Number(settings.fontSize) - 1)}px`;
    const compactLineHeight = Math.max(1.35, Number(settings.lineHeight) - 0.15);

    return renderDocument(
      article,
      settings,
      this,
      baseCss(settings, {
        margin: settings.marginSize === 'large' ? MARGIN_MAP.medium : MARGIN_MAP.small,
        maxWidth: settings.contentWidth === 'wide' ? '760px' : settings.contentWidth === 'narrow' ? '620px' : '700px',
        fontSize: compactFontSize,
        lineHeight: compactLineHeight,
        paragraphMargin: settings.paragraphSpacing === 'wide' ? '0 0 0.85em' : settings.paragraphSpacing === 'standard' ? '0 0 0.65em' : '0 0 0.45em',
        imageMargin: '8px auto',
        figureMargin: '0.75em 0',
        titleMargin: '0 0 9px',
        titleSize: '1.55em',
        metaMarginBottom: '14px',
        sourceMarginTop: '16px',
      })
    );
  },
};
