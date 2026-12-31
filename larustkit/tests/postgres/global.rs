//! Default mode: an application without organizations.

use laravel::str::Uuid;
use larustkit::scope;
use larustkit_jsonforms_builder::forms;

use crate::host::{AUTHOR, DEFINITION, FORMS, Host, client};

/// Larustkit's `postgres` feature, enabled by this crate, asks nothing of the host: no RLS
/// function, table or policy exists, and forms still work.
#[tokio::test(flavor = "multi_thread")]
async fn a_global_host_needs_no_larustkit_migration() -> laravel::Result<()> {
    let Some(host) = Host::start().await else {
        return Ok(());
    };
    let functions = "SELECT count(*) FROM pg_catalog.pg_proc WHERE proname LIKE 'larustkit%'";
    let policies = "SELECT count(*) FROM pg_catalog.pg_policies";
    let tables = "SELECT count(*) FROM pg_catalog.pg_class WHERE relkind = 'r' \
                  AND relname LIKE 'larustkit%'";
    for sql in [functions, policies, tables] {
        assert_eq!(host.count(sql).await?, 0, "{sql}");
    }

    let app = host.app();
    let author = client(&app, AUTHOR);
    let form = author.create("Fiche", DEFINITION).await;
    author.page(&form).await;
    author
        .visit("DELETE", &form, None)
        .await
        .assert_redirect_to(FORMS);
    Ok(())
}

/// A host with a single database role, where Larustkit's runtime role does not exist.
#[tokio::test(flavor = "multi_thread")]
async fn a_host_without_a_runtime_role_migrates_and_works() -> laravel::Result<()> {
    let Some(host) = Host::start().await else {
        return Ok(());
    };
    let envs = [("LARUSTKIT_APP_ROLE", "jsonforms_absent_role")];
    host.migrate(&envs).await;
    let granted = "SELECT count(*) FROM information_schema.role_table_grants \
                   WHERE table_name = 'jsonforms_builder_forms' AND grantee <> current_user";
    assert_eq!(host.count(granted).await?, 0);

    let app = host.app_as_owner(&envs);
    let author = client(&app, AUTHOR);
    let form = author.create("Fiche", DEFINITION).await;
    author.page(&form).await;
    Ok(())
}

#[tokio::test(flavor = "multi_thread")]
async fn the_application_loads_a_definition_in_the_global_scope() -> laravel::Result<()> {
    let Some(host) = Host::start().await else {
        return Ok(());
    };
    let app = host.app();
    let path = client(&app, AUTHOR).create("Fiche", DEFINITION).await;
    app.scope(async || {
        scope::global(None, async {
            let all = forms::all().await?;
            assert_eq!(all.len(), 1);
            assert!(path.ends_with(&all[0].id.to_string()));
            let form = forms::find(all[0].id).await?.expect("the created form");
            assert_eq!(form.definition, DEFINITION);
            assert_eq!(forms::find(Uuid::from_u128(1)).await?, None);
            Ok(())
        })
        .await?
    })
    .await
}
