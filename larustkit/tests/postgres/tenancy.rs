//! `tenancy` mode: forms isolated by organization.

use laravel::str::Uuid;
use larustkit::tenancy::membership::{Membership, MembershipSource};
use larustkit::{BoxFuture, OrganizationId, scope, tenant};
use larustkit_jsonforms_builder::forms;
use serde_json::json;

use crate::host::{AUTHOR, Client, DEFINITION, FORMS, Host, client};

pub const A: OrganizationId =
    OrganizationId::new(Uuid::from_u128(0x5a1e_0f3c_7d42_4b8e_9c61_2f0d_8e7a_b101));
const B: OrganizationId =
    OrganizationId::new(Uuid::from_u128(0xc27b_94d6_18f5_4e03_a5d9_6b3c_0e91_f202));

/// Every user belongs to both organizations, and to no other.
pub struct EveryoneInAAndB;

impl MembershipSource for EveryoneInAAndB {
    fn membership<'a>(
        &'a self,
        user_id: &'a str,
        organization: OrganizationId,
    ) -> BoxFuture<'a, laravel::Result<Option<Membership>>> {
        Box::pin(async move {
            Ok([A, B].contains(&organization).then(|| Membership {
                organization_id: organization,
                user_id: user_id.to_owned(),
                role: "member".to_owned(),
            }))
        })
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn a_form_of_another_organization_does_not_exist() {
    let Some(host) = Host::start().await else {
        return;
    };
    let app = host.app();
    let in_a = client(&app, AUTHOR);
    let organization = B.to_string();
    let in_b = Client {
        organization: &organization,
        ..in_a
    };
    let form = in_b.create("Of B", DEFINITION).await;
    let before = in_b.page(&form).await["props"]["form"].clone();

    let page = in_a.page(FORMS).await;
    assert_eq!(page["props"]["forms"], json!([]));
    let body = json!({ "name": "Taken", "definition": DEFINITION, "version": 1 });
    for (method, path) in [
        ("GET", form.clone()),
        ("GET", format!("{form}/edit")),
        ("PUT", form.clone()),
        ("DELETE", form.clone()),
    ] {
        let body = (method == "PUT").then_some(&body);
        let response = in_a.visit(method, &path, body).await;
        assert_eq!(response.status().as_u16(), 404, "{method} {path}");
    }
    assert_eq!(in_b.page(&form).await["props"]["form"], before);
}

#[tokio::test(flavor = "multi_thread")]
async fn the_table_is_protected_by_row_level_security() -> laravel::Result<()> {
    let Some(host) = Host::start().await else {
        return Ok(());
    };
    let protected = "SELECT count(*) FROM pg_catalog.pg_class \
                     WHERE oid = 'public.jsonforms_builder_forms'::regclass \
                     AND relrowsecurity AND relforcerowsecurity";
    assert_eq!(host.count(protected).await?, 1);
    Ok(())
}

#[tokio::test(flavor = "multi_thread")]
async fn the_application_loads_the_definitions_of_one_organization() -> laravel::Result<()> {
    let Some(host) = Host::start().await else {
        return Ok(());
    };
    let app = host.app();
    client(&app, AUTHOR).create("Of A", DEFINITION).await;
    app.scope(async || {
        let id = tenant::run(A, async {
            let id = forms::all().await?[0].id;
            let form = forms::find(id).await?.expect("the created form");
            assert_eq!(form.definition, DEFINITION);
            Ok::<_, laravel::Error>(id)
        })
        .await?;
        tenant::run(B, async {
            assert_eq!(forms::all().await?, []);
            assert_eq!(forms::find(id).await?, None);
            Ok::<_, laravel::Error>(())
        })
        .await?;
        let global = scope::global(None, forms::all()).await?;
        assert!(global.is_err(), "the global scope is no organization");
        Ok(())
    })
    .await
}
