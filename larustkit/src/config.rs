use laravel::config::Env;

/// Settings of the plugin.
///
/// Laravel Rust 0.4 has no application locale: it is read from `APP_LOCALE` (default `en`), for
/// the pages and for the validation messages. An application that keeps it elsewhere overrides it:
///
/// ```no_run
/// # use larustkit_jsonforms_builder::JsonFormsBuilderConfig;
/// laravel::Application::configure().with_config(|config, _| {
///     config.section_mut::<JsonFormsBuilderConfig>().locale = "fr".to_owned();
/// });
/// ```
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct JsonFormsBuilderConfig {
    /// Locale given to the pages (`fr`, `en`, `en-GB`…): French texts for French, English ones
    /// otherwise.
    pub locale: String,
}

impl JsonFormsBuilderConfig {
    pub(crate) fn from_env(env: &Env) -> Self {
        Self {
            locale: env.get("APP_LOCALE").unwrap_or_else(|| "en".to_owned()),
        }
    }
}

/// The configured locale.
pub(crate) fn locale() -> String {
    laravel::config()
        .section::<JsonFormsBuilderConfig>()
        .locale
        .clone()
}
