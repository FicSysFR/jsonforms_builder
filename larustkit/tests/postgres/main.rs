//! The plugin in a minimal host, on PostgreSQL. The same suite runs in both modes; `global` and
//! `tenancy` hold what is specific to one.
//!
//! `source <(scripts/dev-postgres.sh)` gives the variables. Without them the tests are skipped,
//! or fail with `LARUSTKIT_REQUIRE_PG=1`.

mod access;
mod crud;
#[cfg(not(feature = "tenancy"))]
mod global;
mod host;
#[cfg(feature = "tenancy")]
mod tenancy;
mod validation;
