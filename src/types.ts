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
}

export interface FormattingSettings {
  pageSize: 'A4';
  marginSize: 'small' | 'medium' | 'large';
  fontFamily: 'system' | 'microsoft-yahei' | 'simsun';
  fontSize: 14 | 16 | 18 | 20;
  lineHeight: 1.5 | 1.7 | 2;
  keepImages: boolean;
  showSourceUrl: boolean;
  showExportTime: boolean;
}

export interface AppError {
  code: string;
  message: string;
  details?: string | null;
}
