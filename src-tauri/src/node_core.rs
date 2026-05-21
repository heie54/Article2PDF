use std::path::PathBuf;
use std::process::Command;

use serde::de::DeserializeOwned;
use serde_json::json;

use crate::models::{AppError, ArticleDocument, ArticleTemplateInfo, FormattingSettings, NodeEnvelope};

pub fn extract_article(url: String) -> Result<ArticleDocument, AppError> {
    run_node("extract", json!({ "url": url }))
}

pub fn generate_clean_html(
    article: ArticleDocument,
    settings: FormattingSettings,
) -> Result<String, AppError> {
    run_node("html", json!({ "article": article, "settings": settings }))
}

pub fn generate_markdown(article: ArticleDocument) -> Result<String, AppError> {
    run_node("markdown", json!({ "article": article }))
}

pub fn list_templates() -> Result<Vec<ArticleTemplateInfo>, AppError> {
    run_node("templates", json!({}))
}

fn run_node<T: DeserializeOwned>(command: &str, payload: serde_json::Value) -> Result<T, AppError> {
    let script = node_script_path()?;
    let mut node_command = Command::new("node");
    node_command.arg(script).arg(command).arg(payload.to_string());
    hide_console_window(&mut node_command);

    let output = node_command.output()
        .map_err(|error| {
            AppError::new(
                "NODE_CORE_START_ERROR",
                "Node sidecar 启动失败，请确认 Node.js 可用。",
                Some(error.to_string()),
            )
        })?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);

    let envelope: NodeEnvelope<T> = serde_json::from_str(stdout.trim()).map_err(|error| {
        AppError::new(
            "NODE_CORE_PARSE_ERROR",
            "Node sidecar 返回了无法解析的数据。",
            Some(format!("{error}; stderr: {stderr}; stdout: {stdout}")),
        )
    })?;

    if envelope.ok {
        envelope.data.ok_or_else(|| {
            AppError::new(
                "NODE_CORE_EMPTY_DATA",
                "Node sidecar 没有返回结果数据。",
                None,
            )
        })
    } else {
        Err(envelope.error.unwrap_or_else(|| {
            AppError::new(
                "NODE_CORE_ERROR",
                "Node sidecar 执行失败。",
                Some(stderr.to_string()),
            )
        }))
    }
}

#[cfg(windows)]
fn hide_console_window(command: &mut Command) {
    use std::os::windows::process::CommandExt;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
fn hide_console_window(_command: &mut Command) {}

fn node_script_path() -> Result<PathBuf, AppError> {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let script = manifest_dir.join("..").join("core-node").join("src").join("cli.js");
    if script.exists() {
        Ok(script)
    } else {
        Err(AppError::new(
            "NODE_CORE_NOT_FOUND",
            "未找到 Node sidecar 脚本。",
            Some(script.display().to_string()),
        ))
    }
}
