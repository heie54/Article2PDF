use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use tauri::AppHandle;

use crate::models::{AppError, ArticleDocument, FormattingSettings};
use crate::node_core;

const PDF_DIR_NAME: &str = "pdf";
const TEMP_HTML_DIR_NAME: &str = ".article2pdf-temp";

pub fn export_pdf(
    app: AppHandle,
    article: ArticleDocument,
    settings: FormattingSettings,
) -> Result<String, AppError> {
    let project_root = project_root();
    let _ = append_export_log(&project_root, "export started");
    let html = node_core::generate_clean_html(article.clone(), settings)?;
    let _ = append_export_log(&project_root, "clean html generated");
    let output_path = unique_pdf_output_path(&pdf_output_path(&project_root, &article.title));
    let pdf_dir = output_path.parent().ok_or_else(|| {
        AppError::new(
            "EXPORT_PATH_ERROR",
            "Could not resolve the project pdf directory.",
            Some(output_path.display().to_string()),
        )
    })?;

    fs::create_dir_all(pdf_dir).map_err(|error| {
        let _ = append_export_log(&project_root, &format!("create pdf dir failed: {error}"));
        AppError::new(
            "EXPORT_DIR_ERROR",
            "Could not create the project pdf directory.",
            Some(error.to_string()),
        )
    })?;

    let temp_dir = pdf_dir.join(TEMP_HTML_DIR_NAME);
    fs::create_dir_all(&temp_dir).map_err(|error| {
        let _ = append_export_log(&project_root, &format!("create temp dir failed: {error}"));
        AppError::new(
            "EXPORT_TEMP_ERROR",
            "Could not create the temporary HTML directory.",
            Some(error.to_string()),
        )
    })?;

    let html_path = temp_dir.join(format!("{}.html", timestamp_millis()));
    fs::write(&html_path, html).map_err(|error| {
        let _ = append_export_log(&project_root, &format!("write temp html failed: {error}"));
        AppError::new(
            "EXPORT_TEMP_ERROR",
            "Could not write temporary clean HTML.",
            Some(error.to_string()),
        )
    })?;
    let _ = append_export_log(
        &project_root,
        &format!("temporary clean html: {}", html_path.display()),
    );

    let result = print_clean_html_to_pdf(&app, &html_path, &output_path);
    let _ = fs::remove_file(&html_path);
    if let Err(error) = result {
        let _ = append_export_log(
            &project_root,
            &format!(
                "export failed: code={} message={} details={:?}",
                error.code, error.message, error.details
            ),
        );
        return Err(error);
    }

    let _ = append_export_log(
        &project_root,
        &format!("pdf created: {}", output_path.display()),
    );
    Ok(output_path.display().to_string())
}

fn project_root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .map(Path::to_path_buf)
        .unwrap_or_else(|| PathBuf::from("."))
}

fn pdf_output_path(project_root: &Path, title: &str) -> PathBuf {
    project_root
        .join(PDF_DIR_NAME)
        .join(suggested_file_name(title))
}

fn suggested_file_name(title: &str) -> String {
    let clean: String = title
        .chars()
        .map(|ch| match ch {
            '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '_',
            ch if ch.is_control() => '_',
            _ => ch,
        })
        .take(80)
        .collect();

    if clean.trim().is_empty() {
        "article.pdf".to_string()
    } else {
        format!("{}.pdf", clean.trim())
    }
}

fn unique_pdf_output_path(base: &Path) -> PathBuf {
    if !base.exists() {
        return base.to_path_buf();
    }

    let stem = base
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("article");
    let parent = base.parent().unwrap_or_else(|| Path::new("."));

    for index in 1..1000 {
        let candidate = parent.join(format!("{stem}-{index}.pdf"));
        if !candidate.exists() {
            return candidate;
        }
    }

    parent.join(format!("{stem}-{}.pdf", timestamp_millis()))
}

fn timestamp_millis() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
}

fn export_log_path(project_root: &Path) -> PathBuf {
    project_root.join(PDF_DIR_NAME).join("export.log")
}

fn append_export_log(project_root: &Path, message: &str) -> std::io::Result<()> {
    let pdf_dir = project_root.join(PDF_DIR_NAME);
    fs::create_dir_all(&pdf_dir)?;
    let line = format!("[{}] {}\n", timestamp_millis(), message);
    fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(export_log_path(project_root))?
        .write_all(line.as_bytes())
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
            "Could not find Microsoft Edge for PDF export.",
            None,
        )
    })?;
    let project_root = project_root();
    let _ = append_export_log(
        &project_root,
        &format!("edge executable: {}", edge.display()),
    );

    let file_url = tauri::Url::from_file_path(html_path).map_err(|_| {
        AppError::new(
            "EXPORT_FILE_URL_ERROR",
            "Could not convert clean HTML path to a file URL.",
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

    let mut child = edge_command.spawn()
        .map_err(|error| {
            let _ = append_export_log(&project_root, &format!("edge start failed: {error}"));
            AppError::new(
                "EDGE_PRINT_START_ERROR",
                "Could not start Microsoft Edge PDF export.",
                Some(error.to_string()),
            )
        })?;

    let deadline = SystemTime::now() + Duration::from_secs(60);
    loop {
        if let Some(status) = child.try_wait().map_err(|error| {
            AppError::new(
                "EDGE_PRINT_WAIT_ERROR",
                "Could not wait for Microsoft Edge PDF export.",
                Some(error.to_string()),
            )
        })? {
            if !status.success() {
                let _ = append_export_log(
                    &project_root,
                    &format!("edge exited with failure: {status}"),
                );
                return Err(AppError::new(
                    "EDGE_PRINT_FAILED",
                    "Microsoft Edge PDF export failed.",
                    Some(status.to_string()),
                ));
            }
            let _ = append_export_log(&project_root, &format!("edge exited: {status}"));
            break;
        }

        if SystemTime::now() > deadline {
            let _ = child.kill();
            let _ = append_export_log(&project_root, "edge export timed out");
            return Err(AppError::new(
                "EDGE_PRINT_TIMEOUT",
                "Timed out while Microsoft Edge was exporting the PDF.",
                Some(output_path.display().to_string()),
            ));
        }

        thread::sleep(Duration::from_millis(250));
    }

    if output_path.exists() {
        let _ = append_export_log(&project_root, "output file exists after edge export");
        Ok(())
    } else {
        let _ = append_export_log(&project_root, "edge finished but output file is missing");
        Err(AppError::new(
            "PDF_NOT_CREATED",
            "The PDF export command finished but no PDF file was created.",
            Some(output_path.display().to_string()),
        ))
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
        "PDF export currently requires Windows WebView2.",
        None,
    ))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    #[test]
    fn output_path_uses_project_pdf_directory() {
        let root = Path::new("D:\\rust_program\\Article2PDF");
        let path = pdf_output_path(root, "A/B:C*D?");

        assert_eq!(path, root.join("pdf").join("A_B_C_D_.pdf"));
    }
}
