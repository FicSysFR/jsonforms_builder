# Portage vers le module Larustkit : plage, listbox, accordéon

Document de travail, à supprimer une fois le portage terminé.

- **Cible :** `larustkit/` sur `feat/larustkit-module` ([PR 7](https://github.com/FicSysFR/jsonforms_builder/pull/7)).
- **État lu :** commit `4e9a912` et le kit React non commité du 31 décembre 2026. L'interface React y est
  en cours de réécriture : les fichiers ci-dessous sont désignés par leur rôle, leurs noms peuvent changer.
- **Référence :** l'interface Vue. React doit avoir la même apparence, le même comportement et enregistrer
  les mêmes données.

## Ce qui change selon la partie

| Partie | Travail |
| --- | --- |
| Rust | Aucun. Le serveur vérifie que `schema` est un objet et que `uischema.type` est un texte, puis conserve la définition telle quelle. |
| Pages Vue | Pas de code : elles utilisent les renderers de la bibliothèque. Relever la version minimale de `@ficsysfr/jsonforms_builder` (`^2.2.0`) à celle qui contiendra les trois composants. |
| Pages React | Les trois renderers, le composant de liste du kit, l'inspecteur, les icônes et les tests. |

## Déjà prêt

Ces fichiers n'importent que `@jsonforms/core` (contrôlé par `tests/composables/sharedRules.test.ts`).
React peut les importer directement, comme il le fait avec `src/composables/useOneOfControl`.

| Fichier de `src/composables` | Règles partagées |
| --- | --- |
| `sliderOptions.ts` | activation, bornes et pas d'un curseur |
| `rangeSlider.ts` | `isRangeSliderControl`, nombre de poignées, valeur affichée, valeur enregistrée, écart minimal, libellé |
| `useListboxControl.ts` | `isListboxControl`, `isMultipleListboxControl`, filtre, descriptions, ajouts et retraits, vidage ignoré |
| `useAccordionLayout.ts` | `isAccordionCategorization`, panneaux ouverts au départ |

## Ordre

1. Commiter ce travail sur sa branche.
2. Fusionner d'abord la [PR 8](https://github.com/FicSysFR/jsonforms_builder/pull/8) : la listbox à choix
   unique passe par `useRadioGroupControl`, qui efface encore `0` et `false`.
3. Attendre que la réécriture React soit terminée et commitée.
4. Réunir les branches, puis porter dans l'ordre : curseur, accordéon, listbox (la seule sans composant de base).

Conflits à prévoir :

- `changelog/2.3.0.md` avec la PR 8. Garder les deux textes, puis régénérer `CHANGELOG.md` avec
  `yarn changelog:build` au lieu de le fusionner à la main.
- `README.md` et `src/builder/palette.ts` avec le module (une ligne d'import dans la palette).
- `src/composables/useSliderControl.ts`, si la réécriture React en extrait aussi des fonctions.

## Ce qui échoue dès la réunion des branches

La palette et les exemples sont partagés. Tant que React n'est pas porté :

- le test de la palette (`renderers.test.tsx`) n'a pas d'entrée `range` ni `listbox` dans `FILL` ;
- le test des icônes ne trouve ni `i-lucide-arrow-left-right` ni `i-lucide-list-filter` dans `ICONS` ;
- une plage s'affiche en liste de nombres, une listbox en menu ou en cases à cocher, un accordéon en onglets.

## Registre React

```ts
entry(3, isAccordionCategorization, AccordionCategorizationElement),
entry(20, isRangeSliderControl, RangeSliderControl),
entry(20, isListboxControl, ListboxControl),
```

Les rangs sont ceux de Vue. À 20, la plage et la listbox passent devant les listes (1, 2) et les choix multiples (5).

## Curseur à plusieurs poignées

Base : curseur de Radix (`radix-ui`), avec le thème `slider` déjà généré.

- [ ] Une poignée par valeur : `resolveRangeThumbCount(schema)`.
- [ ] Bornes et `multipleOf` lus sur `schema.items`, pas sur `schema`. `options.step` est prioritaire.
- [ ] Affichage par `normalizeRangeValue`. Une donnée absente ou invalide montre la plage par défaut **sans l'enregistrer**.
- [ ] Enregistrement par `createRangeSliderAdaptTarget(undefined)` : valeurs toujours triées.
- [ ] `minStepsBetweenThumbs`, `unit`, `hideValue` et infobulle sur les poignées.
- [ ] Un nom accessible par poignée. Le libellé du champ nomme le groupe.
- [ ] Lecture seule : curseur désactivé.

## Accordéon

Base : accordéon de Radix, avec le thème `accordion` déjà généré.

- [ ] Panneaux fermés **montés et masqués** : Radix les démonte par défaut, il faut `forceMount` et les masquer.
      Un panneau masqué ne doit pas recevoir le focus.
- [ ] `resolveAccordionDefaultValue` calculé une seule fois. Placer ce hook avant les `return null`.
- [ ] En mode simple, un panneau ouvert peut être refermé (`collapsible`).
- [ ] Identifiant d'un panneau : `options.queryId`, sinon son rang parmi **toutes** les catégories, masquées comprises.
- [ ] Catégories masquées par une règle retirées, `options.icon` affichée.

## Listbox

Radix n'a pas de listbox. La liste du menu avec recherche du kit est la première piste : l'afficher sans menu déroulant.

- [ ] Ajouter `listbox` à `COMPONENTS` dans `scripts/sync-theme.mjs` et régénérer. Le thème existe dans Nuxt UI 4.10.
      Vérifier que les attributs d'état attendus sont ceux que React émet.
- [ ] Coche centrée verticalement : `item: 'items-center'`, que la bibliothèque ajoute au thème.
- [ ] Filtre selon `resolveListboxFilter`, sur le libellé **et** la description.
- [ ] Descriptions de `oneOf` par `withOneOfDescriptions`.
- [ ] Choix unique obligatoire : un second clic est ignoré et la coche reste (`isIgnoredListboxClear`).
- [ ] Choix unique facultatif : un second clic supprime la valeur.
- [ ] Choix multiple : l'ordre existant est conservé, les ajouts vont à la fin.
- [ ] Clavier : flèches, Début, Fin, Entrée. Rôles `listbox` et `option`, `aria-multiselectable`.

**Écart à trancher : vider un choix multiple.** Vue enregistre `[]`. Au commit `4e9a912`, les cases à cocher de React
suppriment la propriété si le champ est facultatif. Suivre ce que la réécriture retiendra pour les cases à cocher ;
l'objectif de données identiques désigne `[]`.

## Constructeur

- [ ] `range` dans les types sans texte indicatif. Même règle pour une listbox : `kind` y vaut `enum` ou
      `multi-enum`, il faut donc tester `options.format`.
- [ ] « Liste ouverte » (`presentationListbox`) dans le choix de présentation, comme en Vue. Sans elle,
      l'inspecteur annonce « Menu » pour une listbox.
- [ ] Les deux nouvelles icônes dans `ICONS`.

Manques communs avec Vue, hors portage : bornes d'une plage, options du filtre et variante accordéon
ne se règlent pas dans l'inspecteur. Une liste à choix multiple ne peut pas y passer de cases à listbox.

## Tests à écrire en React

Les règles sont déjà testées dans `tests/composables`. Restent les interactions :

- [ ] `FILL` : `range` au clavier, `listbox` par un clic sur une option.
- [ ] Plage : aucune donnée écrite à l'affichage, valeurs triées, lecture seule.
- [ ] Listbox : simple, multiple, obligatoire, filtre, valeurs `0` et `false`, lecture seule.
- [ ] Accordéon : panneau initial, `multiple`, texte conservé après fermeture, catégorie masquée.
- [ ] Rendu serveur des trois composants.
- [ ] Comparaison avec Vue des exemples `nuxt-range-slider`, `nuxt-listbox` et `nuxt-accordion`, clair et sombre.

Terminé quand `yarn typecheck:react`, `yarn test:react`, `yarn typecheck:vue` et `yarn test:vue` passent dans `larustkit/`,
et que les trois exemples donnent le même affichage et les mêmes données dans les deux interfaces.
