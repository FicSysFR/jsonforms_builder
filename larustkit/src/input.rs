//! Validation of a submitted form. The framework's own messages are in English only, type errors
//! included, so the body is read loosely and checked here.

use laravel::validation::InvalidInput;
use serde_json::Value;

const MAX_NAME_CHARS: usize = 255;
const MAX_DESCRIPTION_CHARS: usize = 2000;
const MAX_DEFINITION_BYTES: usize = 1024 * 1024;

/// The body as sent.
#[laravel::input]
pub(crate) struct Payload {
    name: Option<Value>,
    description: Option<Value>,
    definition: Option<Value>,
    version: Option<Value>,
}

/// A valid form.
#[derive(Debug)]
pub(crate) struct FormInput {
    pub(crate) name: String,
    pub(crate) description: Option<String>,
    pub(crate) definition: String,
}

/// What is wrong with a field.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Problem {
    NameRequired,
    NameTooLong,
    DescriptionTooLong,
    NotText,
    NulCharacter,
    DefinitionRequired,
    DefinitionTooLarge,
    DefinitionNotJson,
    DefinitionNotObject,
    SchemaInvalid,
    UischemaInvalid,
    VersionRequired,
    VersionConflict,
}

impl Problem {
    /// The message, in French for a French locale and in English otherwise.
    pub(crate) fn message(self, locale: &str) -> &'static str {
        let (french, english) = match self {
            Self::NameRequired => ("Le nom est obligatoire.", "The name is required."),
            Self::NameTooLong => (
                "Le nom ne doit pas dépasser 255 caractères.",
                "The name must not exceed 255 characters.",
            ),
            Self::DescriptionTooLong => (
                "La description ne doit pas dépasser 2000 caractères.",
                "The description must not exceed 2000 characters.",
            ),
            Self::NotText => ("Ce champ doit être un texte.", "This field must be text."),
            Self::NulCharacter => (
                "Ce champ contient un caractère non autorisé.",
                "This field contains a forbidden character.",
            ),
            Self::DefinitionRequired => (
                "La définition du formulaire est obligatoire.",
                "The form definition is required.",
            ),
            Self::DefinitionTooLarge => (
                "La définition du formulaire ne doit pas dépasser 1 Mio.",
                "The form definition must not exceed 1 MiB.",
            ),
            Self::DefinitionNotJson => (
                "La définition du formulaire n'est pas un JSON valide.",
                "The form definition is not valid JSON.",
            ),
            Self::DefinitionNotObject => (
                "La définition du formulaire doit être un objet JSON.",
                "The form definition must be a JSON object.",
            ),
            Self::SchemaInvalid => (
                "La définition doit contenir un objet « schema ».",
                "The definition must contain a \"schema\" object.",
            ),
            Self::UischemaInvalid => (
                "La définition doit contenir un objet « uischema » avec un « type ».",
                "The definition must contain a \"uischema\" object with a \"type\".",
            ),
            Self::VersionRequired => (
                "La version du formulaire est obligatoire.",
                "The form version is required.",
            ),
            Self::VersionConflict => (
                "Ce formulaire a été modifié depuis son ouverture. Rechargez la page.",
                "This form was changed since you opened it. Reload the page.",
            ),
        };
        if is_french(locale) { french } else { english }
    }
}

/// Same rule as the pages: the language of the locale is `fr`.
fn is_french(locale: &str) -> bool {
    locale
        .split(['-', '_'])
        .next()
        .is_some_and(|language| language.eq_ignore_ascii_case("fr"))
}

impl Payload {
    /// The form to create.
    pub(crate) fn for_creation(self, locale: &str) -> Result<FormInput, InvalidInput> {
        let mut errors = Errors::new(locale);
        let form = self.form(&mut errors);
        form.ok_or(errors.input)
    }

    /// The version the user edited and the form to save.
    pub(crate) fn for_update(self, locale: &str) -> Result<(i64, FormInput), InvalidInput> {
        let mut errors = Errors::new(locale);
        let version = errors.check("version", version(self.version.as_ref()));
        let form = self.form(&mut errors);
        version.zip(form).ok_or(errors.input)
    }

    fn form(self, errors: &mut Errors<'_>) -> Option<FormInput> {
        let name = errors.check("name", name(self.name));
        let description = errors.check("description", description(self.description));
        let definition = errors.check("definition", definition(self.definition));
        Some(FormInput {
            name: name?,
            description: description?,
            definition: definition?,
        })
    }
}

struct Errors<'a> {
    locale: &'a str,
    input: InvalidInput,
}

impl<'a> Errors<'a> {
    fn new(locale: &'a str) -> Self {
        Self {
            locale,
            input: InvalidInput::new(),
        }
    }

    fn check<T>(&mut self, field: &str, value: Result<T, Problem>) -> Option<T> {
        value
            .map_err(|problem| self.input.add(field, problem.message(self.locale)))
            .ok()
    }
}

/// The submitted text, `None` when it is absent.
fn text(value: Option<Value>) -> Result<Option<String>, Problem> {
    match value {
        None | Some(Value::Null) => Ok(None),
        // PostgreSQL stores no NUL character in a text.
        Some(Value::String(text)) if text.contains('\0') => Err(Problem::NulCharacter),
        Some(Value::String(text)) => Ok(Some(text)),
        Some(_) => Err(Problem::NotText),
    }
}

/// [`text`], trimmed; `None` when it is blank.
fn trimmed(value: Option<Value>) -> Result<Option<String>, Problem> {
    Ok(text(value)?
        .map(|text| text.trim().to_owned())
        .filter(|text| !text.is_empty()))
}

fn name(value: Option<Value>) -> Result<String, Problem> {
    let name = trimmed(value)?.ok_or(Problem::NameRequired)?;
    if name.chars().count() > MAX_NAME_CHARS {
        return Err(Problem::NameTooLong);
    }
    Ok(name)
}

fn description(value: Option<Value>) -> Result<Option<String>, Problem> {
    let description = trimmed(value)?;
    if description
        .as_ref()
        .is_some_and(|text| text.chars().count() > MAX_DESCRIPTION_CHARS)
    {
        return Err(Problem::DescriptionTooLong);
    }
    Ok(description)
}

/// Checks the definition and returns its text untouched: parsing it only serves the checks.
fn definition(value: Option<Value>) -> Result<String, Problem> {
    let text = text(value)?.ok_or(Problem::DefinitionRequired)?;
    if text.len() > MAX_DEFINITION_BYTES {
        return Err(Problem::DefinitionTooLarge);
    }
    let definition: Value = serde_json::from_str(&text).map_err(|_| Problem::DefinitionNotJson)?;
    if !definition.is_object() {
        return Err(Problem::DefinitionNotObject);
    }
    if !definition["schema"].is_object() {
        return Err(Problem::SchemaInvalid);
    }
    // Indexing anything but an object yields `null`.
    if !definition["uischema"]["type"].is_string() {
        return Err(Problem::UischemaInvalid);
    }
    Ok(text)
}

/// A number, or its text in an HTML form.
fn version(value: Option<&Value>) -> Result<i64, Problem> {
    match value {
        Some(Value::Number(number)) => number.as_i64(),
        Some(Value::String(text)) => text.parse().ok(),
        _ => None,
    }
    .ok_or(Problem::VersionRequired)
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    const DEFINITION: &str = r#"{"schema":{},"uischema":{"type":"VerticalLayout"}}"#;

    #[test]
    fn a_locale_is_french_by_its_language() {
        for locale in ["fr", "FR", "fr-CA", "fr_FR"] {
            assert!(is_french(locale), "{locale}");
        }
        for locale in ["en", "en-FR", "frr", "de", ""] {
            assert!(!is_french(locale), "{locale}");
        }
    }

    #[test]
    fn name_and_description_are_trimmed_and_bounded_in_characters() {
        assert_eq!(name(Some(json!("  Fiche  "))), Ok("Fiche".to_owned()));
        assert_eq!(name(None), Err(Problem::NameRequired));
        assert_eq!(name(Some(json!(" \n "))), Err(Problem::NameRequired));
        assert_eq!(name(Some(json!(12))), Err(Problem::NotText));
        assert_eq!(name(Some(json!("a\0b"))), Err(Problem::NulCharacter));
        assert!(name(Some(json!("é".repeat(255)))).is_ok());
        assert_eq!(
            name(Some(json!("é".repeat(256)))),
            Err(Problem::NameTooLong)
        );
        assert_eq!(description(None), Ok(None));
        assert_eq!(description(Some(json!("  "))), Ok(None));
        assert!(description(Some(json!("é".repeat(2000)))).is_ok());
        assert_eq!(
            description(Some(json!("é".repeat(2001)))),
            Err(Problem::DescriptionTooLong)
        );
    }

    #[test]
    fn a_definition_is_json_text_with_a_schema_and_a_typed_uischema() {
        assert_eq!(
            definition(Some(json!(DEFINITION))),
            Ok(DEFINITION.to_owned())
        );
        let cases = [
            (Value::Null, Problem::DefinitionRequired),
            (json!({ "schema": {} }), Problem::NotText),
            (json!("{"), Problem::DefinitionNotJson),
            (json!("[]"), Problem::DefinitionNotObject),
            (json!("{}"), Problem::SchemaInvalid),
            (
                json!(r#"{"schema":true,"uischema":{"type":"Group"}}"#),
                Problem::SchemaInvalid,
            ),
            (json!(r#"{"schema":{}}"#), Problem::UischemaInvalid),
            (
                json!(r#"{"schema":{},"uischema":{"type":1}}"#),
                Problem::UischemaInvalid,
            ),
            (
                json!(r#"{"schema":{},"uischema":["type"]}"#),
                Problem::UischemaInvalid,
            ),
        ];
        for (value, problem) in cases {
            assert_eq!(definition(Some(value.clone())), Err(problem), "{value}");
        }
    }

    #[test]
    fn a_definition_takes_at_most_one_mebibyte() {
        let padded = |bytes: usize| {
            let padding = " ".repeat(bytes - DEFINITION.len() - 1);
            json!(format!("{{{padding} {}", &DEFINITION[1..]))
        };
        assert!(definition(Some(padded(MAX_DEFINITION_BYTES))).is_ok());
        assert_eq!(
            definition(Some(padded(MAX_DEFINITION_BYTES + 1))),
            Err(Problem::DefinitionTooLarge)
        );
    }

    #[test]
    fn a_version_is_an_integer() {
        assert_eq!(version(Some(&json!(3))), Ok(3));
        assert_eq!(version(Some(&json!("3"))), Ok(3));
        for value in [
            json!(null),
            json!(1.5),
            json!(u64::MAX),
            json!("x"),
            json!([1]),
        ] {
            assert_eq!(version(Some(&value)), Err(Problem::VersionRequired));
        }
        assert_eq!(version(None), Err(Problem::VersionRequired));
    }
}
