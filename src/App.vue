<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { invoke } from '@tauri-apps/api/core';
import type { AppError, ArticleDocument, FormattingSettings } from './types';

const url = ref('');
const article = ref<ArticleDocument | null>(null);
const loading = ref(false);
const exporting = ref(false);
const error = ref<string | null>(null);
const exportMessage = ref<string | null>(null);

const settings = reactive<FormattingSettings>({
  pageSize: 'A4',
  marginSize: 'medium',
  fontFamily: 'system',
  fontSize: 16,
  lineHeight: 1.7,
  keepImages: true,
  showSourceUrl: true,
  showExportTime: true,
});

const previewStyle = computed(() => ({
  fontFamily:
    settings.fontFamily === 'microsoft-yahei'
      ? '"Microsoft YaHei", "微软雅黑", sans-serif'
      : settings.fontFamily === 'simsun'
        ? '"SimSun", "宋体", serif'
        : '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  fontSize: `${settings.fontSize}px`,
  lineHeight: String(settings.lineHeight),
  padding:
    settings.marginSize === 'small'
      ? '22px'
      : settings.marginSize === 'large'
        ? '48px'
        : '34px',
}));

const previewHtml = computed(() => {
  if (!article.value) return '';
  if (settings.keepImages) return article.value.contentHtml;
  return article.value.contentHtml.replace(/<figure[\s\S]*?<\/figure>/gi, '').replace(/<img\b[^>]*>/gi, '');
});

async function extract() {
  error.value = null;
  exportMessage.value = null;
  article.value = null;
  loading.value = true;

  try {
    article.value = await invoke<ArticleDocument>('extract_article', { url: url.value.trim() });
  } catch (caught) {
    error.value = formatError(caught, '文章识别失败。');
  } finally {
    loading.value = false;
  }
}

async function exportPdf() {
  if (!article.value) return;
  error.value = null;
  exportMessage.value = null;
  exporting.value = true;

  try {
    const result = await invoke<string>('export_pdf', {
      article: article.value,
      settings: { ...settings },
    });
    exportMessage.value = result;
  } catch (caught) {
    error.value = formatError(caught, 'PDF 导出流程未完成。');
  } finally {
    exporting.value = false;
  }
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

        <button class="export-button" :disabled="!article || exporting" @click="exportPdf">
          {{ exporting ? '准备导出' : '导出 PDF' }}
        </button>

        <section class="settings">
          <h2>排版</h2>

          <label>
            页边距
            <select v-model="settings.marginSize">
              <option value="small">小</option>
              <option value="medium">中</option>
              <option value="large">大</option>
            </select>
          </label>

          <label>
            字体
            <select v-model="settings.fontFamily">
              <option value="system">系统默认</option>
              <option value="microsoft-yahei">微软雅黑</option>
              <option value="simsun">宋体</option>
            </select>
          </label>

          <label>
            字号
            <select v-model.number="settings.fontSize">
              <option :value="14">14</option>
              <option :value="16">16</option>
              <option :value="18">18</option>
              <option :value="20">20</option>
            </select>
          </label>

          <label>
            行距
            <select v-model.number="settings.lineHeight">
              <option :value="1.5">1.5</option>
              <option :value="1.7">1.7</option>
              <option :value="2">2.0</option>
            </select>
          </label>

          <label class="check-row">
            <input v-model="settings.keepImages" type="checkbox" />
            保留正文图片
          </label>

          <label class="check-row">
            <input v-model="settings.showSourceUrl" type="checkbox" />
            显示来源 URL
          </label>

          <label class="check-row">
            <input v-model="settings.showExportTime" type="checkbox" />
            显示导出时间
          </label>
        </section>

        <p v-if="error" class="error-message">{{ error }}</p>
        <p v-if="exportMessage" class="success-message">{{ exportMessage }}</p>
      </aside>

      <section class="preview-panel">
        <article v-if="article" class="paper-preview" :style="previewStyle">
          <h1>{{ article.title }}</h1>
          <div class="article-meta">
            <span v-if="article.siteName || article.source">{{ article.siteName || article.source }}</span>
            <span v-if="article.author">{{ article.author }}</span>
            <span v-if="article.publishedTime">{{ article.publishedTime }}</span>
          </div>
          <div class="article-content" v-html="previewHtml"></div>
          <div v-if="settings.showSourceUrl" class="source-url">来源 URL：{{ article.originalUrl }}</div>
          <div v-if="settings.showExportTime" class="export-time">导出时间：预览导出时生成</div>
        </article>

        <div v-else class="empty-state">
          <h2>输入网页 URL 后开始识别</h2>
          <p>预览区只展示重新生成后的干净文章，不直接加载或打印原网页。</p>
        </div>
      </section>
    </section>
  </main>
</template>
