//! The host application: identity from a header, permissions from the user's name.

use laravel::Application;
use laravel::db;
use laravel::http::Request;
use laravel::inertia;
use laravel::testing::{MakesConsoleRequests, MakesHttpRequests, TestResponse};
use larustkit::plugins::StaticActivation;
use larustkit::security::PermissionSource;
use larustkit::tenancy::resolver::IdentityExtractor;
use larustkit::{BoxFuture, LarustkitServiceProvider, Scope};
use larustkit_jsonforms_builder::{ID, JsonFormsBuilder};
use serde_json::{Value, json};
use tokio::sync::{Mutex, MutexGuard};

pub const FORMS: &str = "/plugins/jsonforms-builder/forms";
/// Holds both permissions.
pub const AUTHOR: &str = "author";
/// Holds `view` only.
pub const VIEWER: &str = "viewer";
/// Holds `manage` only.
pub const MANAGER: &str = "manager";
/// Holds nothing.
pub const NOBODY: &str = "nobody";

pub const DEFINITION: &str = r#"{"schema":{"type":"object"},"uischema":{"type":"VerticalLayout"}}"#;

#[cfg(not(feature = "tenancy"))]
const URLS: [&str; 2] = ["JSONFORMS_GLOBAL_OWNER_URL", "JSONFORMS_GLOBAL_APP_URL"];
#[cfg(feature = "tenancy")]
const URLS: [&str; 2] = ["JSONFORMS_TENANT_OWNER_URL", "JSONFORMS_TENANT_APP_URL"];

#[cfg(feature = "tenancy")]
laravel::db::migrations!(fn host_migrations = "tests/postgres/migrations");

/// Header naming the acting user.
pub const LOGIN: &str = "x-test-login";

struct TestLogin;

impl IdentityExtractor for TestLogin {
    fn user_id<'a>(
        &'a self,
        request: &'a Request,
    ) -> BoxFuture<'a, laravel::Result<Option<String>>> {
        let login = request.header(LOGIN).map(String::from);
        Box::pin(std::future::ready(Ok(login)))
    }
}

struct PermissionsByName;

impl PermissionSource for PermissionsByName {
    fn permissions<'a>(
        &'a self,
        user_id: &'a str,
        _scope: &'a Scope,
    ) -> BoxFuture<'a, laravel::Result<Vec<String>>> {
        let actions: &[&str] = match user_id {
            AUTHOR => &["view", "manage"],
            VIEWER => &["view"],
            MANAGER => &["manage"],
            _ => &[],
        };
        let names = actions.iter().map(|action| format!("{ID}.{action}"));
        let names = names.collect();
        Box::pin(async move { Ok(names) })
    }
}

struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {}

fn provider(active: bool) -> LarustkitServiceProvider {
    let builder = LarustkitServiceProvider::builder();
    #[cfg(not(feature = "tenancy"))]
    let builder = builder.global_scope(larustkit::GlobalScope::new(TestLogin));
    #[cfg(feature = "tenancy")]
    let builder = builder.tenant_middleware(
        larustkit::TenantMiddleware::new(TestLogin).membership(crate::tenancy::EveryoneInAAndB),
    );
    let builder = builder
        .plugin(JsonFormsBuilder)
        .permission_source(PermissionsByName);
    if active {
        builder.activation(StaticActivation::new([ID])).build()
    } else {
        builder.build()
    }
}

/// One migrated, empty database, held by one test at a time.
pub struct Host {
    _serial: MutexGuard<'static, ()>,
    owner_url: String,
    app_url: String,
}

static SERIAL: Mutex<()> = Mutex::const_new(());

impl Host {
    /// `None` when no database is configured.
    pub async fn start() -> Option<Self> {
        let [owner_url, app_url] =
            URLS.map(|name| std::env::var(name).ok().filter(|url| !url.is_empty()));
        let (Some(owner_url), Some(app_url)) = (owner_url, app_url) else {
            assert!(
                std::env::var("LARUSTKIT_REQUIRE_PG").as_deref() != Ok("1"),
                "LARUSTKIT_REQUIRE_PG=1 without {URLS:?}: see scripts/dev-postgres.sh"
            );
            eprintln!("SKIPPED: {URLS:?} not set, see scripts/dev-postgres.sh");
            return None;
        };
        let host = Self {
            _serial: SERIAL.lock().await,
            owner_url,
            app_url,
        };
        host.migrate(&[]).await;
        Some(host)
    }

    /// Rebuilds the database as its owner.
    pub async fn migrate(&self, envs: &[(&'static str, &str)]) {
        let result = build(&self.owner_url, true, envs)
            .command("migrate:fresh")
            .await;
        eprintln!("{}{}", result.output(), result.error_output());
        result.assert_successful();
    }

    /// The application as it runs: as the runtime role.
    pub fn app(&self) -> Application {
        self.app_with(&[])
    }

    pub fn app_with(&self, envs: &[(&'static str, &str)]) -> Application {
        build(&self.app_url, true, envs)
    }

    pub fn app_without_activation(&self) -> Application {
        build(&self.app_url, false, &[])
    }

    #[cfg(not(feature = "tenancy"))]
    pub fn app_as_owner(&self, envs: &[(&'static str, &str)]) -> Application {
        build(&self.owner_url, true, envs)
    }

    /// A number read from the database by its owner, outside any scope.
    pub async fn count(&self, sql: &'static str) -> laravel::Result<i64> {
        let count = build(&self.owner_url, true, &[])
            .scope(async || db::default_connection()?.query(sql).scalar::<i64>().await)
            .await?;
        Ok(count.unwrap_or_default())
    }
}

fn build(url: &str, active: bool, envs: &[(&'static str, &str)]) -> Application {
    let builder = Application::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_providers(move |providers| {
            providers.add(provider(active));
        })
        .with_middleware(|middleware, _| {
            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests));
            });
        });
    #[cfg(feature = "tenancy")]
    let builder = builder.with_migrations(host_migrations());
    builder
        .with_envs([
            ("DB_CONNECTION", "postgres"),
            ("DATABASE_URL", url),
            ("DB_MAX_CONNECTIONS", "3"),
        ])
        .with_envs(envs.iter().copied())
        .create()
}

/// A user of the application, in organization A with the `tenancy` feature.
#[derive(Clone, Copy)]
pub struct Client<'a> {
    pub app: &'a Application,
    pub user: Option<&'a str>,
    pub organization: &'a str,
}

pub fn client<'a>(app: &'a Application, user: &'a str) -> Client<'a> {
    Client {
        app,
        user: Some(user),
        organization: "5a1e0f3c-7d42-4b8e-9c61-2f0d8e7ab101",
    }
}

pub fn guest(app: &Application) -> Client<'_> {
    Client {
        user: None,
        ..client(app, "")
    }
}

impl Client<'_> {
    /// An Inertia visit from the list of forms, its body sent byte for byte.
    pub async fn visit(&self, method: &str, path: &str, body: Option<&Value>) -> TestResponse {
        let request = match method {
            "GET" => self.app.get(path),
            "POST" => self.app.post(path),
            "PUT" => self.app.put(path),
            "DELETE" => self.app.delete(path),
            other => panic!("unexpected method {other}"),
        };
        let mut request = request
            .from(FORMS)
            .header("accept", "text/html, application/xhtml+xml")
            .header("x-requested-with", "XMLHttpRequest")
            .header("x-inertia", "true")
            .header("x-organization", self.organization);
        if let Some(user) = self.user {
            request = request.header(LOGIN, user);
        }
        if let Some(body) = body {
            request = request
                .header("content-type", "application/json")
                .body(body.to_string());
        }
        request.await
    }

    /// The page object of a successful `GET`.
    pub async fn page(&self, path: &str) -> Value {
        let response = self.visit("GET", path, None).await;
        response.assert_ok();
        response.json()
    }

    /// Creates a form and returns its URL.
    pub async fn create(&self, name: &str, definition: &str) -> String {
        let body = json!({ "name": name, "description": null, "definition": definition });
        let response = self.visit("POST", FORMS, Some(&body)).await;
        response.assert_found();
        let edit = response
            .header("location")
            .map(str::to_owned)
            .expect("a redirect");
        let start = edit.find(FORMS).expect("a URL of the plugin");
        edit[start..]
            .strip_suffix("/edit")
            .expect("the edit page")
            .to_owned()
    }
}
