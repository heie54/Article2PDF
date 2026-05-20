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
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct FormattingSettings {
    pub page_size: String,
    pub margin_size: String,
    pub font_family: String,
    pub font_size: u16,
    pub line_height: f32,
    pub keep_images: bool,
    pub show_source_url: bool,
    pub show_export_time: bool,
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

#[derive(Debug, Deserialize)]
pub struct NodeEnvelope<T> {
    pub ok: bool,
    pub data: Option<T>,
    pub error: Option<AppError>,
}
