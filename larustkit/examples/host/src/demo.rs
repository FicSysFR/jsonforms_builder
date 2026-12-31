//! Demonstration identity, without password: honoured only when `APP_ENV` is `local` or
//! `testing`. A real application gives Larustkit its own users and permissions.

use laravel::config::app::Environment;
use laravel::http::{Redirect, Request};
use laravel::prelude::{Params, Session};
use larustkit::security::PermissionSource;
use larustkit::tenancy::resolver::IdentityExtractor;
use larustkit::{BoxFuture, Scope};
use larustkit_jsonforms_builder::{MANAGE, VIEW};

use crate::FORMS;

/// Holds `view` and `manage`. Default role when `APP_ENV` is `local`.
pub const EDITOR: &str = "editor";
/// Holds `view`.
pub const READER: &str = "reader";
/// Session key of the current role.
pub const SESSION_ROLE: &str = "demo_role";

fn is_enabled() -> bool {
    matches!(
        laravel::config().app.env,
        Environment::Local | Environment::Testing
    )
}

fn current_role(request: &Request) -> Option<String> {
    if !is_enabled() {
        return None;
    }
    let chosen = request
        .session()
        .ok()
        .and_then(|session| session.get::<String>(SESSION_ROLE));
    chosen.or_else(|| {
        laravel::config()
            .app
            .env
            .is_local()
            .then(|| EDITOR.to_owned())
    })
}

pub(crate) struct DemoIdentity;

impl IdentityExtractor for DemoIdentity {
    fn user_id<'a>(
        &'a self,
        request: &'a Request,
    ) -> BoxFuture<'a, laravel::Result<Option<String>>> {
        let role = current_role(request);
        Box::pin(async move { Ok(role) })
    }
}

pub(crate) struct DemoPermissions;

impl PermissionSource for DemoPermissions {
    fn permissions<'a>(
        &'a self,
        user_id: &'a str,
        _scope: &'a Scope,
    ) -> BoxFuture<'a, laravel::Result<Vec<String>>> {
        let granted = match user_id {
            _ if !is_enabled() => vec![],
            EDITOR => vec![VIEW.name().to_owned(), MANAGE.name().to_owned()],
            READER => vec![VIEW.name().to_owned()],
            _ => vec![],
        };
        Box::pin(async move { Ok(granted) })
    }
}

/// `POST /demo/{role}`: acts as `role` from now on.
pub(crate) async fn switch_role(
    Params(role): Params<String>,
    session: Session,
) -> laravel::Result<Redirect> {
    if !is_enabled() || ![EDITOR, READER].contains(&role.as_str()) {
        return Err(laravel::abort(404));
    }
    session.put(SESSION_ROLE, role);
    Ok(Redirect::to(FORMS))
}
