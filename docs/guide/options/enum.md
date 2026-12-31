# Enumérations

---

## Select menu (défaut) — `USelectMenu`

**Activation :** schema `enum` ou `oneOf` const/title, sans `format` spécial. Un `oneOf` de constantes
(de tout type) arrive toujours ici, jamais sur le renderer de combinateur réservé aux variantes d'objet.

### API

| Name | Type | Default | Description |
|---|---|---|---|
| `suggestion` | `Array` | — | Suggestions libres (également utilisable hors enum strict). |
| `placeholder` | `String` | — | Placeholder. |
| `selectMenu` | `Object` | — | Pass-through → `USelectMenu` (recherche, taille, …). |

### Exemple

```json
{
  "type": "string",
  "title": "Pays",
  "enum": ["FR", "BE", "CH"]
}
```

```json
{
  "type": "Control",
  "scope": "#/properties/country",
  "options": {
    "placeholder": "Choisir…",
    "selectMenu": { "size": "md" }
  }
}
```

---

## Select (sans recherche) — `USelect`

**Activation :** `options.format: "select"`.

### API

| Name | Type | Default | Description |
|---|---|---|---|
| `format` | `"select"` | — | **Requis**. |
| `select` | `Object` | — | Pass-through → `USelect`. |

### Exemple

```json
{
  "type": "Control",
  "scope": "#/properties/tier",
  "options": {
    "format": "select",
    "placeholder": "Formule",
    "select": { "size": "sm" }
  }
}
```

---

## Radio — `URadioGroup`

**Activation :** `options.format: "radio"`.

### API

| Name | Type | Default | Description |
|---|---|---|---|
| `format` | `"radio"` | — | **Requis**. |
| `vertical` | `Boolean` | `true` (effectif) | `false` → orientation horizontale. |
| `orientation` | `"horizontal"` \| `"vertical"` | — | Prioritaire sur `vertical` si défini. |
| `radioGroup` | `Object` | — | Pass-through → `URadioGroup` (`variant`, `size`, `color`, `orientation`, …). |

**Priorité d’orientation :** `radioGroup.orientation` > `orientation` > `vertical: false` > vertical.

### Exemples

```json
{
  "type": "Control",
  "scope": "#/properties/size",
  "options": {
    "format": "radio",
    "vertical": false
  }
}
```

```json
{
  "type": "Control",
  "scope": "#/properties/plan",
  "options": {
    "format": "radio",
    "orientation": "horizontal",
    "radioGroup": {
      "variant": "list",
      "size": "md",
      "color": "primary"
    }
  }
}
```

---

## Listbox — `UListbox`

**Activation :** `options.format: "listbox"` sur un `enum`, un `oneOf` de constantes ou un `array`
de ces valeurs (sélection multiple). Toutes les options restent visibles, avec navigation au
clavier ; la `description` de chaque constante `oneOf` s’affiche sous son libellé. Un champ requis
ne se vide pas par un second clic.

### API

| Name | Type | Default | Description |
|---|---|---|---|
| `format` | `"listbox"` | — | **Requis**. |
| `filter` | `Boolean \| Object` | auto (> 7 options) | Champ de filtre ; un objet est passé à son `UInput` (`placeholder`, `icon`…). |
| `listbox` | `Object` | — | Pass-through → `UListbox` (`size`, `color`, `virtualize`…). |

### Exemple

```json
{
  "type": "Control",
  "scope": "#/properties/country",
  "options": {
    "format": "listbox",
    "filter": { "placeholder": "Rechercher un pays…" }
  }
}
```

---

## Multi-enum — `UCheckboxGroup`

**Activation :** schema `type: "array"` avec `items.enum` ou `items.oneOf`.

### API

| Name | Type | Default | Description |
|---|---|---|---|
| `vertical` | `Boolean` | — | `false` → disposition horizontale. |
| `checkboxGroup` | `Object` | — | Pass-through → `UCheckboxGroup`. |

### Exemple

```json
{
  "type": "array",
  "title": "Compétences",
  "uniqueItems": true,
  "items": {
    "type": "string",
    "enum": ["vue", "typescript", "css"]
  }
}
```

```json
{
  "type": "Control",
  "scope": "#/properties/skills",
  "options": {
    "vertical": false,
    "checkboxGroup": { "size": "sm" }
  }
}
```

## Playground

- [Select](/playground#/?section=docs&example=nuxt-select)
- [Radio & Multi-enum](/playground#/?section=docs&example=nuxt-radio)