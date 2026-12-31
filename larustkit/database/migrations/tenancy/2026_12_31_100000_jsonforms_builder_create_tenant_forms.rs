use laravel::db::Transaction;

/// Forms of each organization (`tenancy` feature), under Larustkit's Row Level Security.
pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    // `json`, not `jsonb`, which would reorder the keys: their order is the order of the fields.
    tx.query(
        "CREATE TABLE public.jsonforms_builder_forms (\
             id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(), \
             organization_id uuid NOT NULL, \
             name text NOT NULL, \
             description text, \
             definition json NOT NULL, \
             version bigint NOT NULL DEFAULT 1, \
             updated_at timestamptz NOT NULL DEFAULT pg_catalog.now())",
    )
    .statement()
    .await?;
    tx.query(
        "CREATE INDEX jsonforms_builder_forms_organization_index \
         ON public.jsonforms_builder_forms (organization_id, name)",
    )
    .statement()
    .await?;
    larustkit::rls::migrations::protect_tenant_table(
        tx,
        "public.jsonforms_builder_forms",
        "organization_id",
    )
    .await
}
