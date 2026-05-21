import type { FormattingSettings } from './types';

export const DEFAULT_FORMATTING_SETTINGS: FormattingSettings = {
  templateId: 'standard-reading',
  pageSize: 'A4',
  marginSize: 'medium',
  fontFamily: 'system',
  fontSize: 16,
  lineHeight: 1.7,
  keepImages: true,
  showSourceUrl: true,
  showExportTime: true,
  paragraphSpacing: 'standard',
  firstLineIndent: false,
  contentWidth: 'standard',
  centerTitle: false,
  showExcerpt: false,
  monochrome: false,
  showHeader: false,
  headerContent: 'title',
  showFooter: false,
  footerContent: 'page-number',
  pageNumberMode: 'none',
  imageMaxWidth: 'fit',
  imageAlign: 'center',
  showCaptions: true,
  imageSpacing: 'standard',
  imageFailureMode: 'hide',
};

export const MARGIN_OPTIONS = [
  { value: 'small', label: '小' },
  { value: 'medium', label: '中' },
  { value: 'large', label: '大' },
] as const;

export const FONT_OPTIONS = [
  { value: 'system', label: '系统默认' },
  { value: 'microsoft-yahei', label: '微软雅黑' },
  { value: 'simsun', label: '宋体' },
] as const;

export const FONT_SIZE_OPTIONS = [14, 16, 18, 20] as const;
export const LINE_HEIGHT_OPTIONS = [1.5, 1.7, 2] as const;

export const PARAGRAPH_SPACING_OPTIONS = [
  { value: 'compact', label: '紧凑' },
  { value: 'standard', label: '标准' },
  { value: 'wide', label: '宽松' },
] as const;

export const CONTENT_WIDTH_OPTIONS = [
  { value: 'narrow', label: '窄' },
  { value: 'standard', label: '标准' },
  { value: 'wide', label: '宽' },
] as const;

export const HEADER_CONTENT_OPTIONS = [
  { value: 'title', label: '文章标题' },
  { value: 'site', label: '来源或站点名' },
  { value: 'blank', label: '空白' },
] as const;

export const FOOTER_CONTENT_OPTIONS = [
  { value: 'page-number', label: '页码' },
  { value: 'source-url', label: '原文链接' },
  { value: 'export-time', label: '导出时间' },
  { value: 'page-source', label: '页码 + 来源' },
  { value: 'page-export-time', label: '页码 + 导出时间' },
] as const;

export const PAGE_NUMBER_OPTIONS = [
  { value: 'none', label: '不显示' },
  { value: 'simple', label: '简单页码' },
  { value: 'current-total', label: '当前页 / 总页数' },
] as const;

export const IMAGE_WIDTH_OPTIONS = [
  { value: 'small', label: '小' },
  { value: 'medium', label: '中' },
  { value: 'large', label: '大' },
  { value: 'fit', label: '原始适配' },
] as const;

export const IMAGE_ALIGN_OPTIONS = [
  { value: 'left', label: '左对齐' },
  { value: 'center', label: '居中' },
  { value: 'right', label: '右对齐' },
] as const;

export const IMAGE_SPACING_OPTIONS = [
  { value: 'compact', label: '紧凑' },
  { value: 'standard', label: '标准' },
  { value: 'wide', label: '宽松' },
] as const;

export const IMAGE_FAILURE_OPTIONS = [
  { value: 'hide', label: '跳过图片' },
  { value: 'placeholder', label: '显示占位提示' },
] as const;

export function normalizeFormattingSettings(value: Partial<FormattingSettings> | null | undefined): FormattingSettings {
  const input = value ?? {};
  return {
    ...DEFAULT_FORMATTING_SETTINGS,
    ...input,
    templateId: allowed(input.templateId, ['standard-reading', 'compact-print', 'archive-clean'], DEFAULT_FORMATTING_SETTINGS.templateId),
    pageSize: 'A4',
    marginSize: allowed(input.marginSize, ['small', 'medium', 'large'], DEFAULT_FORMATTING_SETTINGS.marginSize),
    fontFamily: allowed(input.fontFamily, ['system', 'microsoft-yahei', 'simsun'], DEFAULT_FORMATTING_SETTINGS.fontFamily),
    fontSize: allowed(input.fontSize, [14, 16, 18, 20], DEFAULT_FORMATTING_SETTINGS.fontSize),
    lineHeight: allowed(input.lineHeight, [1.5, 1.7, 2], DEFAULT_FORMATTING_SETTINGS.lineHeight),
    keepImages: typeof input.keepImages === 'boolean' ? input.keepImages : DEFAULT_FORMATTING_SETTINGS.keepImages,
    showSourceUrl: typeof input.showSourceUrl === 'boolean' ? input.showSourceUrl : DEFAULT_FORMATTING_SETTINGS.showSourceUrl,
    showExportTime: typeof input.showExportTime === 'boolean' ? input.showExportTime : DEFAULT_FORMATTING_SETTINGS.showExportTime,
    paragraphSpacing: allowed(input.paragraphSpacing, ['compact', 'standard', 'wide'], DEFAULT_FORMATTING_SETTINGS.paragraphSpacing),
    firstLineIndent: typeof input.firstLineIndent === 'boolean' ? input.firstLineIndent : DEFAULT_FORMATTING_SETTINGS.firstLineIndent,
    contentWidth: allowed(input.contentWidth, ['narrow', 'standard', 'wide'], DEFAULT_FORMATTING_SETTINGS.contentWidth),
    centerTitle: typeof input.centerTitle === 'boolean' ? input.centerTitle : DEFAULT_FORMATTING_SETTINGS.centerTitle,
    showExcerpt: typeof input.showExcerpt === 'boolean' ? input.showExcerpt : DEFAULT_FORMATTING_SETTINGS.showExcerpt,
    monochrome: typeof input.monochrome === 'boolean' ? input.monochrome : DEFAULT_FORMATTING_SETTINGS.monochrome,
    showHeader: typeof input.showHeader === 'boolean' ? input.showHeader : DEFAULT_FORMATTING_SETTINGS.showHeader,
    headerContent: allowed(input.headerContent, ['title', 'site', 'blank'], DEFAULT_FORMATTING_SETTINGS.headerContent),
    showFooter: typeof input.showFooter === 'boolean' ? input.showFooter : DEFAULT_FORMATTING_SETTINGS.showFooter,
    footerContent: allowed(
      input.footerContent,
      ['page-number', 'source-url', 'export-time', 'page-source', 'page-export-time'],
      DEFAULT_FORMATTING_SETTINGS.footerContent
    ),
    pageNumberMode: allowed(input.pageNumberMode, ['none', 'simple', 'current-total'], DEFAULT_FORMATTING_SETTINGS.pageNumberMode),
    imageMaxWidth: allowed(input.imageMaxWidth, ['small', 'medium', 'large', 'fit'], DEFAULT_FORMATTING_SETTINGS.imageMaxWidth),
    imageAlign: allowed(input.imageAlign, ['left', 'center', 'right'], DEFAULT_FORMATTING_SETTINGS.imageAlign),
    showCaptions: typeof input.showCaptions === 'boolean' ? input.showCaptions : DEFAULT_FORMATTING_SETTINGS.showCaptions,
    imageSpacing: allowed(input.imageSpacing, ['compact', 'standard', 'wide'], DEFAULT_FORMATTING_SETTINGS.imageSpacing),
    imageFailureMode: allowed(input.imageFailureMode, ['hide', 'placeholder'], DEFAULT_FORMATTING_SETTINGS.imageFailureMode),
  };
}

function allowed<T>(value: unknown, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}
