<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { invoke } from '@tauri-apps/api/core';
import type { AppError, ArticleDocument, ArticleTemplateInfo, ExportFormat, ExportOutcome, FormattingSettings } from './types';
import {
  EXPORT_FORMAT_LABEL,
  IDLE_EXPORT_STATUS,
  exportPhaseMessage,
  friendlyExportError,
  validateExportRequest,
} from './export-state';
import {
  CONTENT_WIDTH_OPTIONS,
  DEFAULT_FORMATTING_SETTINGS,
  FONT_OPTIONS,
  FONT_SIZE_OPTIONS,
  FOOTER_CONTENT_OPTIONS,
  HEADER_CONTENT_OPTIONS,
  IMAGE_ALIGN_OPTIONS,
  IMAGE_FAILURE_OPTIONS,
  IMAGE_SPACING_OPTIONS,
  IMAGE_WIDTH_OPTIONS,
  LINE_HEIGHT_OPTIONS,
  MARGIN_OPTIONS,
  PAGE_NUMBER_OPTIONS,
  PARAGRAPH_SPACING_OPTIONS,
  normalizeFormattingSettings,
} from './formatting-settings';

const url = ref('');
const article = ref<ArticleDocument | null>(null);
const originalArticle = ref<ArticleDocument | null>(null);
const paperEditor = ref<HTMLElement | null>(null);
const contentEditor = ref<HTMLElement | null>(null);
const templates = ref<ArticleTemplateInfo[]>([
  {
    id: 'standard-reading',
    name: '标准阅读模板',
    description: '适合普通阅读，标题层级清晰，正文留白和图片间距较舒适。',
    defaultStyle: { density: 'comfortable', margin: 'medium', emphasis: 'readability' },
  },
  {
    id: 'compact-print',
    name: '紧凑打印模板',
    description: '适合节省纸张，页边距、字号、段落和图片间距更紧凑。',
    defaultStyle: { density: 'compact', margin: 'small', emphasis: 'paper-saving' },
  },
  {
    id: 'archive-clean',
    name: '简洁存档模板',
    description: '适合资料归档，样式克制，重点展示标题、来源、时间、正文和原文链接。',
    defaultStyle: { density: 'plain', margin: 'medium', emphasis: 'archive' },
  },
]);
const loading = ref(false);
const exporting = ref(false);
const exportStatus = reactive({ ...IDLE_EXPORT_STATUS });
const error = ref<string | null>(null);
const settingsLoaded = ref(false);
let saveTimer: ReturnType<typeof setTimeout> | null = null;

const settings = reactive<FormattingSettings>({ ...DEFAULT_FORMATTING_SETTINGS });

const previewStyle = computed(() => {
  const compact = settings.templateId === 'compact-print';
  const archive = settings.templateId === 'archive-clean';
  const widthMap = {
    narrow: compact ? '700px' : archive ? '720px' : '740px',
    standard: compact ? '760px' : archive ? '800px' : '820px',
    wide: compact ? '820px' : archive ? '900px' : '940px',
  } as const;
  return {
    fontFamily:
      settings.fontFamily === 'microsoft-yahei'
        ? '"Microsoft YaHei", "微软雅黑", sans-serif'
        : settings.fontFamily === 'simsun'
          ? '"SimSun", "宋体", serif'
          : '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontSize: `${compact ? Math.max(12, settings.fontSize - 1) : settings.fontSize}px`,
    lineHeight: String(compact ? Math.max(1.35, settings.lineHeight - 0.15) : settings.lineHeight),
    padding:
      settings.marginSize === 'small' || compact
        ? '22px'
        : settings.marginSize === 'large'
          ? '48px'
          : '34px',
    maxWidth: widthMap[settings.contentWidth],
    borderTop: archive ? '3px solid #111827' : '0',
    color: settings.monochrome ? '#111827' : undefined,
  };
});

const previewTemplateClass = computed(() => [
  `template-${settings.templateId}`,
  `paragraph-${settings.paragraphSpacing}`,
  `content-${settings.contentWidth}`,
  `image-width-${settings.imageMaxWidth}`,
  `image-align-${settings.imageAlign}`,
  `image-spacing-${settings.imageSpacing}`,
  {
    'has-indent': settings.firstLineIndent,
    'center-title': settings.centerTitle,
    monochrome: settings.monochrome,
    'hide-captions': !settings.showCaptions,
    'hide-images': !settings.keepImages,
  },
]);

const qualityMessage = computed(() => {
  const quality = article.value?.quality;
  if (!quality || quality.level === 'good') return null;
  const warningMap: Record<string, string> = {
    TEXT_TOO_SHORT: '正文偏短',
    TOO_FEW_PARAGRAPHS: '段落偏少',
    LINK_DENSITY_HIGH: '链接密度偏高',
    TITLE_MISSING: '标题缺失',
    NOISE_WORDS_HIGH: '可能仍含外围内容',
    NAVIGATION_TEXT_HIGH: '短导航文本偏多',
    IMAGE_COUNT_HIGH: '图片数量异常',
  };
  const warnings = quality.warnings.map((item) => warningMap[item] ?? item).join('、');
  return `识别结果可能不完整，建议检查预览。${warnings ? `提示：${warnings}。` : ''}`;
});

const previewHeaderText = computed(() => {
  if (!article.value || !settings.showHeader) return '';
  if (settings.headerContent === 'title') return article.value.title;
  if (settings.headerContent === 'site') return article.value.siteName || article.value.source || '';
  return '';
});

const previewFooterText = computed(() => {
  if (!article.value || !settings.showFooter) return '';
  const page = settings.pageNumberMode === 'none' ? '' : '第 1 页';
  const source = article.value.siteName || article.value.source || article.value.originalUrl;
  const exportTime = '导出时间：预览导出时生成';
  const parts: Record<FormattingSettings['footerContent'], string[]> = {
    'page-number': [page],
    'source-url': [article.value.originalUrl],
    'export-time': [exportTime],
    'page-source': [page, source],
    'page-export-time': [page, exportTime],
  };
  return parts[settings.footerContent].filter(Boolean).join(' · ');
});

onMounted(async () => {
  try {
    templates.value = await invoke<ArticleTemplateInfo[]>('list_article_templates');
  } catch {
    // Keep local defaults so the UI remains usable even if the sidecar is unavailable before extraction.
  }

  try {
    const saved = await invoke<FormattingSettings>('load_formatting_settings');
    Object.assign(settings, normalizeFormattingSettings(saved));
  } catch {
    Object.assign(settings, DEFAULT_FORMATTING_SETTINGS);
  } finally {
    settingsLoaded.value = true;
  }
});

watch(
  settings,
  () => {
    if (!settingsLoaded.value) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      void invoke('save_formatting_settings', { settings: { ...settings } }).catch(() => {
        // Settings persistence should not block extraction, preview, or export.
      });
    }, 250);
  },
  { deep: true }
);

async function extract() {
  error.value = null;
  resetExportStatus();
  article.value = null;
  loading.value = true;

  try {
    const extracted = await invoke<ArticleDocument>('extract_article', { url: url.value.trim() });
    article.value = extracted;
    originalArticle.value = cloneArticle(extracted);
    await nextTick();
    resetContentEditor(extracted.contentHtml);
  } catch (caught) {
    error.value = formatError(caught, '文章识别失败。');
  } finally {
    loading.value = false;
  }
}

async function exportPdf() {
  await runExport('pdf');
}

async function exportHtml() {
  await runExport('html');
}

async function exportMarkdown() {
  await runExport('markdown');
}

async function runExport(format: ExportFormat) {
  syncArticleFromCanvas();
  const validationError = validateExportRequest(format, article.value, settings);
  if (validationError) {
    Object.assign(exportStatus, {
      phase: 'failed',
      format,
      message: validationError,
      path: null,
      canRetry: false,
      canUseAlternative: false,
    });
    return;
  }

  error.value = null;
  exporting.value = true;
  Object.assign(exportStatus, {
    phase: 'selecting-path',
    format,
    message: exportPhaseMessage('selecting-path', format),
    path: null,
    canRetry: false,
    canUseAlternative: false,
  });

  try {
    exportStatus.phase = 'generating-content';
    exportStatus.message = exportPhaseMessage('generating-content', format);
    await nextFrame();

    if (settings.keepImages) {
      exportStatus.phase = 'processing-images';
      exportStatus.message = exportPhaseMessage('processing-images', format);
      await nextFrame();
    }

    exportStatus.phase = format === 'pdf' ? 'exporting-pdf' : 'writing-file';
    exportStatus.message = exportPhaseMessage(exportStatus.phase, format);
    await nextFrame();

    const result =
      format === 'pdf'
        ? await invoke<ExportOutcome>('export_pdf', {
            article: article.value,
            settings: { ...settings },
          })
        : format === 'html'
          ? await invoke<ExportOutcome>('export_html', {
              article: article.value,
              settings: { ...settings },
            })
          : await invoke<ExportOutcome>('export_markdown', {
              article: article.value,
            });

    Object.assign(exportStatus, {
      phase: result.status === 'cancelled' ? 'cancelled' : 'success',
      format,
      message: result.message || exportPhaseMessage(result.status === 'cancelled' ? 'cancelled' : 'success', format),
      path: result.path ?? null,
      canRetry: result.status === 'cancelled',
      canUseAlternative: false,
    });
  } catch (caught) {
    Object.assign(exportStatus, friendlyExportError(caught, format));
  } finally {
    exporting.value = false;
  }
}

async function restoreOriginal() {
  if (!originalArticle.value) return;
  article.value = cloneArticle(originalArticle.value);
  await nextTick();
  resetContentEditor(article.value.contentHtml);
  resetExportStatus();
}

function syncArticleFromCanvas() {
  if (!article.value) return;
  const paper = paperEditor.value;
  if (!paper) return;
  const body = paper.querySelector<HTMLElement>('[data-field="content"]');
  const title = paper.querySelector<HTMLElement>('[data-field="title"]')?.innerText.trim() ?? article.value.title;
  const source = optionalText(paper.querySelector<HTMLElement>('[data-field="source"]')?.innerText);
  const author = optionalText(paper.querySelector<HTMLElement>('[data-field="author"]')?.innerText);
  const publishedTime = optionalText(paper.querySelector<HTMLElement>('[data-field="publishedTime"]')?.innerText);
  const excerpt = optionalText(paper.querySelector<HTMLElement>('[data-field="excerpt"]')?.innerText);
  const originalUrlText = paper.querySelector<HTMLElement>('[data-field="originalUrl"]')?.innerText ?? article.value.originalUrl;
  const contentHtml = body?.innerHTML.trim() ?? '';
  const textContent = normalizeEditorText(body?.innerText ?? '');
  article.value = {
    ...article.value,
    title,
    source,
    author,
    publishedTime,
    excerpt,
    originalUrl: cleanSourceUrl(originalUrlText),
    contentHtml,
    textContent,
    images: article.value.images.filter((image) => contentHtml.includes(image.originalUrl)),
  };
  resetExportStatus();
}

function resetContentEditor(html: string) {
  if (contentEditor.value) {
    contentEditor.value.innerHTML = html;
  }
}

function normalizeEditorText(value: string) {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

function optionalText(value: string | undefined) {
  const text = value?.trim();
  return text ? text : null;
}

function cleanSourceUrl(value: string) {
  return value.replace(/^来源\s*URL\s*[：:]\s*/i, '').trim() || article.value?.originalUrl || '';
}

function cloneArticle(value: ArticleDocument): ArticleDocument {
  return JSON.parse(JSON.stringify(value)) as ArticleDocument;
}

function resetExportStatus() {
  Object.assign(exportStatus, IDLE_EXPORT_STATUS);
}

function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

function exportFormatLabel(format: ExportFormat | null) {
  return format ? EXPORT_FORMAT_LABEL[format] : '导出';
}

function formatError(caught: unknown, fallback: string) {
  if (typeof caught === 'string') return caught;
  const appError = caught as Partial<AppError>;
  if (appError?.message && appError.details) return `${appError.message} ${appError.details}`;
  return appError?.message || fallback;
}
</script>

<template>
  <main class="app-shell">
    <div v-if="error || exportStatus.phase !== 'idle'" class="top-feedback">
      <p v-if="error" class="error-message">{{ error }}</p>
      <section
        v-if="exportStatus.phase !== 'idle'"
        class="export-status"
        :class="`export-status-${exportStatus.phase}`"
      >
        <div>
          <strong>{{ exportFormatLabel(exportStatus.format) }}</strong>
          <span>{{ exportStatus.message }}</span>
        </div>
        <p v-if="exportStatus.path">保存位置：{{ exportStatus.path }}</p>
        <p v-if="exportStatus.canUseAlternative">PDF 导出失败时，可以先导出 HTML 再用浏览器打印。</p>
        <button
          v-if="exportStatus.canRetry && exportStatus.format"
          type="button"
          class="retry-button"
          :disabled="exporting"
          @click="runExport(exportStatus.format)"
        >
          重试
        </button>
      </section>
    </div>
    <section class="workspace">
      <aside class="controls-panel">
        <div class="brand">
          <h1>Article2PDF</h1>
          <p>网页文章清理与 PDF 导出</p>
        </div>

        <form class="url-form" @submit.prevent="extract">
          <label for="url">网页 URL</label>
          <div class="url-row">
            <input
              id="url"
              v-model="url"
              type="url"
              inputmode="url"
              placeholder="https://example.com/article"
              autofocus
              required
            />
            <button type="submit" :disabled="loading">
              {{ loading ? '识别中' : '识别' }}
            </button>
          </div>
        </form>

        <div class="export-actions" aria-label="导出">
          <button class="export-button primary" :disabled="!article || exporting" @click="exportPdf">
            {{ exportStatus.format === 'pdf' && exporting ? '正在导出 PDF' : '导出 PDF' }}
          </button>
          <button class="export-button secondary" :disabled="!article || exporting" @click="exportHtml">
            {{ exportStatus.format === 'html' && exporting ? '正在导出 HTML' : '导出 HTML' }}
          </button>
          <button class="export-button secondary" :disabled="!article || exporting" @click="exportMarkdown">
            {{ exportStatus.format === 'markdown' && exporting ? '正在导出 Markdown' : '导出 Markdown' }}
          </button>
        </div>

        <section class="settings">
          <h2>排版</h2>

          <section class="settings-group">
            <h3>模板</h3>
            <label>
              模板样式
              <select v-model="settings.templateId">
                <option v-for="template in templates" :key="template.id" :value="template.id">
                  {{ template.name }}
                </option>
              </select>
            </label>
          </section>

          <section class="settings-group">
            <h3>页面</h3>
            <label>
              页边距
              <select v-model="settings.marginSize">
                <option v-for="option in MARGIN_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <label>
              正文宽度
              <select v-model="settings.contentWidth">
                <option v-for="option in CONTENT_WIDTH_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
          </section>

          <section class="settings-group">
            <h3>字体</h3>
            <label>
              字体
              <select v-model="settings.fontFamily">
                <option v-for="option in FONT_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <div class="settings-row">
              <label>
                字号
                <select v-model.number="settings.fontSize">
                  <option v-for="size in FONT_SIZE_OPTIONS" :key="size" :value="size">{{ size }}</option>
                </select>
              </label>
              <label>
                行距
                <select v-model.number="settings.lineHeight">
                  <option v-for="height in LINE_HEIGHT_OPTIONS" :key="height" :value="height">{{ height }}</option>
                </select>
              </label>
            </div>
          </section>

          <section class="settings-group">
            <h3>段落</h3>
            <label>
              段落间距
              <select v-model="settings.paragraphSpacing">
                <option v-for="option in PARAGRAPH_SPACING_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <label class="check-row">
              <input v-model="settings.firstLineIndent" type="checkbox" />
              首行缩进
            </label>
            <label class="check-row">
              <input v-model="settings.centerTitle" type="checkbox" />
              标题居中
            </label>
          </section>

          <section class="settings-group">
            <h3>元信息</h3>
            <label class="check-row">
              <input v-model="settings.showExcerpt" type="checkbox" />
              显示文章摘要
            </label>
            <label class="check-row">
              <input v-model="settings.showSourceUrl" type="checkbox" />
              显示原文链接
            </label>
            <label class="check-row">
              <input v-model="settings.showExportTime" type="checkbox" />
              显示导出时间
            </label>
          </section>

          <section class="settings-group">
            <h3>页眉页脚</h3>
            <label class="check-row">
              <input v-model="settings.showHeader" type="checkbox" />
              显示页眉
            </label>
            <label>
              页眉内容
              <select v-model="settings.headerContent" :disabled="!settings.showHeader">
                <option v-for="option in HEADER_CONTENT_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <label class="check-row">
              <input v-model="settings.showFooter" type="checkbox" />
              显示页脚
            </label>
            <label>
              页脚内容
              <select v-model="settings.footerContent" :disabled="!settings.showFooter">
                <option v-for="option in FOOTER_CONTENT_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <label>
              页码
              <select v-model="settings.pageNumberMode" :disabled="!settings.showFooter">
                <option v-for="option in PAGE_NUMBER_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
          </section>

          <section class="settings-group">
            <h3>打印模式</h3>
            <label class="check-row">
              <input v-model="settings.keepImages" type="checkbox" />
              保留正文图片
            </label>
            <label class="check-row">
              <input v-model="settings.monochrome" type="checkbox" />
              黑白打印模式
            </label>
          </section>

          <section class="settings-group">
            <h3>图片</h3>
            <label>
              图片宽度
              <select v-model="settings.imageMaxWidth" :disabled="!settings.keepImages">
                <option v-for="option in IMAGE_WIDTH_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <label>
              图片对齐
              <select v-model="settings.imageAlign" :disabled="!settings.keepImages">
                <option v-for="option in IMAGE_ALIGN_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <label>
              图片间距
              <select v-model="settings.imageSpacing" :disabled="!settings.keepImages">
                <option v-for="option in IMAGE_SPACING_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <label class="check-row">
              <input v-model="settings.showCaptions" type="checkbox" :disabled="!settings.keepImages" />
              显示图注
            </label>
            <label>
              加载失败
              <select v-model="settings.imageFailureMode" :disabled="!settings.keepImages">
                <option v-for="option in IMAGE_FAILURE_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
          </section>
        </section>

      </aside>

      <section class="preview-panel">
        <div v-if="article" class="manual-toolbar">
          <div>
            <strong>手动修正</strong>
            <span>像普通文本一样直接选择、输入、粘贴或删除，当前修改只影响本次预览和导出</span>
          </div>
          <button type="button" @click="restoreOriginal">恢复原始识别结果</button>
        </div>

        <p v-if="qualityMessage" class="quality-warning">
          {{ qualityMessage }} 可以直接编辑预览画板中的标题、元信息和正文后再导出。
        </p>

        <article
          v-if="article"
          ref="paperEditor"
          class="paper-preview paper-canvas"
          :class="previewTemplateClass"
          :style="previewStyle"
          contenteditable="true"
          spellcheck="false"
          role="textbox"
          aria-label="文章预览编辑画板"
          @blur="syncArticleFromCanvas"
        >
          <div v-if="settings.showHeader" class="preview-page-header">{{ previewHeaderText }}</div>
          <h1 data-field="title">{{ article.title }}</h1>
          <div class="article-meta">
            <span v-if="article.siteName || article.source" data-field="source">{{ article.siteName || article.source }}</span>
            <span v-if="article.author" data-field="author">{{ article.author }}</span>
            <span v-if="article.publishedTime" data-field="publishedTime">{{ article.publishedTime }}</span>
          </div>
          <div v-if="settings.showExcerpt && article.excerpt" class="article-excerpt" data-field="excerpt">{{ article.excerpt }}</div>
          <div
            ref="contentEditor"
            class="article-content article-body"
            data-field="content"
          >
          </div>
          <div v-if="!article.textContent.trim()" class="empty-content" contenteditable="false">正文为空，请恢复原始识别结果或重新识别。</div>
          <div v-if="settings.showSourceUrl" class="source-url" data-field="originalUrl">来源 URL：{{ article.originalUrl }}</div>
          <div v-if="settings.showExportTime" class="export-time">导出时间：预览导出时生成</div>
          <div v-if="settings.showFooter" class="preview-page-footer">{{ previewFooterText }}</div>
        </article>

        <div v-else class="empty-state">
          <h2>输入网页 URL 后开始识别</h2>
          <p>预览区只展示重新生成后的干净文章，不直接加载或打印原网页。</p>
        </div>
      </section>
    </section>
  </main>
</template>
