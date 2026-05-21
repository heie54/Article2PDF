use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ArticleImage {
    pub original_url: String,
    pub local_path: Option<String>,
    pub alt: Option<String>,
    pub caption: Option<String>,
    pub keep: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ArticleDocument {
    pub original_url: String,
    pub title: String,
    pub author: Option<String>,
    pub source: Option<String>,
    pub site_name: Option<String>,
    pub published_time: Option<String>,
    pub excerpt: Option<String>,
    pub content_html: String,
    pub text_content: String,
    pub images: Vec<ArticleImage>,
    pub extracted_at: String,
    pub extraction_method: Option<String>,
    pub quality: Option<ArticleQuality>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ArticleQuality {
    pub level: String,
    pub warnings: Vec<String>,
    pub metrics: ArticleQualityMetrics,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ArticleQualityMetrics {
    pub text_length: usize,
    pub paragraphs: usize,
    pub link_ratio: f32,
    pub noise_hits: usize,
    pub image_count: usize,
    pub short_navigation_lines: usize,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct FormattingSettings {
    pub template_id: Option<String>,
    pub page_size: String,
    pub margin_size: String,
    pub font_family: String,
    pub font_size: u16,
    pub line_height: f32,
    pub keep_images: bool,
    pub show_source_url: bool,
    pub show_export_time: bool,
    pub paragraph_spacing: Option<String>,
    pub first_line_indent: Option<bool>,
    pub content_width: Option<String>,
    pub center_title: Option<bool>,
    pub show_excerpt: Option<bool>,
    pub monochrome: Option<bool>,
    pub show_header: Option<bool>,
    pub header_content: Option<String>,
    pub show_footer: Option<bool>,
    pub footer_content: Option<String>,
    pub page_number_mode: Option<String>,
    pub image_max_width: Option<String>,
    pub image_align: Option<String>,
    pub show_captions: Option<bool>,
    pub image_spacing: Option<String>,
    pub image_failure_mode: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ArticleTemplateInfo {
    pub id: String,
    pub name: String,
    pub description: String,
    pub default_style: ArticleTemplateDefaultStyle,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ArticleTemplateDefaultStyle {
    pub density: String,
    pub margin: String,
    pub emphasis: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppError {
    pub code: String,
    pub message: String,
    pub details: Option<String>,
}

impl AppError {
    pub fn new(code: impl Into<String>, message: impl Into<String>, details: Option<String>) -> Self {
        Self {
            code: code.into(),
            message: message.into(),
            details,
        }
    }
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ExportOutcome {
    pub format: String,
    pub status: String,
    pub message: String,
    pub path: Option<String>,
    pub suggestion: Option<String>,
}

impl ExportOutcome {
    pub fn success(
        format: impl Into<String>,
        path: impl Into<String>,
        message: impl Into<String>,
    ) -> Self {
        Self {
            format: format.into(),
            status: "success".to_string(),
            message: message.into(),
            path: Some(path.into()),
            suggestion: None,
        }
    }

    pub fn cancelled(format: impl Into<String>, message: impl Into<String>) -> Self {
        Self {
            format: format.into(),
            status: "cancelled".to_string(),
            message: message.into(),
            path: None,
            suggestion: None,
        }
    }
}

#[derive(Debug, Deserialize)]
pub struct NodeEnvelope<T> {
    pub ok: bool,
    pub data: Option<T>,
    pub error: Option<AppError>,
}
