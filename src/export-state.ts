import type { AppError, ArticleDocument, ExportFormat, FormattingSettings } from './types';
import { normalizeFormattingSettings } from './formatting-settings';

export type ExportPhase =
  | 'idle'
  | 'selecting-path'
  | 'generating-content'
  | 'processing-images'
  | 'writing-file'
  | 'exporting-pdf'
  | 'success'
  | 'failed'
  | 'cancelled';

export interface ExportStatus {
  phase: ExportPhase;
  format: ExportFormat | null;
  message: string;
  path: string | null;
  canRetry: boolean;
  canUseAlternative: boolean;
}

export const IDLE_EXPORT_STATUS: ExportStatus = {
  phase: 'idle',
  format: null,
  message: '',
  path: null,
  canRetry: false,
  canUseAlternative: false,
};

export const EXPORT_FORMAT_LABEL: Record<ExportFormat, string> = {
  pdf: 'PDF',
  html: 'HTML',
  markdown: 'Markdown',
};

export function exportPhaseMessage(phase: ExportPhase, format: ExportFormat) {
  const label = EXPORT_FORMAT_LABEL[format];
  const messages: Record<ExportPhase, string> = {
    idle: '',
    'selecting-path': `请选择 ${label} 保存位置。`,
    'generating-content': `正在生成 ${label} 内容。`,
    'processing-images': '正在应用图片显示设置。',
    'writing-file': `正在写入 ${label} 文件。`,
    'exporting-pdf': '正在调用 Microsoft Edge 渲染 PDF。',
    success: `${label} 导出成功。`,
    failed: `${label} 导出失败。`,
    cancelled: `已取消 ${label} 导出。`,
  };
  return messages[phase];
}

export function validateExportRequest(
  format: ExportFormat,
  article: ArticleDocument | null,
  settings: FormattingSettings
): string | null {
  if (!article) return '请先识别文章，再进行导出。';
  if (!['pdf', 'html', 'markdown'].includes(format)) return '当前导出格式不受支持。';
  if (!article.title.trim()) return '文章标题为空，请先检查识别结果。';
  if (!article.contentHtml.trim() && !article.textContent.trim()) {
    return '正文为空，无法导出。请先检查预览或恢复原始识别结果。';
  }
  if (article.textContent.trim().length < 20) {
    return '正文内容过短，可能识别不完整。请检查预览后再导出。';
  }

  const normalized = normalizeFormattingSettings(settings);
  if (normalized.templateId !== settings.templateId) return '当前模板无效，请重新选择模板。';
  if (normalized.fontSize !== settings.fontSize || normalized.lineHeight !== settings.lineHeight) {
    return '当前排版设置无效，请调整后再导出。';
  }

  return null;
}

export function friendlyExportError(caught: unknown, format: ExportFormat): ExportStatus {
  const appError = normalizeAppError(caught);
  const messageByCode: Record<string, string> = {
    EXPORT_EMPTY_ARTICLE: '正文为空，无法导出。请检查预览或恢复原始识别结果。',
    EXPORT_CONTENT_TOO_SHORT: '正文内容过短，可能识别不完整。请检查预览后再导出。',
    EXPORT_TITLE_MISSING: '文章标题为空，请先检查识别结果。',
    EXPORT_PATH_INVALID: '保存路径无效，请重新选择保存位置。',
    EXPORT_DIR_ERROR: '无法创建导出目录，请检查保存位置权限。',
    SAVE_DIALOG_ERROR: '无法打开保存对话框，请重试。',
    EXPORT_TEMP_ERROR: '无法生成 PDF 临时文件，请检查保存位置权限。',
    PDF_HTML_GENERATION_ERROR: 'PDF 临时 HTML 生成失败，可以尝试导出 HTML。',
    EDGE_NOT_FOUND: '未找到 Microsoft Edge，无法导出 PDF。可以尝试导出 HTML。',
    EDGE_PRINT_START_ERROR: '无法启动 Microsoft Edge PDF 导出。可以尝试导出 HTML。',
    EDGE_PRINT_WAIT_ERROR: '等待 PDF 导出时失败。可以尝试导出 HTML。',
    EDGE_PRINT_FAILED: 'PDF 渲染失败。可以尝试导出 HTML 后用浏览器打印。',
    EDGE_PRINT_TIMEOUT: 'PDF 渲染超时，可能是图片资源加载较慢。可以尝试导出 HTML。',
    PDF_NOT_CREATED: 'PDF 文件未生成，请检查保存位置是否可写或文件是否被占用。',
    HTML_GENERATION_ERROR: 'HTML 内容生成失败，请检查模板和排版设置。',
    HTML_EXPORT_WRITE_ERROR: '无法写入 HTML 文件，请检查保存位置是否有权限。',
    MARKDOWN_CONVERSION_ERROR: 'Markdown 转换失败，请检查当前文章内容。',
    MARKDOWN_EXPORT_WRITE_ERROR: '无法写入 Markdown 文件，请检查保存位置是否有权限。',
    EXPORT_TEMPLATE_INVALID: '当前模板无效，请重新选择模板后再导出。',
    EXPORT_SETTINGS_INVALID: '当前排版设置无效，请调整后再导出。',
  };

  const code = appError.code ?? 'UNKNOWN_EXPORT_ERROR';
  const message = messageByCode[code] ?? appError.message ?? `${EXPORT_FORMAT_LABEL[format]} 导出失败，请重试。`;
  return {
    phase: 'failed',
    format,
    message,
    path: null,
    canRetry: true,
    canUseAlternative: format === 'pdf',
  };
}

function normalizeAppError(caught: unknown): Partial<AppError> {
  if (typeof caught === 'string') return { code: 'UNKNOWN_EXPORT_ERROR', message: caught };
  if (caught && typeof caught === 'object') return caught as Partial<AppError>;
  return { code: 'UNKNOWN_EXPORT_ERROR', message: '导出失败，请重试。' };
}
