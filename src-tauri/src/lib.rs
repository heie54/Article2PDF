mod models;
mod node_core;
mod pdf;

use models::{AppError, ArticleDocument, FormattingSettings};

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
async fn export_pdf(
    app: tauri::AppHandle,
    article: ArticleDocument,
    settings: FormattingSettings,
) -> Result<String, AppError> {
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            extract_article,
            generate_clean_html,
            export_pdf
        ])
        .run(tauri::generate_context!())
        .expect("error while running Article2PDF");
}
