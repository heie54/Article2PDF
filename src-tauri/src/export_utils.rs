use std::path::{Path, PathBuf};
use std::process::Command;

use crate::models::AppError;

pub fn suggested_file_name(title: &str, extension: &str) -> String {
    let stem = safe_file_stem(title);
    format!("{stem}.{extension}")
}

pub fn safe_file_stem(title: &str) -> String {
    let clean: String = title
        .chars()
        .map(|ch| match ch {
            '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '_',
            ch if ch.is_control() => '_',
            _ => ch,
        })
        .take(80)
        .collect();

    let trimmed = clean.trim().trim_matches('.').trim();
    if trimmed.is_empty() {
        "article".to_string()
    } else {
        trimmed.to_string()
    }
}

pub fn prompt_save_file(
    title: &str,
    extension: &str,
    filter_name: &str,
) -> Result<Option<PathBuf>, AppError> {
    let file_name = suggested_file_name(title, extension);
    prompt_save_file_with_name(&file_name, extension, filter_name)
}

#[cfg(windows)]
fn prompt_save_file_with_name(
    file_name: &str,
    extension: &str,
    filter_name: &str,
) -> Result<Option<PathBuf>, AppError> {
    let script = format!(
        r#"
Add-Type -AssemblyName System.Windows.Forms
$dialog = New-Object System.Windows.Forms.SaveFileDialog
$dialog.FileName = {file_name}
$dialog.DefaultExt = {extension}
$dialog.Filter = {filter}
$dialog.OverwritePrompt = $true
$dialog.AddExtension = $true
if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {{
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  Write-Output $dialog.FileName
}}
"#,
        file_name = powershell_string(file_name),
        extension = powershell_string(extension),
        filter = powershell_string(&format!("{filter_name} (*.{extension})|*.{extension}|All files (*.*)|*.*")),
    );

    let mut command = Command::new("powershell");
    command
        .arg("-NoProfile")
        .arg("-STA")
        .arg("-Command")
        .arg(script);
    hide_console_window(&mut command);

    let output = command
        .output()
        .map_err(|error| {
            AppError::new(
                "SAVE_DIALOG_ERROR",
                "无法打开保存文件对话框。",
                Some(error.to_string()),
            )
        })?;

    if !output.status.success() {
        return Err(AppError::new(
            "SAVE_DIALOG_ERROR",
            "保存文件对话框执行失败。",
            Some(String::from_utf8_lossy(&output.stderr).to_string()),
        ));
    }

    let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if path.is_empty() {
        Ok(None)
    } else {
        Ok(Some(PathBuf::from(path)))
    }
}

#[cfg(not(windows))]
fn prompt_save_file_with_name(
    file_name: &str,
    _extension: &str,
    _filter_name: &str,
) -> Result<Option<PathBuf>, AppError> {
    Ok(Some(Path::new(".").join(file_name)))
}

#[cfg(windows)]
fn hide_console_window(command: &mut Command) {
    use std::os::windows::process::CommandExt;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
fn hide_console_window(_command: &mut Command) {}

#[cfg(windows)]
fn powershell_string(value: &str) -> String {
    format!("'{}'", value.replace('\'', "''"))
}

pub fn ensure_parent_dir(path: &Path) -> Result<(), AppError> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|error| {
            AppError::new(
                "EXPORT_DIR_ERROR",
                "无法创建导出目录。",
                Some(error.to_string()),
            )
        })?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn safe_file_stem_replaces_windows_invalid_chars() {
        assert_eq!(safe_file_stem(r#"A/B:C*D?E"F<G>H|I"#), "A_B_C_D_E_F_G_H_I");
    }

    #[test]
    fn safe_file_stem_uses_default_for_empty_titles() {
        assert_eq!(safe_file_stem("  ...  "), "article");
    }

    #[test]
    fn suggested_file_name_uses_extension() {
        assert_eq!(suggested_file_name("文章", "md"), "文章.md");
    }
}
