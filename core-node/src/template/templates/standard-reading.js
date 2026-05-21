import { baseCss, renderDocument } from '../shared.js';

export const standardReadingTemplate = {
  id: 'standard-reading',
  name: '标准阅读模板',
  description: '适合普通阅读，标题层级清晰，正文留白和图片间距较舒适。',
  defaultStyle: {
    density: 'comfortable',
    margin: 'medium',
    emphasis: 'readability',
  },
  render(article, settings) {
    return renderDocument(
      article,
      settings,
      this,
      baseCss(settings, {
        imageMargin: '14px auto',
        figureMargin: '1.2em 0',
        titleSize: '1.8em',
      })
    );
  },
};
