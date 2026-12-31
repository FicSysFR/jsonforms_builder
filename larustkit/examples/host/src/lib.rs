//! Minimal Laravel Rust application using the JSON Forms builder plugin in the global scope.
//! `JSONFORMS_UI` (`react` or `vue`) selects the front-end build when the application starts.

pub mod demo;
mod ui;

use laravel::Application;
use laravel::foundation::ApplicationBuilder;
use laravel::inertia;
use larustkit::plugins::StaticActivation;
use larustkit::{GlobalScope, LarustkitServiceProvider};
use larustkit_jsonforms_builder::JsonFormsBuilder;

/// List of the forms, a page of the plugin.
pub const FORMS: &str = "/plugins/jsonforms-builder/forms";

/// The application, shared by the binary and the tests.
pub fn configure() -> ApplicationBuilder {
    let larustkit = LarustkitServiceProvider::builder()
        .global_scope(GlobalScope::new(demo::DemoIdentity))
        .permission_source(demo::DemoPermissions)
        .activation(StaticActivation::all())
        .plugin(JsonFormsBuilder)
        .build();

    Application::configure()
        .with_config(|config, env| {
            config.set(env.get::<ui::Ui>("JSONFORMS_UI").unwrap_or_default());
        })
        .with_providers(|providers| {
            providers.add(larustkit);
        })
        .with_middleware(|middleware, _| {
            middleware.web(|web| {
                web.append(inertia::middleware(ui::HandleInertiaRequests));
            });
        })
        .with_routing(|routing, _| {
            routing.web(|route| {
                route.redirect("/", FORMS);
                route.post("/demo/{role}", demo::switch_role);
            });
        })
}
