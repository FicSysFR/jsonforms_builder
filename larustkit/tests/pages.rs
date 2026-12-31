//! The names shared with the pages, read from their contract.

use larustkit_jsonforms_builder::{EDIT_PAGE, ID, INDEX_PAGE, SHOW_PAGE};

const CONTRACT: &str = include_str!("../resources/js/shared/contract.ts");

/// The text between `start` and `end` in the contract.
fn between(start: &str, end: &str) -> &'static str {
    CONTRACT
        .split_once(start)
        .and_then(|(_, rest)| rest.split_once(end))
        .map(|(found, _)| found)
        .unwrap_or_else(|| panic!("`{start}` is in contract.ts"))
}

#[test]
fn the_plugin_id_is_the_one_of_the_pages() {
    assert_eq!(between("PLUGIN_ID = '", "'"), ID);
}

#[test]
fn the_rendered_pages_are_the_ones_of_the_contract() {
    let names: Vec<String> = between("PAGE_NAMES = [", "]")
        .split(',')
        .map(|name| name.trim().trim_matches('\''))
        .filter(|name| !name.is_empty())
        .map(|name| format!("{ID}::{name}"))
        .collect();
    assert_eq!(names, [INDEX_PAGE, EDIT_PAGE, SHOW_PAGE]);
}
