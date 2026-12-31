# Laravel Rust (Larustkit)

The repository's `larustkit/` directory holds a Larustkit plugin that adds the builder to a
**Laravel Rust 0.4** application: list, create, edit, delete and fill forms. Its pages go through
**Inertia 3** and exist in **React** and in **Vue**, both with **Tailwind CSS 4**.

::: warning Requirements
Larustkit is a private repository: you need access to it to compile the plugin. The module is not
published to npm or crates.io; install it from the repository.
:::

## Choose React or Vue

The server is the same; the application picks one interface.

| | React | Vue |
| --- | --- | --- |
| Entry | `@ficsysfr/jsonforms_builder-larustkit/react` | `@ficsysfr/jsonforms_builder-larustkit/vue` |
| Components | Tailwind CSS, without Nuxt UI | Nuxt UI 4, this library's renderers |
| Colors | `--jfb-*` variables | Nuxt UI theme |

Both interfaces read and write the same `{ schema, uischema, data }` definitions.

## Register the plugin

```rust
let provider = LarustkitServiceProvider::builder()
    .global_scope(scope)
    .plugin(larustkit_jsonforms_builder::JsonFormsBuilder)
    .build();
```

Then give the pages to the Inertia resolver:

```ts
import { pages } from '@ficsysfr/jsonforms_builder-larustkit/react' // or '/vue'

const resolve = createPageResolver({ pages: appPages, pluginPages: pages })
```

The list of forms is served at `/plugins/jsonforms-builder/forms`.

## Permissions and scope

- `jsonforms-builder.view` opens the list and a form; `jsonforms-builder.manage` creates, edits and
  deletes. The second does not include the first: give both to authors.
- By default the application has a single list of forms. With the Cargo feature `tenancy`, each
  organization has its own, isolated by PostgreSQL (Row Level Security).
- If two people edit the same form, the second save is refused with a message: nothing is overwritten.

## Limits

- The React rich text editor is simpler than the Vue one. Content it cannot write back unchanged
  (table, image, color…) is shown read-only.
- `options.api` (remote autocomplete), `allOf` and options passed through to Nuxt UI components exist
  only in Vue.

## Going further

- [Full setup](https://github.com/FicSysFR/jsonforms_builder/blob/main/larustkit/README.md) (in French): dependencies, CSS, Vite configuration, tests.
- [Example application](https://github.com/FicSysFR/jsonforms_builder/blob/main/larustkit/examples/host/README.md) (in French): the same server with React or Vue.
