use std::fs;
use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager};

use crate::models::{AppError, FormattingSettings};

const CONFIG_FILE_NAME: &str = "formatting-settings.json";

pub fn load_formatting_settings(app: AppHandle) -> Result<FormattingSettings, AppError> {
    let path = config_path(&app)?;
    Ok(load_formatting_settings_from_path(&path))
}

pub fn save_formatting_settings(
    app: AppHandle,
    settings: FormattingSettings,
) -> Result<(), AppError> {
    let path = config_path(&app)?;
    save_formatting_settings_to_path(&path, &normalize_formatting_settings(settings))
}

fn config_path(app: &AppHandle) -> Result<PathBuf, AppError> {
    let dir = app.path().app_config_dir().map_err(|error| {
        AppError::new(
            "CONFIG_DIR_ERROR",
            "无法定位应用配置目录。",
            Some(error.to_string()),
        )
    })?;
    Ok(dir.join(CONFIG_FILE_NAME))
}

fn load_formatting_settings_from_path(path: &Path) -> FormattingSettings {
    let Ok(raw) = fs::read_to_string(path) else {
        return default_formatting_settings();
    };
    let Ok(settings) = serde_json::from_str::<FormattingSettings>(&raw) else {
        return default_formatting_settings();
    };
    normalize_formatting_settings(settings)
}

fn save_formatting_settings_to_path(
    path: &Path,
    settings: &FormattingSettings,
) -> Result<(), AppError> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| {
            AppError::new(
                "CONFIG_WRITE_ERROR",
                "无法创建配置目录。",
                Some(error.to_string()),
            )
        })?;
    }

    let content = serde_json::to_string_pretty(settings).map_err(|error| {
        AppError::new(
            "CONFIG_SERIALIZE_ERROR",
            "无法序列化排版配置。",
            Some(error.to_string()),
        )
    })?;

    fs::write(path, content).map_err(|error| {
        AppError::new(
            "CONFIG_WRITE_ERROR",
            "无法保存排版配置。",
            Some(error.to_string()),
        )
    })
}

fn default_formatting_settings() -> FormattingSettings {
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

fn normalize_formatting_settings(settings: FormattingSettings) -> FormattingSettings {
    let defaults = default_formatting_settings();
    FormattingSettings {
        template_id: allowed_string(settings.template_id, &["standard-reading", "compact-print", "archive-clean"])
            .or(defaults.template_id),
        page_size: allowed_required(settings.page_size, &["A4"], &defaults.page_size),
        margin_size: allowed_required(settings.margin_size, &["small", "medium", "large"], &defaults.margin_size),
        font_family: allowed_required(
            settings.font_family,
            &["system", "microsoft-yahei", "simsun"],
            &defaults.font_family,
        ),
        font_size: if [14, 16, 18, 20].contains(&settings.font_size) {
            settings.font_size
        } else {
            defaults.font_size
        },
        line_height: if [1.5_f32, 1.7, 2.0]
            .iter()
            .any(|value| (settings.line_height - value).abs() < f32::EPSILON)
        {
            settings.line_height
        } else {
            defaults.line_height
        },
        keep_images: settings.keep_images,
        show_source_url: settings.show_source_url,
        show_export_time: settings.show_export_time,
        paragraph_spacing: allowed_string(settings.paragraph_spacing, &["compact", "standard", "wide"])
            .or(defaults.paragraph_spacing),
        first_line_indent: settings.first_line_indent.or(defaults.first_line_indent),
        content_width: allowed_string(settings.content_width, &["narrow", "standard", "wide"])
            .or(defaults.content_width),
        center_title: settings.center_title.or(defaults.center_title),
        show_excerpt: settings.show_excerpt.or(defaults.show_excerpt),
        monochrome: settings.monochrome.or(defaults.monochrome),
        show_header: settings.show_header.or(defaults.show_header),
        header_content: allowed_string(settings.header_content, &["title", "site", "blank"])
            .or(defaults.header_content),
        show_footer: settings.show_footer.or(defaults.show_footer),
        footer_content: allowed_string(
            settings.footer_content,
            &[
                "page-number",
                "source-url",
                "export-time",
                "page-source",
                "page-export-time",
            ],
        )
        .or(defaults.footer_content),
        page_number_mode: allowed_string(settings.page_number_mode, &["none", "simple", "current-total"])
            .or(defaults.page_number_mode),
        image_max_width: allowed_string(settings.image_max_width, &["small", "medium", "large", "fit"])
            .or(defaults.image_max_width),
        image_align: allowed_string(settings.image_align, &["left", "center", "right"])
            .or(defaults.image_align),
        show_captions: settings.show_captions.or(defaults.show_captions),
        image_spacing: allowed_string(settings.image_spacing, &["compact", "standard", "wide"])
            .or(defaults.image_spacing),
        image_failure_mode: allowed_string(settings.image_failure_mode, &["hide", "placeholder"])
            .or(defaults.image_failure_mode),
    }
}

fn allowed_required(value: String, allowed: &[&str], fallback: &str) -> String {
    if allowed.iter().any(|candidate| *candidate == value) {
        value
    } else {
        fallback.to_string()
    }
}

fn allowed_string(value: Option<String>, allowed: &[&str]) -> Option<String> {
    value.filter(|candidate| allowed.iter().any(|allowed_value| *allowed_value == candidate))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn missing_config_returns_defaults() {
        let path = std::env::temp_dir().join("article2pdf-missing-formatting-settings.json");
        let _ = fs::remove_file(&path);

        let settings = load_formatting_settings_from_path(&path);

        assert_eq!(settings.template_id.as_deref(), Some("standard-reading"));
        assert_eq!(settings.paragraph_spacing.as_deref(), Some("standard"));
        assert_eq!(settings.content_width.as_deref(), Some("standard"));
    }

    #[test]
    fn damaged_config_returns_defaults() {
        let path = std::env::temp_dir().join("article2pdf-damaged-formatting-settings.json");
        fs::write(&path, "{not json").unwrap();

        let settings = load_formatting_settings_from_path(&path);

        assert_eq!(settings.template_id.as_deref(), Some("standard-reading"));
        assert_eq!(settings.font_size, 16);

        let _ = fs::remove_file(path);
    }

    #[test]
    fn save_and_load_round_trip_settings() {
        let path = std::env::temp_dir().join("article2pdf-formatting-settings-roundtrip.json");
        let mut settings = default_formatting_settings();
        settings.template_id = Some("compact-print".to_string());
        settings.paragraph_spacing = Some("wide".to_string());
        settings.first_line_indent = Some(true);
        settings.content_width = Some("wide".to_string());
        settings.center_title = Some(true);
        settings.show_excerpt = Some(true);
        settings.monochrome = Some(true);
        settings.show_header = Some(true);
        settings.header_content = Some("site".to_string());
        settings.show_footer = Some(true);
        settings.footer_content = Some("page-export-time".to_string());
        settings.page_number_mode = Some("simple".to_string());
        settings.image_max_width = Some("small".to_string());
        settings.image_align = Some("left".to_string());
        settings.show_captions = Some(false);
        settings.image_spacing = Some("wide".to_string());
        settings.image_failure_mode = Some("placeholder".to_string());

        save_formatting_settings_to_path(&path, &settings).unwrap();
        let loaded = load_formatting_settings_from_path(&path);

        assert_eq!(loaded.template_id.as_deref(), Some("compact-print"));
        assert_eq!(loaded.paragraph_spacing.as_deref(), Some("wide"));
        assert_eq!(loaded.first_line_indent, Some(true));
        assert_eq!(loaded.content_width.as_deref(), Some("wide"));
        assert_eq!(loaded.center_title, Some(true));
        assert_eq!(loaded.show_excerpt, Some(true));
        assert_eq!(loaded.monochrome, Some(true));
        assert_eq!(loaded.show_header, Some(true));
        assert_eq!(loaded.header_content.as_deref(), Some("site"));
        assert_eq!(loaded.show_footer, Some(true));
        assert_eq!(loaded.footer_content.as_deref(), Some("page-export-time"));
        assert_eq!(loaded.page_number_mode.as_deref(), Some("simple"));
        assert_eq!(loaded.image_max_width.as_deref(), Some("small"));
        assert_eq!(loaded.image_align.as_deref(), Some("left"));
        assert_eq!(loaded.show_captions, Some(false));
        assert_eq!(loaded.image_spacing.as_deref(), Some("wide"));
        assert_eq!(loaded.image_failure_mode.as_deref(), Some("placeholder"));

        let _ = fs::remove_file(path);
    }
}
