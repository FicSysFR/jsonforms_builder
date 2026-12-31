import { registerExamples } from '../register'

export const data = {
  plan: 'team',
  country: 'FR',
  modules: ['forms', 'builder'],
}

export const schema = {
  type: 'object',
  properties: {
    plan: {
      type: 'string',
      title: 'Offre',
      description: 'oneOf avec description : affichée sous chaque libellé.',
      oneOf: [
        { const: 'solo', title: 'Solo', description: 'Un utilisateur, projets illimités' },
        { const: 'team', title: 'Équipe', description: 'Jusqu’à 20 membres, rôles partagés' },
        { const: 'enterprise', title: 'Entreprise', description: 'SSO, audit, support dédié' },
      ],
    },
    country: {
      type: 'string',
      title: 'Pays',
      description: 'Plus de 7 options : champ de filtre affiché automatiquement.',
      oneOf: [
        { const: 'DE', title: 'Allemagne' },
        { const: 'BE', title: 'Belgique' },
        { const: 'CA', title: 'Canada' },
        { const: 'ES', title: 'Espagne' },
        { const: 'FR', title: 'France' },
        { const: 'IT', title: 'Italie' },
        { const: 'LU', title: 'Luxembourg' },
        { const: 'NL', title: 'Pays-Bas' },
        { const: 'PT', title: 'Portugal' },
        { const: 'GB', title: 'Royaume-Uni' },
        { const: 'CH', title: 'Suisse' },
      ],
    },
    modules: {
      type: 'array',
      title: 'Modules activés',
      description: 'Tableau d’enum : sélection multiple.',
      uniqueItems: true,
      items: {
        type: 'string',
        enum: ['forms', 'builder', 'wysiwyg', 'ai', 'analytics'],
      },
    },
  },
  required: ['plan'],
}

export const uischema = {
  type: 'VerticalLayout',
  elements: [
    {
      type: 'Control',
      scope: '#/properties/plan',
      options: { format: 'listbox', showUnfocusedDescription: true },
    },
    {
      type: 'Control',
      scope: '#/properties/country',
      options: {
        format: 'listbox',
        filter: { placeholder: 'Rechercher un pays…' },
        showUnfocusedDescription: true,
      },
    },
    {
      type: 'Control',
      scope: '#/properties/modules',
      options: { format: 'listbox', showUnfocusedDescription: true },
    },
  ],
}

registerExamples([
  {
    name: 'nuxt-listbox',
    label: 'Nuxt UI — Listbox',
    data,
    schema,
    uischema,
  },
])
