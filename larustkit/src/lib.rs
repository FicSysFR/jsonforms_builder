//! Larustkit plugin `jsonforms-builder`: create, edit and fill JSON Forms definitions with the
//! visual builder, through Inertia pages available in React and in Vue.
//!
//! ```no_run
//! use larustkit::LarustkitServiceProvider;
//! # fn configure(scope: larustkit::GlobalScope) {
//! let provider = LarustkitServiceProvider::builder()
//!     .global_scope(scope)
//!     .plugin(larustkit_jsonforms_builder::JsonFormsBuilder)
//!     .build();
//! # }
//! ```
//!
//! # Permissions
//!
//! [`VIEW`] opens the list and a form; [`MANAGE`] creates, edits and deletes. They are
//! independent grants, as everywhere in Larustkit: `MANAGE` does **not** imply `VIEW`. Give both
//! to authors, since deleting a form leads back to the list.
//!
//! # Modes
//!
//! The mode is chosen at compile time and each one has its own migration for the same table,
//! `public.jsonforms_builder_forms`:
//!
//! - **global** (default): one list of forms for the whole application, behind
//!   [`GlobalScope`](larustkit::GlobalScope). No Larustkit migration is needed. The migration
//!   grants the table to Larustkit's runtime role (`LARUSTKIT_APP_ROLE`, `larustkit_app` by
//!   default) when that role exists; an application running as another role grants it itself.
//! - **`tenancy`** (Cargo feature): forms belong to an organization and are isolated by
//!   PostgreSQL Row Level Security. The host needs a tenant middleware, `uuid` organization keys
//!   and its `larustkit::db::rls_v1!()` migration.
//!
//! A build refuses to work in the other kind of scope: without `tenancy`, every organization
//! would share the same forms. Switching the mode of an existing database is **not supported**:
//! the migration of the new mode fails because the table already exists.
//!
//! # Locale
//!
//! See [`JsonFormsBuilderConfig`].
#![warn(missing_docs)]

mod config;
pub mod forms;
mod http;
mod input;

use laravel::config::{Config, Env};
use laravel::http::middleware::LimitBody;
use larustkit::plugins::{PermissionDef, Plugin, PluginContext, PluginManifest};
use larustkit::security::{Permission, require_permission};

pub use crate::config::JsonFormsBuilderConfig;

#[cfg(not(feature = "tenancy"))]
laravel::db::migrations!(fn migrations = "database/migrations/global");
#[cfg(feature = "tenancy")]
laravel::db::migrations!(fn migrations = "database/migrations/tenancy");

/// Plugin id.
pub const ID: &str = "jsonforms-builder";

/// List the forms and open one.
pub const VIEW: Permission = Permission::new("jsonforms-builder.view");

/// Create, edit and delete forms. Does not imply [`VIEW`].
pub const MANAGE: Permission = Permission::new("jsonforms-builder.manage");

/// Inertia page of the list.
pub const INDEX_PAGE: &str = "jsonforms-builder::Forms/Index";

/// Inertia page of the builder, for a new form and for an existing one.
pub const EDIT_PAGE: &str = "jsonforms-builder::Forms/Edit";

/// Inertia page of a rendered form.
pub const SHOW_PAGE: &str = "jsonforms-builder::Forms/Show";

#[cfg(not(feature = "tenancy"))]
const CAPABILITIES: &[&str] = &["larustkit.inertia"];
#[cfg(feature = "tenancy")]
const CAPABILITIES: &[&str] = &["larustkit.inertia", larustkit::plugins::TENANCY_CAPABILITY];

/// The plugin manifest.
pub const MANIFEST: PluginManifest =
    PluginManifest::new(ID, "JSON Forms builder", env!("CARGO_PKG_VERSION"))
        .larustkit("0.1")
        .permissions(&[
            PermissionDef::new(VIEW.name(), "List and open forms"),
            PermissionDef::new(MANAGE.name(), "Create, edit and delete forms"),
        ])
        .capabilities(CAPABILITIES);

/// A definition may take 1 MiB, about twice that once escaped in the JSON body: past the
/// framework's default limit, the user would get a 413 instead of a field error.
const BODY_LIMIT: LimitBody = LimitBody::megabytes(4);

/// The plugin, to give to `LarustkitServiceProvider::builder().plugin(..)`.
#[derive(Clone, Copy, Debug, Default)]
pub struct JsonFormsBuilder;

impl Plugin for JsonFormsBuilder {
    fn manifest(&self) -> &PluginManifest {
        &MANIFEST
    }

    fn config(&self, config: &mut Config, env: &Env) {
        config.set(JsonFormsBuilderConfig::from_env(env));
    }

    fn register(&self, plugin: &mut PluginContext<'_>) {
        plugin.migrations(migrations());
        plugin.web_routes(|route| {
            route
                .get("/forms", http::index)
                .middleware(require_permission(VIEW));
            route
                .get("/forms/create", http::create)
                .middleware(require_permission(MANAGE));
            route
                .post("/forms", http::store)
                .middleware(require_permission(MANAGE))
                .middleware(BODY_LIMIT);
            route
                .get("/forms/{form}", http::show)
                .middleware(require_permission(VIEW));
            route
                .get("/forms/{form}/edit", http::edit)
                .middleware(require_permission(MANAGE));
            route
                .put("/forms/{form}", http::update)
                .middleware(require_permission(MANAGE))
                .middleware(BODY_LIMIT);
            route
                .delete("/forms/{form}", http::destroy)
                .middleware(require_permission(MANAGE));
        });
    }
}
