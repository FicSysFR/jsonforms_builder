# Module Larustkit : JSON Forms builder

Plugin [Larustkit](https://github.com/FicSysFR/LaRustKit) `jsonforms-builder` pour les applications
Laravel Rust 0.4 : créer, modifier, supprimer et remplir des formulaires JSON Forms avec le
constructeur visuel. Les pages passent par Inertia 3 et existent en React et en Vue, toutes deux
stylées avec Tailwind CSS 4. L'application choisit l'une des deux.

Une application complète se trouve dans [`examples/host`](examples/host/README.md).

## Côté Rust

Il faut Rust 1.99, PostgreSQL et un accès au dépôt privé de Larustkit.

```toml
[dependencies]
larustkit-jsonforms-builder = { git = "https://github.com/FicSysFR/jsonforms_builder", rev = "…" }
```

Remplacez `…` par le commit choisi. `larustkit` et `laravel-rust` doivent avoir la même révision et
la même version que dans [`Cargo.toml`](Cargo.toml).

Si l'application utilise une copie locale de Larustkit (dépendance `path`, sous-module Git), redirigez
aussi celle du module, sinon Cargo compile deux Larustkit incompatibles :

```toml
[patch."https://github.com/FicSysFR/LaRustKit.git"]
larustkit = { path = "crates/larustkit" }
```

```rust
let provider = LarustkitServiceProvider::builder()
    .global_scope(scope)
    .plugin(larustkit_jsonforms_builder::JsonFormsBuilder)
    // … permission_source(..), activation(..)
    .build();
```

- **Permissions.** `jsonforms-builder.view` ouvre la liste et un formulaire ;
  `jsonforms-builder.manage` crée, modifie et supprime. La seconde n'inclut pas la première :
  donnez les deux aux auteurs.
- **Portée.** Par défaut, une seule liste pour toute l'application. Avec
  `features = ["tenancy"]`, les formulaires appartiennent à une organisation et PostgreSQL les
  isole (Row Level Security). Une compilation refuse l'autre portée, et changer de mode sur une
  base existante n'est pas pris en charge.
- **Langue.** `APP_LOCALE` : textes français pour une locale française, anglais sinon.
- **Lecture depuis l'application.** `larustkit_jsonforms_builder::forms::{all, find}`.

La documentation de la crate détaille ces points (`cargo doc -p larustkit-jsonforms-builder`).

## Obtenir le paquet npm

Le paquet n'est pas publié et `dist/` n'est pas versionné : compilez-le depuis ce dépôt, puis
installez l'archive dans l'application.

```sh
yarn install --frozen-lockfile
cd larustkit
yarn install --frozen-lockfile
node scripts/build.mjs
npm pack        # ficsysfr-jsonforms_builder-larustkit-0.1.0.tgz
```

Les paquets propres à un framework sont des dépendances de pair **optionnelles** : aucun
avertissement ne signale leur absence, c'est la compilation de l'application qui échoue. Installez
la liste complète de votre framework.

Les deux entrées exportent `pages`, à donner à `createPageResolver({ pluginPages: pages })` de
`@larustkit/react/inertia` ou de `@larustkit/vue/inertia`. Sans ces paquets,
[`examples/host/resources/js/pages.ts`](examples/host/resources/js/pages.ts) montre l'équivalent.

## React

```sh
npm install ./ficsysfr-jsonforms_builder-larustkit-0.1.0.tgz \
  react react-dom @inertiajs/react @jsonforms/core @jsonforms/react \
  @tiptap/react @tiptap/starter-kit @tiptap/core @tiptap/pm lucide-react
npm install --save-dev vite @vitejs/plugin-react tailwindcss @tailwindcss/vite
```

```css
@import "tailwindcss";
@import "@ficsysfr/jsonforms_builder-larustkit/styles/react.css";
```

```ts
import { pages } from '@ficsysfr/jsonforms_builder-larustkit/react'
```

Vite n'a besoin que des plugins `react()` et `tailwindcss()`. Les couleurs sont des variables
`--jfb-*`, à redéfinir pour `:root` et `.dark` (voir `styles/react.css`).

## Vue

```sh
npm install ./ficsysfr-jsonforms_builder-larustkit-0.1.0.tgz \
  vue @inertiajs/vue3 @jsonforms/core @jsonforms/vue @nuxt/ui \
  @ficsysfr/jsonforms_builder @tiptap/core @tiptap/pm @tiptap/vue-3 @tiptap/extension-image
npm install --save-dev vite @vitejs/plugin-vue tailwindcss
```

```css
@import "tailwindcss";
@import "@nuxt/ui";
@import "@ficsysfr/jsonforms_builder-larustkit/styles/vue.css";
```

```ts
import { pages } from '@ficsysfr/jsonforms_builder-larustkit/vue'
```

```ts
// vite.config.ts
import { LIBRARY_ICONS } from '@ficsysfr/jsonforms_builder/icons'
import ui from '@nuxt/ui/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const PAGE_ICONS = [
  'i-lucide-arrow-left',
  'i-lucide-circle-alert',
  'i-lucide-eye',
  'i-lucide-pencil',
  'i-lucide-plus',
  'i-lucide-save',
  'i-lucide-trash-2',
  'i-lucide-triangle-alert',
]

export default defineConfig({
  plugins: [
    // Contient déjà Tailwind CSS. `router: 'inertia'` : les liens sont des visites Inertia.
    ui({ router: 'inertia', icon: { clientBundle: { icons: [...LIBRARY_ICONS, ...PAGE_ICONS] } } }),
    vue(),
  ],
  resolve: {
    alias: {
      // Version du composant qui fonctionne sans Nuxt.
      '@nuxt/ui/components/Icon.vue': '@nuxt/ui/runtime/vue/components/Icon.vue',
    },
    // Une seule copie de ProseMirror : ses plugins sont reconnus par leur identité.
    dedupe: ['vue', '@inertiajs/vue3', '@tiptap/core', '@tiptap/pm', '@tiptap/vue-3'],
  },
})
```

- Installez aussi `@iconify-json/lucide` en développement pour inclure ces icônes dans la
  compilation. Une icône absente est demandée à l'API Iconify par le navigateur.
- L'application Vue doit utiliser le plugin `@nuxt/ui/vue-plugin` : voir
  [`examples/host/resources/js/vue/app.ts`](examples/host/resources/js/vue/app.ts).

## Limites

- **Texte enrichi en React.** L'éditeur conserve l'alignement sans proposer de le modifier. Un
  contenu qu'il ne sait pas réécrire à l'identique (tableau, image, couleur, liste de tâches, trait
  horizontal enregistré en HTML par l'éditeur Vue…) s'affiche en lecture seule. Le Markdown se
  modifie en texte source.
- **Options sans équivalent en React.** `options.api`, `allOf` et les options transmises aux composants
  Nuxt UI ne sont pas pris en charge. L'inspecteur propose aussi des options sans effet :
  `showUnfocusedDescription`, `queryKey`, et `months`, `weekNumbers` ou `locale` sur les champs date
  natifs.
- **Modifications non enregistrées.** Les deux interfaces demandent confirmation avant de quitter la
  page, sauf avec les boutons précédent et suivant du navigateur.
- **Zéro en Vue.** Avec la version actuelle de `@ficsysfr/jsonforms_builder`, saisir `0` dans un
  champ numérique efface la valeur. React enregistre `0`.

## Tests

```sh
source <(scripts/dev-postgres.sh)      # PostgreSQL jetable, avec Podman
export LARUSTKIT_REQUIRE_PG=1          # échoue au lieu d'ignorer les tests sans base
cargo test -p larustkit-jsonforms-builder
cargo test -p larustkit-jsonforms-builder --features tenancy
# Module sans `tenancy` dans une application qui a des organisations.
cargo test -p jsonforms-builder-organization-host
cargo test -p jsonforms-builder-host

# Outils installés à la racine du dépôt : `yarn install` y est nécessaire aussi.
yarn typecheck:react && yarn test:react
yarn typecheck:vue && yarn test:vue
```
