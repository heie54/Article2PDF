mod config;
mod export_files;
mod export_utils;
mod export_validation;
mod models;
mod node_core;
mod pdf;

use models::{AppError, ArticleDocument, ArticleTemplateInfo, ExportOutcome, FormattingSettings};

#[tauri::command]
fn extract_article(url: String) -> Result<ArticleDocument, AppError> {
    node_core::extract_article(url)
}

#[tauri::command]
fn generate_clean_html(
    article: ArticleDocument,
    settings: FormattingSettings,
) -> Result<String, AppError> {
    node_core::generate_clean_html(article, settings)
}

#[tauri::command]
fn list_article_templates() -> Result<Vec<ArticleTemplateInfo>, AppError> {
    node_core::list_templates()
}

#[tauri::command]
fn load_formatting_settings(app: tauri::AppHandle) -> Result<FormattingSettings, AppError> {
    config::load_formatting_settings(app)
}

#[tauri::command]
fn save_formatting_settings(
    app: tauri::AppHandle,
    settings: FormattingSettings,
) -> Result<(), AppError> {
    config::save_formatting_settings(app, settings)
}

#[tauri::command]
async fn export_pdf(
    app: tauri::AppHandle,
    article: ArticleDocument,
    settings: FormattingSettings,
) -> Result<ExportOutcome, AppError> {
    tauri::async_runtime::spawn_blocking(move || pdf::export_pdf(app, article, settings))
        .await
        .map_err(|error| {
            AppError::new(
                "EXPORT_TASK_ERROR",
                "PDF export task failed to complete.",
                Some(error.to_string()),
            )
        })?
}

#[tauri::command]
async fn export_html(
    app: tauri::AppHandle,
    article: ArticleDocument,
    settings: FormattingSettings,
) -> Result<ExportOutcome, AppError> {
    tauri::async_runtime::spawn_blocking(move || export_files::export_html(app, article, settings))
        .await
        .map_err(|error| {
            AppError::new(
                "EXPORT_TASK_ERROR",
                "HTML export task failed to complete.",
                Some(error.to_string()),
            )
        })?
}

#[tauri::command]
async fn export_markdown(
    app: tauri::AppHandle,
    article: ArticleDocument,
) -> Result<ExportOutcome, AppError> {
    tauri::async_runtime::spawn_blocking(move || export_files::export_markdown(app, article))
        .await
        .map_err(|error| {
            AppError::new(
                "EXPORT_TASK_ERROR",
                "Markdown export task failed to complete.",
                Some(error.to_string()),
            )
        })?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            extract_article,
            generate_clean_html,
            list_article_templates,
            load_formatting_settings,
            save_formatting_settings,
            export_pdf,
            export_html,
            export_markdown
        ])
        .run(tauri::generate_context!())
        .expect("error while running Article2PDF");
}
