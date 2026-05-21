use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use tauri::AppHandle;

use crate::export_utils::{ensure_parent_dir, prompt_save_file};
use crate::export_validation::{
    validate_article_for_export, validate_format, validate_save_path, validate_settings,
};
use crate::models::{AppError, ArticleDocument, ExportOutcome, FormattingSettings};
use crate::node_core;

const TEMP_HTML_DIR_NAME: &str = ".article2pdf-temp";

pub fn export_pdf(
    app: AppHandle,
    article: ArticleDocument,
    settings: FormattingSettings,
) -> Result<ExportOutcome, AppError> {
    validate_format("pdf")?;
    validate_article_for_export(&article)?;
    validate_settings(&settings)?;

    let Some(output_path) = prompt_save_file(&article.title, "pdf", "PDF file")? else {
        return Ok(ExportOutcome::cancelled("pdf", "已取消 PDF 导出。"));
    };
    validate_save_path(&output_path, "pdf")?;
    ensure_parent_dir(&output_path)?;

    let html = node_core::generate_clean_html(article, settings).map_err(|error| {
        AppError::new(
            "PDF_HTML_GENERATION_ERROR",
            "PDF 导出前的临时 HTML 生成失败。可以尝试先导出 HTML 检查内容。",
            Some(format!("{}: {:?}", error.message, error.details)),
        )
    })?;

    let temp_dir = output_path
        .parent()
        .unwrap_or_else(|| Path::new("."))
        .join(TEMP_HTML_DIR_NAME);
    fs::create_dir_all(&temp_dir).map_err(|error| {
        AppError::new(
            "EXPORT_TEMP_ERROR",
            "无法创建 PDF 临时目录，请检查保存位置权限。",
            Some(error.to_string()),
        )
    })?;

    let html_path = temp_dir.join(format!("{}.html", timestamp_millis()));
    fs::write(&html_path, html).map_err(|error| {
        AppError::new(
            "EXPORT_TEMP_ERROR",
            "无法写入 PDF 临时 HTML 文件，请检查保存位置权限。",
            Some(error.to_string()),
        )
    })?;

    let result = print_clean_html_to_pdf(&app, &html_path, &output_path);
    let _ = fs::remove_file(&html_path);
    let _ = fs::remove_dir_all(temp_dir.join("edge-profile"));
    let _ = fs::remove_dir(&temp_dir);
    result?;

    Ok(ExportOutcome::success(
        "pdf",
        output_path.display().to_string(),
        "PDF 导出成功。",
    ))
}

fn timestamp_millis() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
}

#[cfg(windows)]
fn print_clean_html_to_pdf(
    _app: &AppHandle,
    html_path: &Path,
    output_path: &Path,
) -> Result<(), AppError> {
    use std::process::Command;
    use std::thread;

    let edge = find_edge_executable().ok_or_else(|| {
        AppError::new(
            "EDGE_NOT_FOUND",
            "未找到 Microsoft Edge，无法导出 PDF。可以先尝试导出 HTML。",
            None,
        )
    })?;

    let file_url = tauri::Url::from_file_path(html_path).map_err(|_| {
        AppError::new(
            "EXPORT_FILE_URL_ERROR",
            "无法把临时 HTML 路径转换为可打印地址。可以先尝试导出 HTML。",
            Some(html_path.display().to_string()),
        )
    })?;
    let user_data_dir = output_path
        .parent()
        .unwrap_or_else(|| Path::new("."))
        .join(TEMP_HTML_DIR_NAME)
        .join("edge-profile");

    let mut edge_command = Command::new(edge);
    edge_command
        .arg("--headless")
        .arg("--disable-gpu")
        .arg("--no-first-run")
        .arg("--disable-extensions")
        .arg("--no-pdf-header-footer")
        .arg("--print-to-pdf-no-header")
        .arg(format!("--user-data-dir={}", user_data_dir.display()))
        .arg(format!("--print-to-pdf={}", output_path.display()))
        .arg(file_url.as_str());
    hide_console_window(&mut edge_command);

    let mut child = edge_command.spawn().map_err(|error| {
        AppError::new(
            "EDGE_PRINT_START_ERROR",
            "无法启动 Microsoft Edge PDF 导出。可以先尝试导出 HTML。",
            Some(error.to_string()),
        )
    })?;

    let deadline = SystemTime::now() + Duration::from_secs(60);
    loop {
        if let Some(status) = child.try_wait().map_err(|error| {
            AppError::new(
                "EDGE_PRINT_WAIT_ERROR",
                "等待 Microsoft Edge PDF 导出时失败。可以先尝试导出 HTML。",
                Some(error.to_string()),
            )
        })? {
            if !status.success() {
                return Err(AppError::new(
                    "EDGE_PRINT_FAILED",
                    "Microsoft Edge PDF 渲染失败。可以尝试导出 HTML 后用浏览器打印。",
                    Some(status.to_string()),
                ));
            }
            break;
        }

        if SystemTime::now() > deadline {
            let _ = child.kill();
            return Err(AppError::new(
                "EDGE_PRINT_TIMEOUT",
                "PDF 渲染超时。图片资源可能加载较慢，可以尝试导出 HTML。",
                Some(output_path.display().to_string()),
            ));
        }

        thread::sleep(Duration::from_millis(250));
    }

    if wait_for_pdf_file(output_path, Duration::from_secs(10)) {
        Ok(())
    } else {
        Err(AppError::new(
            "PDF_NOT_CREATED",
            "PDF 渲染结束但文件未生成，请检查保存路径是否可写或文件是否被占用。",
            Some(output_path.display().to_string()),
        ))
    }
}

fn wait_for_pdf_file(path: &Path, timeout: Duration) -> bool {
    let deadline = SystemTime::now() + timeout;
    let mut last_len = None;
    let mut stable_ticks = 0;

    loop {
        if let Ok(metadata) = fs::metadata(path) {
            let len = metadata.len();
            if len > 0 && Some(len) == last_len {
                stable_ticks += 1;
                if stable_ticks >= 2 {
                    return true;
                }
            } else {
                stable_ticks = 0;
                last_len = Some(len);
            }
        }

        if SystemTime::now() > deadline {
            return false;
        }

        std::thread::sleep(Duration::from_millis(200));
    }
}

#[cfg(windows)]
fn hide_console_window(command: &mut std::process::Command) {
    use std::os::windows::process::CommandExt;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
fn hide_console_window(_command: &mut std::process::Command) {}

#[cfg(windows)]
fn find_edge_executable() -> Option<PathBuf> {
    [
        PathBuf::from(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
        PathBuf::from(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
    ]
    .into_iter()
    .find(|path| path.exists())
    .or_else(|| Some(PathBuf::from("msedge")))
}

#[cfg(not(windows))]
fn print_clean_html_to_pdf(
    _app: &AppHandle,
    _html_path: &Path,
    _output_path: &Path,
) -> Result<(), AppError> {
    Err(AppError::new(
        "WEBVIEW2_UNSUPPORTED_PLATFORM",
        "PDF 导出当前需要 Windows 和 Microsoft Edge。",
        None,
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wait_for_pdf_file_returns_true_for_existing_nonempty_file() {
        let path = std::env::temp_dir().join(format!("article2pdf-test-{}.pdf", timestamp_millis()));
        fs::write(&path, b"%PDF-1.7\n").unwrap();

        assert!(wait_for_pdf_file(&path, Duration::from_secs(1)));

        let _ = fs::remove_file(path);
    }
}
