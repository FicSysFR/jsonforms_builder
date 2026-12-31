//! The stored forms, for the application's own code: load a definition to render it or to check
//! submitted data.
//!
//! Call these functions inside a scope where the plugin is active: a request behind the scope
//! middleware, [`larustkit::scope::global`], or `larustkit::tenant::run` with the `tenancy`
//! feature. They do not check permissions.

use laravel::db;
use laravel::str::Uuid;
use laravel::time::Timestamp;
use larustkit::Scope;
use serde::Serialize;

use crate::ID;
use crate::input::FormInput;

/// A form without its definition.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, db::FromRow)]
pub struct FormSummary {
    /// Identifier.
    pub id: Uuid,
    /// Name.
    pub name: String,
    /// Description.
    pub description: Option<String>,
    /// Last change.
    pub updated_at: Timestamp,
}

/// A form and its definition.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, db::FromRow)]
pub struct Form {
    /// Identifier.
    pub id: Uuid,
    /// Name.
    pub name: String,
    /// Description.
    pub description: Option<String>,
    /// `{"schema": …, "uischema": …}` as JSON text, exactly as it was saved: the order of the
    /// keys is the order of the fields.
    pub definition: String,
    /// Incremented by each update.
    pub version: i64,
    /// Last change.
    pub updated_at: Timestamp,
}

/// Result of an update.
pub(crate) enum Update {
    Saved,
    /// The form changed since the given version.
    Conflict,
    Missing,
}

/// Every form of the current scope, by name.
///
/// # Errors
///
/// 404 where the plugin is not active, an error outside any scope or in a scope of the other
/// mode, the database's error.
pub async fn all() -> laravel::Result<Vec<FormSummary>> {
    ensure_scope().await?;
    db::query!(
        "SELECT id, name, description, updated_at FROM public.jsonforms_builder_forms \
         ORDER BY name, id"
    )
    .select_as()
    .await
}

/// The form `id` of the current scope, `None` when it has none.
///
/// # Errors
///
/// Same as [`all`].
pub async fn find(id: Uuid) -> laravel::Result<Option<Form>> {
    ensure_scope().await?;
    db::query!(
        "SELECT id, name, description, definition::pg_catalog.text AS definition, version, \
         updated_at FROM public.jsonforms_builder_forms WHERE id = {id}"
    )
    .select_one_as()
    .await
}

pub(crate) async fn create(form: &FormInput) -> laravel::Result<Uuid> {
    let scope = ensure_scope().await?;
    let FormInput {
        name,
        description,
        definition,
    } = form;
    #[cfg(not(feature = "tenancy"))]
    let query = {
        let _ = scope;
        db::query!(
            "INSERT INTO public.jsonforms_builder_forms (name, description, definition) \
             VALUES ({name}, {description}, {definition}::pg_catalog.text::pg_catalog.json) \
             RETURNING id"
        )
    };
    #[cfg(feature = "tenancy")]
    let organization = scope
        .organization()
        .and_then(|organization| organization.as_uuid());
    #[cfg(feature = "tenancy")]
    let query = db::query!(
        "INSERT INTO public.jsonforms_builder_forms (organization_id, name, description, definition) \
         VALUES ({organization}, {name}, {description}, \
         {definition}::pg_catalog.text::pg_catalog.json) RETURNING id"
    );
    query
        .scalar::<Uuid>()
        .await?
        .ok_or_else(|| laravel::Error::msg("the created form has no id"))
}

pub(crate) async fn update(id: Uuid, version: i64, form: &FormInput) -> laravel::Result<Update> {
    ensure_scope().await?;
    let FormInput {
        name,
        description,
        definition,
    } = form;
    let updated = db::query!(
        "UPDATE public.jsonforms_builder_forms SET name = {name}, description = {description}, \
         definition = {definition}::pg_catalog.text::pg_catalog.json, version = version + 1, \
         updated_at = pg_catalog.now() WHERE id = {id} AND version = {version}"
    )
    .update()
    .await?;
    if updated > 0 {
        return Ok(Update::Saved);
    }
    Ok(if exists(id).await? {
        Update::Conflict
    } else {
        Update::Missing
    })
}

/// Whether there was a form to delete.
pub(crate) async fn delete(id: Uuid) -> laravel::Result<bool> {
    ensure_scope().await?;
    let deleted = db::query!("DELETE FROM public.jsonforms_builder_forms WHERE id = {id}")
        .delete()
        .await?;
    Ok(deleted > 0)
}

async fn exists(id: Uuid) -> laravel::Result<bool> {
    let count = db::query!("SELECT count(*) FROM public.jsonforms_builder_forms WHERE id = {id}")
        .scalar::<i64>()
        .await?;
    Ok(count.is_some_and(|count| count > 0))
}

/// The current scope, where the plugin must be active and which must match the compiled mode.
pub(crate) async fn ensure_scope() -> laravel::Result<Scope> {
    larustkit::plugins::ensure_active(ID).await?;
    let scope = larustkit::scope::require()?.scope;
    if fits_mode(scope) {
        return Ok(scope);
    }
    Err(laravel::Error::msg(if cfg!(feature = "tenancy") {
        "jsonforms-builder has its `tenancy` feature on: it only works in an organization"
    } else {
        "jsonforms-builder needs its `tenancy` feature to work in an organization"
    }))
}

/// Without `tenancy`, nothing in the table separates the organizations.
const fn fits_mode(scope: Scope) -> bool {
    scope.organization().is_some() == cfg!(feature = "tenancy")
}

#[cfg(test)]
mod tests {
    use larustkit::OrganizationId;

    use super::*;

    #[test]
    fn only_the_scope_of_the_compiled_mode_is_accepted() {
        let organization = Scope::Organization(OrganizationId::new(Uuid::from_u128(1)));
        assert_eq!(fits_mode(organization), cfg!(feature = "tenancy"));
        assert_eq!(fits_mode(Scope::Global), !cfg!(feature = "tenancy"));
    }
}
