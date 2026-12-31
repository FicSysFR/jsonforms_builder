//! The host as a browser sees it: which build it links, which page it renders, for whom.
//!
//! The builds are two fixture manifests, so that these tests need no Node. The pages read
//! PostgreSQL: see `scripts/dev-postgres.sh`.

use std::fs;
use std::path::{Path, PathBuf};

use jsonforms_builder_host::{FORMS, configure, demo};
use laravel::Application;
use laravel::testing::prelude::*;
use serde_json::json;
use tokio::sync::OnceCell;

const INDEX: &str = "jsonforms-builder::Forms/Index";

/// A base directory holding both builds, removed at the end of the test.
struct BaseDir(PathBuf);

impl BaseDir {
    fn new(test: &str) -> Self {
        let root =
            std::env::temp_dir().join(format!("jsonforms-host-{test}-{}", std::process::id()));
        for (ui, entry) in [("react", "app.tsx"), ("vue", "app.ts")] {
            let dir = root.join("public/build").join(ui).join(".vite");
            fs::create_dir_all(&dir).expect("a writable temporary directory");
            let source = format!("resources/js/{ui}/{entry}");
            let manifest = json!({
                source: { "file": format!("assets/{ui}.js"), "css": [format!("assets/{ui}.css")] }
            });
            fs::write(dir.join("manifest.json"), manifest.to_string()).expect("a manifest");
        }
        Self(root)
    }
}

impl Drop for BaseDir {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn app(base: &Path, database_url: &str, envs: &[(&'static str, &str)]) -> Application {
    configure()
        .for_testing(base)
        .with_envs([
            ("DB_CONNECTION", "postgres"),
            ("DATABASE_URL", database_url),
        ])
        .with_envs(envs.iter().copied())
        .create()
}

/// The migrated database: URL of its runtime role. `None` when no database is configured.
async fn database(base: &Path) -> Option<String> {
    let [owner, runtime] = ["JSONFORMS_HOST_OWNER_URL", "JSONFORMS_HOST_APP_URL"]
        .map(|name| std::env::var(name).ok().filter(|url| !url.is_empty()));
    let (Some(owner), Some(runtime)) = (owner, runtime) else {
        assert!(
            std::env::var("LARUSTKIT_REQUIRE_PG").as_deref() != Ok("1"),
            "LARUSTKIT_REQUIRE_PG=1 without JSONFORMS_HOST_*_URL: see scripts/dev-postgres.sh"
        );
        eprintln!("SKIPPED: JSONFORMS_HOST_*_URL not set, see scripts/dev-postgres.sh");
        return None;
    };
    // The development database: its forms are kept. One migration for tests running in parallel.
    static MIGRATED: OnceCell<()> = OnceCell::const_new();
    MIGRATED
        .get_or_init(|| async {
            app(base, &owner, &[])
                .command("migrate")
                .await
                .assert_successful();
        })
        .await;
    Some(runtime)
}

const NO_DATABASE: &str = "postgres://unused@127.0.0.1:1/unused";

#[tokio::test]
async fn each_ui_links_its_own_build_and_renders_the_list() {
    let base = BaseDir::new("ui");
    let Some(url) = database(&base.0).await else {
        return;
    };
    let mut versions = Vec::new();
    for (envs, ui, other) in [
        (&[][..], "react", "vue"),
        (&[("JSONFORMS_UI", "react")][..], "react", "vue"),
        (&[("JSONFORMS_UI", "vue")][..], "vue", "react"),
    ] {
        let app = app(&base.0, &url, envs);
        let response = app
            .get(FORMS)
            .with_session(json!({ (demo::SESSION_ROLE): demo::EDITOR }))
            .await;
        response.assert_ok();
        let html = response.text();
        assert!(
            html.contains(&format!(r#"src="/build/{ui}/assets/{ui}.js""#)),
            "{html}"
        );
        assert!(
            html.contains(&format!(r#"href="/build/{ui}/assets/{ui}.css""#)),
            "{html}"
        );
        assert!(!html.contains(&format!("/build/{other}/")), "{html}");

        let page = response.assert_inertia();
        page.equals("can.manage", true).has("forms");
        assert_eq!(page.page().component, INDEX);
        versions.push(page.page().version.clone());
    }
    assert_eq!(versions[0], versions[1]);
    assert_ne!(versions[1], versions[2], "each build has its asset version");
}

#[tokio::test]
async fn a_reader_cannot_manage() {
    let base = BaseDir::new("reader");
    let Some(url) = database(&base.0).await else {
        return;
    };
    let app = app(&base.0, &url, &[]);
    let reader = json!({ (demo::SESSION_ROLE): demo::READER });
    app.get(FORMS)
        .with_session(reader.clone())
        .await
        .assert_inertia()
        .equals("can.manage", false);
    app.get(format!("{FORMS}/create"))
        .with_session(reader)
        .await
        .assert_forbidden();
}

#[tokio::test]
async fn the_demo_identity_exists_only_in_local_and_testing() {
    let base = BaseDir::new("demo");
    let editor = json!({ (demo::SESSION_ROLE): demo::EDITOR });

    let testing = app(&base.0, NO_DATABASE, &[]);
    testing.get("/").await.assert_redirect_to(FORMS);
    testing.get(FORMS).await.assert_forbidden();
    testing.post("/demo/reader").await.assert_redirect_to(FORMS);
    testing.post("/demo/admin").await.assert_not_found();

    let production = app(&base.0, NO_DATABASE, &[("APP_ENV", "production")]);
    production
        .get(FORMS)
        .with_session(editor)
        .await
        .assert_forbidden();
    production.post("/demo/editor").await.assert_not_found();
}
