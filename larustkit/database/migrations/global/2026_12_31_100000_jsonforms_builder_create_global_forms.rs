use laravel::db::Transaction;

/// Forms of the whole application (default mode, without organizations).
pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    // `json`, not `jsonb`, which would reorder the keys: their order is the order of the fields.
    tx.query(
        "CREATE TABLE public.jsonforms_builder_forms (\
             id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(), \
             name text NOT NULL, \
             description text, \
             definition json NOT NULL, \
             version bigint NOT NULL DEFAULT 1, \
             updated_at timestamptz NOT NULL DEFAULT pg_catalog.now())",
    )
    .statement()
    .await?;

    // Without organizations, the application may well run as the owner of the table: Larustkit's
    // runtime role is then absent and there is nothing to grant.
    let role = larustkit::rls::migrations::app_role().await;
    let exists = tx
        .query("SELECT count(*) FROM pg_catalog.pg_roles WHERE rolname = $1")
        .bind(role.clone())
        .scalar::<i64>()
        .await?;
    if exists == Some(1) {
        larustkit::rls::migrations::grant_dml(tx, "public.jsonforms_builder_forms", &role).await?;
    }
    Ok(())
}
