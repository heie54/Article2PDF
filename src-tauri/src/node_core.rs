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
    let mut node_command = Command::new(node_executable_path());
    node_command.arg(script).arg(command).arg(payload.to_string());
    hide_console_window(&mut node_command);

    let output = node_command.output().map_err(|error| {
        AppError::new(
            "NODE_CORE_START_ERROR",
            "Node sidecar failed to start. Make sure Node.js is available.",
            Some(error.to_string()),
        )
    })?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);

    let envelope: NodeEnvelope<T> = serde_json::from_str(stdout.trim()).map_err(|error| {
        AppError::new(
            "NODE_CORE_PARSE_ERROR",
            "Node sidecar returned data that could not be parsed.",
            Some(format!("{error}; stderr: {stderr}; stdout: {stdout}")),
        )
    })?;

    if envelope.ok {
        envelope.data.ok_or_else(|| {
            AppError::new(
                "NODE_CORE_EMPTY_DATA",
                "Node sidecar returned no result data.",
                None,
            )
        })
    } else {
        Err(envelope.error.unwrap_or_else(|| {
            AppError::new(
                "NODE_CORE_ERROR",
                "Node sidecar execution failed.",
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
    let candidates = node_script_candidates();
    for script in &candidates {
        if script.exists() {
            return Ok(script.clone());
        }
    }

    Err(AppError::new(
        "NODE_CORE_NOT_FOUND",
        "Node sidecar script was not found.",
        Some(
            candidates
                .iter()
                .map(|path| path.display().to_string())
                .collect::<Vec<_>>()
                .join("; "),
        ),
    ))
}

fn node_executable_path() -> PathBuf {
    let Some(exe_dir) = current_exe_dir() else {
        return PathBuf::from("node");
    };

    [
        exe_dir.join("runtime").join("node.exe"),
        exe_dir.join("node.exe"),
        exe_dir.join("node").join("node.exe"),
    ]
    .into_iter()
    .find(|path| path.exists())
    .unwrap_or_else(|| PathBuf::from("node"))
}

fn node_script_candidates() -> Vec<PathBuf> {
    node_script_candidates_for_dirs(
        current_exe_dir(),
        std::env::current_dir().ok(),
        PathBuf::from(env!("CARGO_MANIFEST_DIR")),
    )
}

fn node_script_candidates_for_dirs(
    exe_dir: Option<PathBuf>,
    current_dir: Option<PathBuf>,
    manifest_dir: PathBuf,
) -> Vec<PathBuf> {
    let mut candidates = Vec::new();

    if let Some(exe_dir) = exe_dir {
        candidates.push(core_node_cli_path(exe_dir.join("core-node")));
        candidates.push(core_node_cli_path(exe_dir.join("resources").join("core-node")));
    }

    if let Some(current_dir) = current_dir {
        candidates.push(core_node_cli_path(current_dir.join("core-node")));
    }

    candidates.push(core_node_cli_path(manifest_dir.join("..").join("core-node")));
    dedupe_paths(candidates)
}

fn core_node_cli_path(base_dir: PathBuf) -> PathBuf {
    base_dir.join("src").join("cli.js")
}

fn dedupe_paths(paths: Vec<PathBuf>) -> Vec<PathBuf> {
    let mut unique = Vec::new();
    for path in paths {
        if !unique.iter().any(|known| known == &path) {
            unique.push(path);
        }
    }
    unique
}

fn current_exe_dir() -> Option<PathBuf> {
    std::env::current_exe()
        .ok()
        .and_then(|path| path.parent().map(PathBuf::from))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn node_script_candidates_prefer_portable_layout() {
        let candidates = node_script_candidates_for_dirs(
            Some(PathBuf::from(r"C:\Article2PDF")),
            Some(PathBuf::from(r"C:\Article2PDF")),
            PathBuf::from(r"C:\dev\Article2PDF\src-tauri"),
        );

        assert_eq!(
            candidates[0],
            PathBuf::from(r"C:\Article2PDF\core-node\src\cli.js")
        );
        assert_eq!(
            candidates[1],
            PathBuf::from(r"C:\Article2PDF\resources\core-node\src\cli.js")
        );
        assert_eq!(
            candidates[2],
            PathBuf::from(r"C:\dev\Article2PDF\src-tauri\..\core-node\src\cli.js")
        );
    }
}
