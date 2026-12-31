# Laravel Rust (Larustkit)

Le dossier `larustkit/` du dépôt contient un plugin Larustkit qui ajoute le builder à une application
**Laravel Rust 0.4** : lister, créer, modifier, supprimer et remplir des formulaires. Les pages passent
par **Inertia 3** et existent en **React** et en **Vue**, avec **Tailwind CSS 4** dans les deux cas.

::: warning Prérequis
Larustkit est un dépôt privé : il faut y avoir accès pour compiler le plugin. Le module n'est publié
ni sur npm ni sur crates.io, il s'installe depuis le dépôt.
:::

## Choisir React ou Vue

Le serveur est le même ; l'application choisit une interface.

| | React | Vue |
| --- | --- | --- |
| Entrée | `@ficsysfr/jsonforms_builder-larustkit/react` | `@ficsysfr/jsonforms_builder-larustkit/vue` |
| Composants | Tailwind CSS, sans Nuxt UI | Nuxt UI 4, renderers de cette bibliothèque |
| Couleurs | variables `--jfb-*` | thème Nuxt UI |

Les deux interfaces lisent et écrivent les mêmes définitions `{ schema, uischema, data }`.

## Brancher le plugin

```rust
let provider = LarustkitServiceProvider::builder()
    .global_scope(scope)
    .plugin(larustkit_jsonforms_builder::JsonFormsBuilder)
    .build();
```

Puis donnez les pages au résolveur Inertia :

```ts
import { pages } from '@ficsysfr/jsonforms_builder-larustkit/react' // ou '/vue'

const resolve = createPageResolver({ pages: appPages, pluginPages: pages })
```

La liste des formulaires répond sur `/plugins/jsonforms-builder/forms`.

## Permissions et portée

- `jsonforms-builder.view` ouvre la liste et un formulaire ; `jsonforms-builder.manage` crée, modifie
  et supprime. La seconde n'inclut pas la première : donnez les deux aux auteurs.
- Par défaut, l'application a une seule liste de formulaires. Avec la feature Cargo `tenancy`, chaque
  organisation a la sienne, isolée par PostgreSQL (Row Level Security).
- Si deux personnes modifient le même formulaire, le second enregistrement est refusé avec un message :
  rien n'est écrasé.

## Limites

- L'éditeur de texte enrichi React est plus simple que celui de Vue. Un contenu qu'il ne sait pas
  réécrire à l'identique (tableau, image, couleur…) s'affiche en lecture seule.
- `options.api` (autocomplétion distante), `allOf` et les options transmises aux composants Nuxt UI
  n'existent qu'en Vue.

## Aller plus loin

- [Installation complète](https://github.com/FicSysFR/jsonforms_builder/blob/main/larustkit/README.md) : dépendances, CSS, configuration Vite, tests.
- [Application d'exemple](https://github.com/FicSysFR/jsonforms_builder/blob/main/larustkit/examples/host/README.md) : le même serveur avec React ou Vue.
