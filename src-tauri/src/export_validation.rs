use std::path::Path;

use crate::models::{AppError, ArticleDocument, FormattingSettings};

const MIN_EXPORT_TEXT_LENGTH: usize = 20;

pub fn validate_article_for_export(article: &ArticleDocument) -> Result<(), AppError> {
    if article.title.trim().is_empty() {
        return Err(AppError::new(
            "EXPORT_TITLE_MISSING",
            "文章标题为空，请先检查识别结果。",
            None,
        ));
    }

    let html_empty = article.content_html.trim().is_empty();
    let text = article.text_content.trim();
    if html_empty && text.is_empty() {
        return Err(AppError::new(
            "EXPORT_EMPTY_ARTICLE",
            "正文为空，无法导出。请先检查预览或恢复原始识别结果。",
            None,
        ));
    }

    if text.chars().count() < MIN_EXPORT_TEXT_LENGTH {
        return Err(AppError::new(
            "EXPORT_CONTENT_TOO_SHORT",
            "正文内容过短，可能识别不完整。请检查预览后再导出。",
            None,
        ));
    }

    Ok(())
}

pub fn validate_format(format: &str) -> Result<(), AppError> {
    match format {
        "pdf" | "html" | "markdown" => Ok(()),
        _ => Err(AppError::new(
            "EXPORT_FORMAT_UNSUPPORTED",
            "当前导出格式不受支持。",
            Some(format.to_string()),
        )),
    }
}

pub fn validate_settings(settings: &FormattingSettings) -> Result<(), AppError> {
    if !matches!(
        settings.template_id.as_deref().unwrap_or("standard-reading"),
        "standard-reading" | "compact-print" | "archive-clean"
    ) {
        return Err(AppError::new(
            "EXPORT_TEMPLATE_INVALID",
            "当前模板无效，请重新选择模板后再导出。",
            settings.template_id.clone(),
        ));
    }

    if settings.font_size < 10 || settings.font_size > 32 {
        return Err(AppError::new(
            "EXPORT_SETTINGS_INVALID",
            "当前字号设置无效，请调整排版设置后再导出。",
            Some(settings.font_size.to_string()),
        ));
    }

    if !(1.0..=3.0).contains(&settings.line_height) {
        return Err(AppError::new(
            "EXPORT_SETTINGS_INVALID",
            "当前行距设置无效，请调整排版设置后再导出。",
            Some(settings.line_height.to_string()),
        ));
    }

    Ok(())
}

pub fn validate_save_path(path: &Path, extension: &str) -> Result<(), AppError> {
    if path.as_os_str().is_empty() {
        return Err(AppError::new(
            "EXPORT_PATH_INVALID",
            "保存路径为空，请重新选择保存位置。",
            None,
        ));
    }

    let has_expected_extension = path
        .extension()
        .and_then(|value| value.to_str())
        .map(|value| value.eq_ignore_ascii_case(extension))
        .unwrap_or(false);

    if !has_expected_extension {
        return Err(AppError::new(
            "EXPORT_PATH_INVALID",
            "保存路径扩展名不正确，请重新选择保存位置。",
            Some(path.display().to_string()),
        ));
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::ArticleImage;

    fn article_with_text(text: &str) -> ArticleDocument {
        ArticleDocument {
            original_url: "https://example.com/a".to_string(),
            title: "测试文章".to_string(),
            author: None,
            source: None,
            site_name: None,
            published_time: None,
            excerpt: None,
            content_html: format!("<p>{text}</p>"),
            text_content: text.to_string(),
            images: Vec::<ArticleImage>::new(),
            extracted_at: "2026-05-20T00:00:00Z".to_string(),
            extraction_method: None,
            quality: None,
        }
    }

    fn settings() -> FormattingSettings {
        FormattingSettings {
            template_id: Some("standard-reading".to_string()),
            page_size: "A4".to_string(),
            margin_size: "medium".to_string(),
            font_family: "system".to_string(),
            font_size: 16,
            line_height: 1.7,
            keep_images: true,
            show_source_url: true,
            show_export_time: true,
            paragraph_spacing: Some("standard".to_string()),
            first_line_indent: Some(false),
            content_width: Some("standard".to_string()),
            center_title: Some(false),
            show_excerpt: Some(false),
            monochrome: Some(false),
            show_header: Some(false),
            header_content: Some("title".to_string()),
            show_footer: Some(false),
            footer_content: Some("page-number".to_string()),
            page_number_mode: Some("none".to_string()),
            image_max_width: Some("fit".to_string()),
            image_align: Some("center".to_string()),
            show_captions: Some(true),
            image_spacing: Some("standard".to_string()),
            image_failure_mode: Some("hide".to_string()),
        }
    }

    #[test]
    fn rejects_empty_article_content() {
        let mut article = article_with_text("");
        article.content_html.clear();

        let error = validate_article_for_export(&article).unwrap_err();

        assert_eq!(error.code, "EXPORT_EMPTY_ARTICLE");
    }

    #[test]
    fn rejects_too_short_article_content() {
        let error = validate_article_for_export(&article_with_text("太短")).unwrap_err();

        assert_eq!(error.code, "EXPORT_CONTENT_TOO_SHORT");
    }

    #[test]
    fn accepts_supported_formats() {
        assert!(validate_format("pdf").is_ok());
        assert!(validate_format("html").is_ok());
        assert!(validate_format("markdown").is_ok());
    }

    #[test]
    fn rejects_invalid_template_id() {
        let mut settings = settings();
        settings.template_id = Some("unknown-template".to_string());

        let error = validate_settings(&settings).unwrap_err();

        assert_eq!(error.code, "EXPORT_TEMPLATE_INVALID");
    }

    #[test]
    fn rejects_wrong_extension() {
        let error = validate_save_path(Path::new("article.txt"), "md").unwrap_err();

        assert_eq!(error.code, "EXPORT_PATH_INVALID");
    }
}
