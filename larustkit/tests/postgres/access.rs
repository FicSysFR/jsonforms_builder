//! Activation and permissions of every route.

use laravel::str::Uuid;
use larustkit_jsonforms_builder::{INDEX_PAGE, SHOW_PAGE, forms};
use serde_json::json;

use crate::host::{AUTHOR, DEFINITION, FORMS, Host, MANAGER, NOBODY, VIEWER, client, guest};

const VIEW_ROUTES: [(&str, &str); 2] = [("GET", ""), ("GET", "/{form}")];
const MANAGE_ROUTES: [(&str, &str); 5] = [
    ("GET", "/create"),
    ("POST", ""),
    ("GET", "/{form}/edit"),
    ("PUT", "/{form}"),
    ("DELETE", "/{form}"),
];

#[tokio::test(flavor = "multi_thread")]
async fn each_route_requires_its_own_permission() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app();
    let form = client(&app, AUTHOR).create("Fiche", DEFINITION).await;
    let body = json!({ "name": "Changed", "definition": DEFINITION, "version": 1 });
    // Without organizations a guest holds nothing; the tenant middleware wants a user first.
    let guest_status = if cfg!(feature = "tenancy") { 401 } else { 403 };

    let routes = |routes: &[(&'static str, &str)]| -> Vec<(&'static str, String)> {
        routes
            .iter()
            .map(|(method, path)| {
                let path = format!("{FORMS}{path}").replace(&format!("{FORMS}/{{form}}"), &form);
                (*method, path)
            })
            .collect()
    };
    let refused = [
        (guest(&app), routes(&VIEW_ROUTES), guest_status),
        (guest(&app), routes(&MANAGE_ROUTES), guest_status),
        (client(&app, NOBODY), routes(&VIEW_ROUTES), 403),
        (client(&app, NOBODY), routes(&MANAGE_ROUTES), 403),
        (client(&app, VIEWER), routes(&MANAGE_ROUTES), 403),
        // `manage` does not imply `view`.
        (client(&app, MANAGER), routes(&VIEW_ROUTES), 403),
    ];
    for (client, routes, status) in refused {
        for (method, path) in routes {
            let body = matches!(method, "POST" | "PUT").then_some(&body);
            let response = client.visit(method, &path, body).await;
            assert_eq!(
                response.status().as_u16(),
                status,
                "{:?} {method} {path}",
                client.user
            );
        }
    }

    let page = client(&app, VIEWER).page(FORMS).await;
    assert_eq!(page["component"], INDEX_PAGE);
    assert_eq!(page["props"]["can"], json!({ "manage": false }));
    assert_eq!(page["props"]["forms"][0]["name"], "Fiche");
    let page = client(&app, VIEWER).page(&form).await;
    assert_eq!(page["component"], SHOW_PAGE);
    assert_eq!(page["props"]["form"]["version"], 1);
    client(&app, MANAGER).page(&format!("{form}/edit")).await;
}

#[tokio::test(flavor = "multi_thread")]
async fn an_inactive_plugin_answers_404() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app_without_activation();
    let body = json!({ "name": "Fiche", "definition": DEFINITION });
    for (method, path) in [("GET", ""), ("GET", "/create"), ("POST", "")] {
        client(&app, AUTHOR)
            .visit(method, &format!("{FORMS}{path}"), Some(&body))
            .await
            .assert_not_found();
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn the_rust_api_answers_404_where_the_plugin_is_inactive() -> laravel::Result<()> {
    let Some(host) = Host::start().await else {
        return Ok(());
    };
    let calls = async {
        let all = forms::all().await.map(|_| ());
        let find = forms::find(Uuid::from_u128(1)).await.map(|_| ());
        Ok::<_, laravel::Error>([all, find])
    };
    let results = host
        .app_without_activation()
        .scope(async || {
            #[cfg(not(feature = "tenancy"))]
            return larustkit::scope::global(None, calls).await?;
            #[cfg(feature = "tenancy")]
            return larustkit::tenant::run(crate::tenancy::A, calls).await;
        })
        .await?;
    for result in results {
        let error = result.expect_err("an inactive plugin");
        assert_eq!(error.status().as_u16(), 404, "{error}");
    }
    Ok(())
}

#[tokio::test(flavor = "multi_thread")]
async fn the_rust_api_needs_a_scope() {
    let Some(host) = Host::start().await else {
        return;
    };
    let outside = host.app().scope(async || forms::all().await).await;
    assert!(outside.is_err());
}

#[tokio::test(flavor = "multi_thread")]
async fn the_larustkit_prop_is_shared_untouched() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app();
    let page = client(&app, AUTHOR).page(FORMS).await;
    let prop = &page["props"]["larustkit"];
    assert_eq!(prop["user"], json!({ "id": AUTHOR }));
    assert_eq!(prop["plugins"], json!(["jsonforms-builder"]));
    assert_eq!(
        prop["permissions"],
        json!(["jsonforms-builder.manage", "jsonforms-builder.view"])
    );
    assert_eq!(prop["extensions"], json!([]));
    assert_eq!(
        prop["organization"].is_null(),
        cfg!(not(feature = "tenancy"))
    );
}
