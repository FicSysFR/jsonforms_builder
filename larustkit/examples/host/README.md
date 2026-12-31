# Application d'exemple

Application Laravel Rust 0.4 minimale qui utilise le module Larustkit `jsonforms-builder` avec une
seule liste de formulaires (portée globale). Les routes sont les mêmes en React et en Vue :
`JSONFORMS_UI` choisit au démarrage la compilation que la vue racine charge.

| `JSONFORMS_UI` | Entrée | Compilation |
| --- | --- | --- |
| `react` (défaut) | `resources/js/react/app.tsx` | `public/build/react` |
| `vue` | `resources/js/vue/app.ts` | `public/build/vue` |

## Lancer l'exemple

Il faut Rust 1.99, Node 22, Podman et un accès au dépôt privé de Larustkit, que Cargo télécharge
(`export CARGO_NET_GIT_FETCH_WITH_CLI=true` pour utiliser les identifiants de `git`).

Depuis la racine du dépôt :

```sh
yarn install --frozen-lockfile
(cd larustkit && yarn install --frozen-lockfile)

npx vite build                             # bibliothèque Vue, dans dist/
node larustkit/scripts/build.mjs           # module, dans larustkit/dist/

cd larustkit/examples/host
npx vite build --config vite.react.config.ts
npx vite build --config vite.vue.config.ts

cargo build -p jsonforms-builder-host
cp .env.example .env
../../target/debug/jsonforms-builder-host key:generate

# PostgreSQL jetable : migrations avec le rôle propriétaire, exécution avec le rôle applicatif.
podman pull docker.io/library/postgres:18.1-alpine
source <(../../scripts/dev-postgres.sh)
DATABASE_URL="$JSONFORMS_HOST_OWNER_URL" ../../target/debug/jsonforms-builder-host migrate
export DATABASE_URL="$JSONFORMS_HOST_APP_URL"

../../target/debug/jsonforms-builder-host                    # React
JSONFORMS_UI=vue ../../target/debug/jsonforms-builder-host   # Vue
```

L'application répond sur <http://127.0.0.1:8147>. Elle se lance depuis ce dossier, où elle lit
`.env` et `public/`. `APP_LOCALE` (`fr` ou `en`) choisit la langue des pages.

## Identité de démonstration

Il n'y a pas de mot de passe : l'en-tête bascule entre deux rôles, gardés en session.

| Rôle | Permissions |
| --- | --- |
| Éditeur (défaut) | `jsonforms-builder.view`, `jsonforms-builder.manage` |
| Lecteur | `jsonforms-builder.view` |

Ces rôles n'existent que si `APP_ENV` vaut `local` ou `testing`. Dans tout autre environnement,
personne n'a accès aux formulaires. Une vraie application fournit à Larustkit ses propres
utilisateurs et permissions à la place de `src/demo.rs`.

## Reprendre cette configuration

- **Résolution des pages.** Les paquets `@larustkit/react` et `@larustkit/vue` ne sont pas sur un
  registre public : `resources/js/pages.ts` les remplace en quelques lignes. Avec eux, l'entrée
  devient :

  ```ts
  import type { ComponentType } from 'react' // en Vue : DefineComponent et './pages/**/*.vue'
  import { createPageResolver } from '@larustkit/react/inertia' // ou '@larustkit/vue/inertia'
  import { pages } from '@ficsysfr/jsonforms_builder-larustkit/react' // ou '…/vue'

  const resolve = createPageResolver({
    pages: import.meta.glob<{ default: ComponentType }>('./pages/**/*.tsx'),
    pluginPages: pages,
  })
  ```

- **Alias Vite.** Ils désignent le module compilé (`larustkit/dist`) et, pour Vue, la bibliothèque
  compilée (`dist`). Ils sont inutiles quand les paquets sont installés, comme la ligne `@source`
  de `resources/js/vue/app.css`. L'alias de `Icon.vue` et `router: 'inertia'` restent nécessaires.
- **Tailwind CSS 4.** React utilise `@tailwindcss/vite`. En Vue, le plugin de Nuxt UI le contient
  déjà : ne pas l'ajouter une seconde fois.
- **Icônes en Vue.** Celles de la bibliothèque et des pages sont incluses dans la compilation. Une
  icône absente de la liste est demandée à l'API Iconify.
- **Dossier de compilation.** `laravel::view::vite` lit toujours `public/build`. `src/ui.rs` ne le
  remplace que parce que cet exemple a deux compilations.

## Tests

```sh
source <(../../scripts/dev-postgres.sh)
LARUSTKIT_REQUIRE_PG=1 cargo test -p jsonforms-builder-host
npx vue-tsc -p tsconfig.json
```

Les tests Rust utilisent des manifestes Vite fictifs : ils ne demandent pas de compiler le
JavaScript. Sans base configurée, ceux qui lisent des formulaires sont ignorés.

Ne pas lancer `cargo test --workspace --features tenancy` : Cargo activerait l'isolation par
organisation du module pour cet exemple, qui n'a pas d'organisation. Tester ce mode avec
`cargo test -p larustkit-jsonforms-builder --features tenancy`.
