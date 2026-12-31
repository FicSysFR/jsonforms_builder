//! The plugin built without `tenancy` refuses to work in an organization: its table would be
//! shared by all of them. Uses the tenant database of `scripts/dev-postgres.sh`.
#![cfg(test)]

use laravel::Application;
use laravel::http::Request;
use laravel::inertia;
use laravel::str::Uuid;
use laravel::testing::{MakesConsoleRequests, MakesHttpRequests};
use larustkit::plugins::StaticActivation;
use larustkit::security::PermissionSource;
use larustkit::tenancy::membership::{Membership, MembershipSource};
use larustkit::tenancy::resolver::IdentityExtractor;
use larustkit::{
    BoxFuture, LarustkitServiceProvider, OrganizationId, Scope, TenantMiddleware, tenant,
};
use larustkit_jsonforms_builder::{ID, JsonFormsBuilder, MANAGE, VIEW, forms};
use serde_json::json;

laravel::db::migrations!(fn host_migrations = "../postgres/migrations");

const FORMS: &str = "/plugins/jsonforms-builder/forms";
const ORGANIZATION: OrganizationId =
    OrganizationId::new(Uuid::from_u128(0x5a1e_0f3c_7d42_4b8e_9c61_2f0d_8e7a_b101));

/// One user, member of every organization and holding both permissions.
struct Author;

impl IdentityExtractor for Author {
    fn user_id<'a>(&'a self, _: &'a Request) -> BoxFuture<'a, laravel::Result<Option<String>>> {
        Box::pin(async { Ok(Some("author".to_owned())) })
    }
}

impl MembershipSource for Author {
    fn membership<'a>(
        &'a self,
        user_id: &'a str,
        organization_id: OrganizationId,
    ) -> BoxFuture<'a, laravel::Result<Option<Membership>>> {
        Box::pin(async move {
            Ok(Some(Membership {
                organization_id,
                user_id: user_id.to_owned(),
                role: "member".to_owned(),
            }))
        })
    }
}

impl PermissionSource for Author {
    fn permissions<'a>(
        &'a self,
        _: &'a str,
        _: &'a Scope,
    ) -> BoxFuture<'a, laravel::Result<Vec<String>>> {
        Box::pin(async { Ok([VIEW, MANAGE].map(|name| name.name().to_owned()).to_vec()) })
    }
}

struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {}

fn app(database_url: &str) -> Application {
    Application::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_providers(|providers| {
            providers.add(
                LarustkitServiceProvider::builder()
                    .tenant_middleware(TenantMiddleware::new(Author).membership(Author))
                    .plugin(JsonFormsBuilder)
                    .permission_source(Author)
                    .activation(StaticActivation::new([ID]))
                    .build(),
            );
        })
        .with_middleware(|middleware, _| {
            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests));
            });
        })
        .with_migrations(host_migrations())
        .with_envs([
            ("DB_CONNECTION", "postgres"),
            ("DATABASE_URL", database_url),
        ])
        .create()
}

#[tokio::test(flavor = "multi_thread")]
async fn nothing_works_in_an_organization_without_the_tenancy_feature() -> laravel::Result<()> {
    let [owner, runtime] = ["JSONFORMS_TENANT_OWNER_URL", "JSONFORMS_TENANT_APP_URL"]
        .map(|name| std::env::var(name).ok().filter(|url| !url.is_empty()));
    let (Some(owner), Some(runtime)) = (owner, runtime) else {
        assert!(
            std::env::var("LARUSTKIT_REQUIRE_PG").as_deref() != Ok("1"),
            "LARUSTKIT_REQUIRE_PG=1 without JSONFORMS_TENANT_*_URL: see scripts/dev-postgres.sh"
        );
        eprintln!("SKIPPED: JSONFORMS_TENANT_*_URL not set, see scripts/dev-postgres.sh");
        return Ok(());
    };
    app(&owner)
        .command("migrate:fresh")
        .await
        .assert_successful();
    let app = app(&runtime);

    app.scope(async || {
        tenant::run(ORGANIZATION, async {
            for error in [
                forms::all().await.map(|_| ()),
                forms::find(Uuid::from_u128(1)).await.map(|_| ()),
            ] {
                let error = error.expect_err("an organization scope");
                assert!(error.to_string().contains("`tenancy` feature"), "{error}");
            }
            Ok(())
        })
        .await
    })
    .await?;

    let form = format!("{FORMS}/{}", Uuid::from_u128(1));
    let body = json!({
        "name": "Fiche",
        "definition": r#"{"schema":{"type":"object"},"uischema":{"type":"VerticalLayout"}}"#,
        "version": 1,
    });
    for (method, request) in [
        ("GET index", app.get(FORMS)),
        ("GET create", app.get(format!("{FORMS}/create"))),
        ("POST", app.post(FORMS)),
        ("GET show", app.get(&form)),
        ("GET edit", app.get(format!("{form}/edit"))),
        ("PUT", app.put(&form)),
        ("DELETE", app.delete(&form)),
    ] {
        let response = request
            .header("x-inertia", "true")
            .header("x-organization", ORGANIZATION.to_string())
            .header("content-type", "application/json")
            .body(body.to_string())
            .await;
        assert_eq!(response.status().as_u16(), 500, "{method}");
    }
    Ok(())
}
