//! The two front-end builds. They share every route: only the root view differs.

use std::str::FromStr;

use laravel::inertia::{self, RootPage};
use laravel::view::Html;
use larustkit_jsonforms_builder::JsonFormsBuilderConfig;
use vite::Vite;

/// The front-end build in use, from `JSONFORMS_UI`.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub(crate) enum Ui {
    #[default]
    React,
    Vue,
}

impl FromStr for Ui {
    type Err = &'static str;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value {
            "react" => Ok(Self::React),
            "vue" => Ok(Self::Vue),
            _ => Err("expected `react` or `vue`"),
        }
    }
}

impl Ui {
    /// Entry of the build, relative to the root of its Vite configuration.
    const fn entry(self) -> &'static str {
        match self {
            Self::React => "resources/js/react/app.tsx",
            Self::Vue => "resources/js/vue/app.ts",
        }
    }

    const fn build_dir(self) -> &'static str {
        match self {
            Self::React => "build/react",
            Self::Vue => "build/vue",
        }
    }
}

/// `laravel::view::vite` always reads `public/build`: this one reads the directory of the
/// selected build.
fn vite(ui: Ui) -> Vite {
    let app = &laravel::config().app;
    Vite::with_public_dir(app.public_path(""))
        .build_dir(ui.build_dir())
        .watch(app.debug)
}

/// Language of the pages' texts: French for a French locale, English otherwise.
fn html_lang(locale: &str) -> &'static str {
    let language = locale.split(['-', '_']).next().unwrap_or_default();
    if language.eq_ignore_ascii_case("fr") {
        "fr"
    } else {
        "en"
    }
}

fn current() -> Ui {
    *laravel::config().section::<Ui>()
}

pub(crate) struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    fn root_view(&self, page: &RootPage<'_>) -> laravel::Result<Html> {
        let config = laravel::config();
        let locale = &config.section::<JsonFormsBuilderConfig>().locale;
        let lang = html_lang(locale);
        let ui = current();
        Ok(Html::raw(format!(
            r#"<!DOCTYPE html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{assets}
{head}
</head>
<body>
{body}
</body>
</html>
"#,
            assets = vite(ui).tags([ui.entry()]),
            head = page.head(),
            body = page.body(),
        )))
    }

    /// The default version hashes `public/build`, which holds no manifest here.
    fn version(&self) -> Option<String> {
        vite(current()).manifest_hash()
    }
}

#[cfg(test)]
mod tests {
    use super::html_lang;

    #[test]
    fn the_page_language_is_the_one_of_its_texts() {
        for locale in ["fr", "FR", "fr-CA", "fr_FR"] {
            assert_eq!(html_lang(locale), "fr", "{locale}");
        }
        for locale in ["en", "en-FR", "frr", "de", ""] {
            assert_eq!(html_lang(locale), "en", "{locale}");
        }
    }
}
