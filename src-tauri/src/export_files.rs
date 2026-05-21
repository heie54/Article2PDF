use std::fs;

use tauri::AppHandle;

use crate::export_utils::{ensure_parent_dir, prompt_save_file};
use crate::export_validation::{
    validate_article_for_export, validate_format, validate_save_path, validate_settings,
};
use crate::models::{AppError, ArticleDocument, ExportOutcome, FormattingSettings};
use crate::node_core;

pub fn export_html(
    _app: AppHandle,
    article: ArticleDocument,
    settings: FormattingSettings,
) -> Result<ExportOutcome, AppError> {
    validate_format("html")?;
    validate_article_for_export(&article)?;
    validate_settings(&settings)?;

    let Some(path) = prompt_save_file(&article.title, "html", "HTML file")? else {
        return Ok(ExportOutcome::cancelled("html", "已取消 HTML 导出。"));
    };
    validate_save_path(&path, "html")?;

    let html = node_core::generate_clean_html(article, settings).map_err(|error| {
        AppError::new(
            "HTML_GENERATION_ERROR",
            "HTML 内容生成失败，请检查模板和排版设置。",
            Some(format!("{}: {:?}", error.message, error.details)),
        )
    })?;

    ensure_parent_dir(&path)?;
    fs::write(&path, html).map_err(|error| {
        AppError::new(
            "HTML_EXPORT_WRITE_ERROR",
            "无法写入 HTML 文件，请检查保存位置是否有权限。",
            Some(error.to_string()),
        )
    })?;

    Ok(ExportOutcome::success(
        "html",
        path.display().to_string(),
        "HTML 导出成功。",
    ))
}

pub fn export_markdown(
    _app: AppHandle,
    article: ArticleDocument,
) -> Result<ExportOutcome, AppError> {
    validate_format("markdown")?;
    validate_article_for_export(&article)?;

    let Some(path) = prompt_save_file(&article.title, "md", "Markdown file")? else {
        return Ok(ExportOutcome::cancelled("markdown", "已取消 Markdown 导出。"));
    };
    validate_save_path(&path, "md")?;

    let markdown = node_core::generate_markdown(article).map_err(|error| {
        AppError::new(
            "MARKDOWN_CONVERSION_ERROR",
            "Markdown 转换失败，请检查当前文章内容。",
            Some(format!("{}: {:?}", error.message, error.details)),
        )
    })?;

    ensure_parent_dir(&path)?;
    fs::write(&path, markdown).map_err(|error| {
        AppError::new(
            "MARKDOWN_EXPORT_WRITE_ERROR",
            "无法写入 Markdown 文件，请检查保存位置是否有权限。",
            Some(error.to_string()),
        )
    })?;

    Ok(ExportOutcome::success(
        "markdown",
        path.display().to_string(),
        "Markdown 导出成功。",
    ))
}
