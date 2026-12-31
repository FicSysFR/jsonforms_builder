//! The manifest and its validation by Larustkit's builder. No database.

use larustkit::LarustkitServiceProvider;
#[cfg(feature = "tenancy")]
use larustkit::plugins::ManifestError;
use larustkit::plugins::Plugin;
use larustkit_jsonforms_builder::{ID, JsonFormsBuilder, MANAGE, MANIFEST, VIEW};

#[test]
fn the_plugin_declares_its_two_permissions() {
    assert_eq!(JsonFormsBuilder.manifest().id, ID);
    let names: Vec<_> = MANIFEST.permissions.iter().map(|it| it.name).collect();
    assert_eq!(
        names,
        ["jsonforms-builder.view", "jsonforms-builder.manage"]
    );
    assert_eq!([VIEW.name(), MANAGE.name()], [names[0], names[1]]);
}

#[cfg(not(feature = "tenancy"))]
#[test]
fn a_host_without_organizations_accepts_the_plugin() {
    let provider = LarustkitServiceProvider::builder()
        .plugin(JsonFormsBuilder)
        .try_build()
        .expect("a valid plugin");
    assert!(
        provider
            .registry()
            .is_ok_and(|registry| registry.contains(ID))
    );
    assert!(provider.catalog().contains(VIEW.name()));
    assert!(provider.catalog().contains(MANAGE.name()));
}

#[cfg(feature = "tenancy")]
#[test]
fn a_host_without_organizations_refuses_the_plugin() {
    let error = LarustkitServiceProvider::builder()
        .plugin(JsonFormsBuilder)
        .try_build()
        .expect_err("no tenant middleware");
    assert!(
        matches!(&error, ManifestError::MissingCapability { capability, .. }
            if capability == "larustkit.tenancy"),
        "{error:?}"
    );
}
