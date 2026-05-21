export interface ArticleImage {
  originalUrl: string;
  localPath?: string | null;
  alt?: string | null;
  caption?: string | null;
  keep: boolean;
}

export interface ArticleDocument {
  originalUrl: string;
  title: string;
  author?: string | null;
  source?: string | null;
  siteName?: string | null;
  publishedTime?: string | null;
  excerpt?: string | null;
  contentHtml: string;
  textContent: string;
  images: ArticleImage[];
  extractedAt: string;
  extractionMethod?: string | null;
  quality?: ArticleQuality | null;
}

export interface ArticleQuality {
  level: 'good' | 'medium' | 'low';
  warnings: string[];
  metrics: {
    textLength: number;
    paragraphs: number;
    linkRatio: number;
    noiseHits: number;
    imageCount: number;
    shortNavigationLines: number;
  };
}

export interface FormattingSettings {
  templateId: 'standard-reading' | 'compact-print' | 'archive-clean';
  pageSize: 'A4';
  marginSize: 'small' | 'medium' | 'large';
  fontFamily: 'system' | 'microsoft-yahei' | 'simsun';
  fontSize: 14 | 16 | 18 | 20;
  lineHeight: 1.5 | 1.7 | 2;
  keepImages: boolean;
  showSourceUrl: boolean;
  showExportTime: boolean;
  paragraphSpacing: 'compact' | 'standard' | 'wide';
  firstLineIndent: boolean;
  contentWidth: 'narrow' | 'standard' | 'wide';
  centerTitle: boolean;
  showExcerpt: boolean;
  monochrome: boolean;
  showHeader: boolean;
  headerContent: 'title' | 'site' | 'blank';
  showFooter: boolean;
  footerContent: 'page-number' | 'source-url' | 'export-time' | 'page-source' | 'page-export-time';
  pageNumberMode: 'none' | 'simple' | 'current-total';
  imageMaxWidth: 'small' | 'medium' | 'large' | 'fit';
  imageAlign: 'left' | 'center' | 'right';
  showCaptions: boolean;
  imageSpacing: 'compact' | 'standard' | 'wide';
  imageFailureMode: 'hide' | 'placeholder';
}

export interface ArticleTemplateInfo {
  id: FormattingSettings['templateId'];
  name: string;
  description: string;
  defaultStyle: {
    density: string;
    margin: string;
    emphasis: string;
  };
}

export interface AppError {
  code: string;
  message: string;
  details?: string | null;
}

export type ExportFormat = 'pdf' | 'html' | 'markdown';

export type ExportOutcomeStatus = 'success' | 'cancelled';

export interface ExportOutcome {
  format: ExportFormat;
  status: ExportOutcomeStatus;
  message: string;
  path?: string | null;
  suggestion?: string | null;
}
