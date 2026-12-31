//! Handlers of the plugin's pages. Activation and permissions are checked by the routes.

use laravel::http::{IntoResponse, Redirect, Request, Response};
use laravel::inertia::{self, Page};
use laravel::prelude::Params;
use laravel::str::Uuid;
use laravel::validation::InvalidInput;
use serde::Serialize;

use crate::config::locale;
use crate::forms::{self, Form, FormSummary, Update};
use crate::input::{Payload, Problem};
use crate::{EDIT_PAGE, ID, INDEX_PAGE, MANAGE, SHOW_PAGE};

/// Props of every page, with the page's own ones.
#[derive(Serialize)]
struct PageProps<T: Serialize> {
    can: Abilities,
    locale: String,
    #[serde(flatten)]
    page: T,
}

#[derive(Serialize)]
struct Abilities {
    manage: bool,
}

#[derive(Serialize)]
struct FormsProp {
    forms: Vec<FormSummary>,
}

#[derive(Serialize)]
struct FormProp {
    form: Option<Form>,
}

async fn render<T: Serialize>(name: &str, page: T) -> laravel::Result<Page> {
    let props = PageProps {
        can: Abilities {
            manage: larustkit::security::can(MANAGE).await?,
        },
        locale: locale(),
        page,
    };
    Ok(inertia::render(name, props))
}

/// `GET /forms`.
pub(crate) async fn index() -> laravel::Result<Page> {
    let forms = forms::all().await?;
    render(INDEX_PAGE, FormsProp { forms }).await
}

/// `GET /forms/create`.
pub(crate) async fn create() -> laravel::Result<Page> {
    // Nothing is read here: without this check, the wrong mode would only show when saving.
    forms::ensure_scope().await?;
    render(EDIT_PAGE, FormProp { form: None }).await
}

/// `POST /forms`.
pub(crate) async fn store(request: Request) -> laravel::Result<Response> {
    let form = match request.parse::<Payload>()?.for_creation(&locale()) {
        Ok(form) => form,
        Err(errors) => return refuse(&request, errors),
    };
    let id = forms::create(&form).await?;
    Ok(to_edit_page(id))
}

/// `GET /forms/{form}`.
pub(crate) async fn show(Params(id): Params<Uuid>) -> laravel::Result<Page> {
    let form = Some(found(id).await?);
    render(SHOW_PAGE, FormProp { form }).await
}

/// `GET /forms/{form}/edit`.
pub(crate) async fn edit(Params(id): Params<Uuid>) -> laravel::Result<Page> {
    let form = Some(found(id).await?);
    render(EDIT_PAGE, FormProp { form }).await
}

/// `PUT /forms/{form}`.
pub(crate) async fn update(
    Params(id): Params<Uuid>,
    request: Request,
) -> laravel::Result<Response> {
    let locale = locale();
    let (version, form) = match request.parse::<Payload>()?.for_update(&locale) {
        Ok(input) => input,
        Err(errors) => return refuse(&request, errors),
    };
    match forms::update(id, version, &form).await? {
        Update::Saved => Ok(to_edit_page(id)),
        Update::Conflict => refuse(
            &request,
            InvalidInput::new().with("version", Problem::VersionConflict.message(&locale)),
        ),
        Update::Missing => Err(laravel::abort(404)),
    }
}

/// `DELETE /forms/{form}`.
pub(crate) async fn destroy(Params(id): Params<Uuid>) -> laravel::Result<Redirect> {
    if forms::delete(id).await? {
        Ok(Redirect::to(format!("/plugins/{ID}/forms")))
    } else {
        Err(laravel::abort(404))
    }
}

async fn found(id: Uuid) -> laravel::Result<Form> {
    forms::find(id).await?.ok_or_else(|| laravel::abort(404))
}

fn to_edit_page(id: Uuid) -> Response {
    Redirect::to(format!("/plugins/{ID}/forms/{id}/edit")).into_response()
}

/// Sends the errors back to the page. Returning them as an error would also flash the submitted
/// definition as old input, which overflows a cookie session; the page keeps its own state.
fn refuse(request: &Request, errors: InvalidInput) -> laravel::Result<Response> {
    if request.expects_json() {
        return Err(errors.into());
    }
    Ok(Redirect::back().with_errors(errors).into_response())
}
