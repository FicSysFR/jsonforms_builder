import { registerExamples } from '../register'

export const data = {
  budget: [250, 750],
  ageRange: [25, 45],
}

export const schema = {
  type: 'object',
  properties: {
    budget: {
      type: 'array',
      title: 'Budget',
      description: 'Bornes et pas lus sur items (minimum, maximum, multipleOf).',
      items: { type: 'number', minimum: 0, maximum: 1000, multipleOf: 50 },
      minItems: 2,
      maxItems: 2,
    },
    ageRange: {
      type: 'array',
      title: 'Tranche d’âge',
      description: 'Écart minimal de 5 pas entre les deux poignées.',
      items: { type: 'integer', minimum: 18, maximum: 99 },
    },
    temperatures: {
      type: 'array',
      title: 'Seuils de température (bas / cible / haut)',
      description: 'minItems = maxItems = 3 : trois poignées.',
      items: { type: 'integer', minimum: 10, maximum: 30 },
      minItems: 3,
      maxItems: 3,
    },
  },
  required: ['budget'],
}

export const uischema = {
  type: 'VerticalLayout',
  elements: [
    {
      type: 'Control',
      scope: '#/properties/budget',
      options: { slider: true, unit: '€', showUnfocusedDescription: true },
    },
    {
      type: 'Control',
      scope: '#/properties/ageRange',
      options: {
        slider: true,
        unit: 'ans',
        minStepsBetweenThumbs: 5,
        showUnfocusedDescription: true,
      },
    },
    {
      type: 'Control',
      scope: '#/properties/temperatures',
      options: { slider: { color: 'warning' }, unit: '°C', showUnfocusedDescription: true },
    },
  ],
}

registerExamples([
  {
    name: 'nuxt-range-slider',
    label: 'Nuxt UI — Range slider',
    data,
    schema,
    uischema,
  },
])
