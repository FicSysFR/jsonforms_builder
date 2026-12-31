//! Errors sent back to the pages.

use laravel::testing::{MakesHttpRequests, TestResponse};
use serde_json::{Value, json};

use crate::host::{AUTHOR, DEFINITION, FORMS, Host, LOGIN, client};

/// A valid definition of exactly `bytes` bytes, whose text doubles in the JSON body.
fn definition_of(bytes: usize) -> String {
    let (start, end) = (
        r#"{"uischema":{"type":"VerticalLayout"},"schema":{"title":""#,
        r#""}}"#,
    );
    let room = bytes - start.len() - end.len();
    format!(
        "{start}{}{}{end}",
        r#"\""#.repeat(room / 2),
        " ".repeat(room % 2)
    )
}

fn assert_errors(response: &TestResponse, expected: &[(&str, &str)]) {
    let fields: Vec<_> = expected.iter().map(|(field, _)| *field).collect();
    response.assert_redirect_back_with_errors(&fields);
    response.assert_invalid_messages(expected);
}

#[tokio::test(flavor = "multi_thread")]
async fn each_field_gets_its_own_error() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app();
    let author = client(&app, AUTHOR);
    let cases: [(Value, &[(&str, &str)]); 6] = [
        (
            json!({}),
            &[
                ("name", "name is required"),
                ("definition", "definition is required"),
            ],
        ),
        (
            json!({ "name": "a\0b", "description": "c\0d", "definition": "{\0}" }),
            &[
                ("name", "forbidden character"),
                ("description", "forbidden character"),
                ("definition", "forbidden character"),
            ],
        ),
        (
            json!({ "name": "n".repeat(256), "description": "d".repeat(2001), "definition": "{" }),
            &[
                ("name", "255"),
                ("description", "2000"),
                ("definition", "not valid JSON"),
            ],
        ),
        (
            json!({ "name": 1, "description": [], "definition": { "schema": {} } }),
            &[
                ("name", "must be text"),
                ("description", "must be text"),
                ("definition", "must be text"),
            ],
        ),
        (
            json!({ "name": "Fiche", "definition": r#"{"uischema":{"type":"Group"}}"# }),
            &[("definition", "\"schema\"")],
        ),
        (
            json!({ "name": "Fiche", "definition": r#"{"schema":{},"uischema":{}}"# }),
            &[("definition", "\"uischema\"")],
        ),
    ];
    for (body, expected) in cases {
        let response = author.visit("POST", FORMS, Some(&body)).await;
        assert_errors(&response, expected);
    }
    let page = author.page(FORMS).await;
    assert_eq!(page["props"]["forms"], json!([]));
}

#[tokio::test(flavor = "multi_thread")]
async fn an_update_requires_the_version() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app();
    let author = client(&app, AUTHOR);
    let form = author.create("Fiche", DEFINITION).await;
    for version in [Value::Null, json!("x"), json!(1.5)] {
        let body = json!({ "name": "Changed", "definition": DEFINITION, "version": version });
        let response = author.visit("PUT", &form, Some(&body)).await;
        assert_errors(&response, &[("version", "version is required")]);
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn messages_follow_the_application_locale() {
    let Some(host) = Host::start().await else {
        return;
    };
    for (locale, message) in [
        ("fr", "Le nom est obligatoire."),
        ("fr_CA", "Le nom est obligatoire."),
        ("en-GB", "The name is required."),
        ("de", "The name is required."),
    ] {
        let app = host.app_with(&[("APP_LOCALE", locale)]);
        let body = json!({ "definition": DEFINITION });
        let response = client(&app, AUTHOR).visit("POST", FORMS, Some(&body)).await;
        assert_errors(&response, &[("name", message)]);
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn a_definition_takes_one_mebibyte_whatever_its_size_in_the_body() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app();
    let author = client(&app, AUTHOR);
    // Past the 2 MiB the framework reads by default.
    let body = |bytes: usize| {
        let body = json!({ "name": "n".repeat(200), "definition": definition_of(bytes) });
        assert!(body.to_string().len() > 2 * 1024 * 1024);
        body
    };
    let largest = body(1024 * 1024);
    author
        .visit("POST", FORMS, Some(&largest))
        .await
        .assert_found();
    let page = author.page(FORMS).await;
    let id = page["props"]["forms"][0]["id"].as_str().expect("a form");
    let form = format!("{FORMS}/{id}");
    let page = author.page(&form).await;
    assert!(page["props"]["form"]["definition"] == largest["definition"]);

    let mut update = largest;
    update["version"] = json!(1);
    author
        .visit("PUT", &form, Some(&update))
        .await
        .assert_redirect_to(format!("{form}/edit"));

    let too_large = body(1024 * 1024 + 1);
    let response = author.visit("POST", FORMS, Some(&too_large)).await;
    assert_errors(&response, &[("definition", "1 MiB")]);
}

/// The default session is a cookie of 4 KB: flashing the submitted definition would lose it.
#[tokio::test(flavor = "multi_thread")]
async fn errors_reach_the_page_with_a_cookie_session() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app_with(&[("SESSION_DRIVER", "cookie")]);
    let author = client(&app, AUTHOR);
    let body = json!({ "name": "", "definition": definition_of(50 * 1024) });
    let refused = author.visit("POST", FORMS, Some(&body)).await;
    refused.assert_found();

    let page: Value = app
        .get(format!("{FORMS}/create"))
        .header("x-inertia", "true")
        .header(LOGIN, AUTHOR)
        .header("x-organization", author.organization)
        .with_cookies_from(&refused)
        .await
        .json();
    assert_eq!(
        page["props"]["errors"],
        json!({ "name": "The name is required." })
    );
}

#[tokio::test(flavor = "multi_thread")]
async fn a_json_client_gets_a_422() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app();
    let author = client(&app, AUTHOR);
    let response = app
        .post(FORMS)
        .header(LOGIN, AUTHOR)
        .header("x-organization", author.organization)
        .json(json!({ "definition": DEFINITION }))
        .await;
    response.assert_unprocessable();
    response.assert_invalid(&["name"]);
}
