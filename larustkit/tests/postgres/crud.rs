//! Forms from their creation to their deletion.

use larustkit_jsonforms_builder::{EDIT_PAGE, INDEX_PAGE};
use serde_json::{Value, json};

use crate::host::{AUTHOR, DEFINITION, FORMS, Host, client};

fn keys(value: &Value) -> Vec<&str> {
    let mut keys: Vec<_> = value
        .as_object()
        .expect("an object")
        .keys()
        .map(String::as_str)
        .collect();
    keys.sort_unstable();
    keys
}

#[tokio::test(flavor = "multi_thread")]
async fn a_form_is_created_edited_and_deleted() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app_with(&[("APP_LOCALE", "fr-CA")]);
    let author = client(&app, AUTHOR);

    let page = author.page(&format!("{FORMS}/create")).await;
    assert_eq!(page["component"], EDIT_PAGE);
    assert_eq!(page["props"]["form"], Value::Null);
    assert_eq!(page["props"]["can"], json!({ "manage": true }));
    assert_eq!(page["props"]["locale"], "fr-CA");

    let form = author.create("  Fiche  ", DEFINITION).await;
    let page = author.page(&format!("{form}/edit")).await;
    assert_eq!(page["component"], EDIT_PAGE);
    let created = &page["props"]["form"];
    assert_eq!(
        keys(created),
        [
            "definition",
            "description",
            "id",
            "name",
            "updated_at",
            "version"
        ]
    );
    assert_eq!(created["name"], "Fiche");
    assert_eq!(created["description"], Value::Null);
    assert_eq!(created["definition"], DEFINITION);
    assert_eq!(created["version"], 1);

    let body = json!({
        "name": "Fiche client",
        "description": "Coordonnées",
        "definition": DEFINITION,
        "version": 1,
    });
    let response = author.visit("PUT", &form, Some(&body)).await;
    response.assert_status(303);
    response.assert_redirect_to(format!("{form}/edit"));
    let page = author.page(&form).await;
    let updated = &page["props"]["form"];
    assert_eq!(updated["name"], "Fiche client");
    assert_eq!(updated["description"], "Coordonnées");
    assert_eq!(updated["version"], 2);
    let times = [created, updated].map(|form| {
        let time = form["updated_at"].as_str().expect("a time").to_owned();
        assert!(time.contains('T') && time.ends_with('Z'), "{time}");
        time
    });
    assert!(times[0] < times[1], "{times:?}");

    let response = author.visit("DELETE", &form, None).await;
    response.assert_status(303);
    response.assert_redirect_to(FORMS);
    let page = author.page(FORMS).await;
    assert_eq!(page["props"]["forms"], json!([]));
}

#[tokio::test(flavor = "multi_thread")]
async fn the_list_is_sorted_and_carries_no_definition() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app();
    let author = client(&app, AUTHOR);
    let mut same_name = vec![
        author.create("b", DEFINITION).await,
        author.create("b", DEFINITION).await,
    ];
    same_name.sort_unstable();
    let first = author.create("a", DEFINITION).await;

    let page = author.page(FORMS).await;
    assert_eq!(page["component"], INDEX_PAGE);
    let forms = page["props"]["forms"].as_array().expect("a list");
    let paths: Vec<_> = forms
        .iter()
        .map(|form| format!("{FORMS}/{}", form["id"].as_str().expect("an id")))
        .collect();
    assert_eq!(paths, [vec![first], same_name].concat());
    assert_eq!(keys(&forms[0]), ["description", "id", "name", "updated_at"]);
}

#[tokio::test(flavor = "multi_thread")]
async fn an_unknown_or_malformed_id_answers_404() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app();
    let author = client(&app, AUTHOR);
    let body = json!({ "name": "Fiche", "definition": DEFINITION, "version": 1 });
    for id in ["0190b0a5-0000-7000-8000-000000000000", "not-a-uuid"] {
        let form = format!("{FORMS}/{id}");
        for (method, path) in [
            ("GET", form.clone()),
            ("GET", format!("{form}/edit")),
            ("PUT", form.clone()),
            ("DELETE", form.clone()),
        ] {
            let body = (method == "PUT").then_some(&body);
            let response = author.visit(method, &path, body).await;
            assert_eq!(response.status().as_u16(), 404, "{method} {path}");
        }
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn a_stale_version_never_overwrites_a_newer_form() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app();
    let author = client(&app, AUTHOR);
    let form = author.create("Fiche", DEFINITION).await;
    let body = |name: &str| json!({ "name": name, "definition": DEFINITION, "version": 1 });

    author
        .visit("PUT", &form, Some(&body("First")))
        .await
        .assert_status(303);
    let response = author.visit("PUT", &form, Some(&body("Second"))).await;
    response.assert_redirect_back_with_errors(&["version"]);
    response.assert_invalid_messages(&[("version", "changed since you opened it")]);

    let page = author.page(&form).await;
    assert_eq!(page["props"]["form"]["name"], "First");
    assert_eq!(page["props"]["form"]["version"], 2);
}

/// The version is checked by the write itself: a check made before it would let several through.
#[tokio::test(flavor = "multi_thread")]
async fn only_one_of_simultaneous_updates_is_saved() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app();
    let author = client(&app, AUTHOR);
    let form = author.create("Fiche", DEFINITION).await;
    for version in 1..=15 {
        let bodies = ["a", "b", "c"]
            .map(|name| json!({ "name": name, "definition": DEFINITION, "version": version }));
        let [a, b, c] = &bodies;
        let responses = tokio::join!(
            author.visit("PUT", &form, Some(a)),
            author.visit("PUT", &form, Some(b)),
            author.visit("PUT", &form, Some(c)),
        );
        let (saved, refused): (Vec<_>, Vec<_>) =
            <[_; 3]>::from(responses).into_iter().partition(|response| {
                response
                    .header("location")
                    .is_some_and(|location| location.ends_with("/edit"))
            });
        assert_eq!(saved.len(), 1, "version {version}");
        for response in refused {
            response.assert_redirect_back_with_errors(&["version"]);
        }
        let page = author.page(&form).await;
        assert_eq!(page["props"]["form"]["version"], version + 1);
    }
}

/// What `jsonb`, or a trip through a parsed value, would alter.
#[tokio::test(flavor = "multi_thread")]
async fn a_definition_comes_back_byte_for_byte() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app();
    let author = client(&app, AUTHOR);
    let exact = r#"{"uischema": {"type":"Group","label":"", "elements":[ ]},
  "schema":{"type":"object","properties":{"zulu":{"title":"  spaces  ","default":""},"alpha":{"minimum":1.0,"maximum":12345678901234567890123,"multipleOf":1e-7},"été":{"const":"\u00e9 é 🦀 \/"},"nul":{"const":"\u0000"}},"dup":1,"dup":2}}"#;
    let form = author.create("Fiche", exact).await;
    for path in [form.clone(), format!("{form}/edit")] {
        let page = author.page(&path).await;
        assert_eq!(page["props"]["form"]["definition"], exact);
    }

    let changed = exact.replace("zulu", "yankee");
    let body = json!({ "name": "Fiche", "definition": changed, "version": 1 });
    author
        .visit("PUT", &form, Some(&body))
        .await
        .assert_status(303);
    let page = author.page(&form).await;
    assert_eq!(page["props"]["form"]["definition"], changed);
}
