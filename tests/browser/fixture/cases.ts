import type { JsonSchema, UISchemaElement } from '@jsonforms/core'

/**
 * One form that reaches every renderer of `strictCspRenderers` (file upload and WYSIWYG
 * excluded). Field names say which renderer they target.
 */
export const schema: JsonSchema = {
  type: 'object',
  properties: {
    text: { type: 'string', minLength: 3 },
    city: { type: 'string' },
    shownByRule: { type: 'string' },
    multiline: { type: 'string' },
    password: { type: 'string', format: 'password' },
    pin: { type: 'string', maxLength: 4 },
    color: { type: 'string', format: 'color' },
    fixed: { type: 'string', const: 'fixed value' },
    integer: { type: 'integer' },
    slider: { type: 'number', minimum: 0, maximum: 10 },
    range: {
      type: 'array',
      items: { type: 'number', minimum: 0, maximum: 10 },
      minItems: 2,
      maxItems: 2,
    },
    rating: { type: 'integer', maximum: 5 },
    checkbox: { type: 'boolean' },
    toggle: { type: 'boolean' },
    enum: { type: 'string', enum: ['alpha', 'beta', 'gamma'] },
    oneOfConstants: {
      oneOf: [
        { const: 'draft', title: 'Draft' },
        { const: 'published', title: 'Published' },
      ],
    },
    select: { type: 'string', enum: ['north', 'south'] },
    radio: { type: 'string', enum: ['yes', 'no'] },
    numericConstants: {
      oneOf: [
        { const: 0, title: 'None' },
        { const: 2, title: 'Two' },
      ],
    },
    radioBoolean: { type: 'boolean', enum: [true, false] },
    multiEnum: {
      type: 'array',
      uniqueItems: true,
      items: { type: 'string', enum: ['red', 'green', 'blue'] },
    },
    listbox: {
      oneOf: [
        { const: 0, title: 'Free plan', description: 'Up to three users' },
        { const: 10, title: 'Team plan' },
      ],
    },
    listboxMany: {
      type: 'array',
      uniqueItems: true,
      items: { type: 'string', enum: ['forms', 'reports', 'alerts'] },
    },
    tags: { type: 'array', items: { type: 'string' } },
    date: { type: 'string', format: 'date' },
    dateTime: { type: 'string', format: 'date-time' },
    time: { type: 'string', format: 'time' },
    calendar: { type: 'string', format: 'date' },
    address: {
      type: 'object',
      properties: { street: { type: 'string' }, city: { type: 'string' } },
    },
    contacts: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, email: { type: 'string' } },
      },
    },
    variant: {
      oneOf: [
        { title: 'Person', type: 'object', properties: { first: { type: 'string' } } },
        { title: 'Company', type: 'object', properties: { siren: { type: 'string' } } },
      ],
    },
    merged: {
      allOf: [
        { type: 'object', properties: { a: { type: 'string' } } },
        { type: 'object', properties: { b: { type: 'string' } } },
      ],
    },
    items: {
      type: 'array',
      items: { type: 'object', properties: { label: { type: 'string' } } },
    },
    openPanel: { type: 'string' },
    foldedPanel: { type: 'string' },
  },
}

const control = (name: string, options?: Record<string, unknown>) => ({
  type: 'Control',
  scope: `#/properties/${name}`,
  ...(options ? { options } : {}),
})

/**
 * SHOW rule on `shownByRule`: a LEAF condition evaluates without Ajv; a schema condition
 * (`?rule=schema`) makes JSON Forms compile it, which a strict CSP refuses.
 */
const showWhenChecked = (schemaCondition: boolean) => ({
  effect: 'SHOW',
  condition: schemaCondition
    ? { scope: '#/properties/checkbox', schema: { const: true } }
    : { type: 'LEAF', scope: '#/properties/checkbox', expectedValue: true },
})

export const buildUischema = ({ schemaRule = false } = {}) =>
  ({
    type: 'Categorization',
    elements: [
      {
        type: 'Category',
        label: 'Simple',
        elements: [
          { type: 'Label', text: 'Every core renderer, under a strict CSP' },
          {
            type: 'Group',
            label: 'Text',
            elements: [
              control('text'),
              control('city', { api: { url: '/api/cities' }, minLength: 2 }),
              { ...control('shownByRule'), rule: showWhenChecked(schemaRule) },
              control('multiline', { multi: true }),
              control('password'),
              control('pin', { format: 'pin' }),
              control('color'),
              control('fixed'),
            ],
          },
          {
            type: 'HorizontalLayout',
            elements: [
              control('integer'),
              control('slider', { slider: true }),
              control('range', { slider: true }),
              control('rating', { format: 'rating' }),
            ],
          },
          control('checkbox'),
          control('toggle', { toggle: true }),
          control('enum'),
          control('oneOfConstants'),
          control('select', { format: 'select' }),
          control('radio', { format: 'radio' }),
          control('numericConstants'),
          control('radioBoolean', { format: 'radio' }),
          control('multiEnum'),
          control('listbox', { format: 'listbox' }),
          control('listboxMany', { format: 'listbox', filter: true }),
          control('tags', { format: 'tags' }),
        ],
      },
      {
        type: 'Category',
        label: 'Dates',
        elements: [
          control('date'),
          control('dateTime'),
          control('time'),
          control('calendar', { format: 'calendar' }),
        ],
      },
      {
        type: 'Category',
        label: 'Structures',
        elements: [
          control('address'),
          control('contacts'),
          control('variant'),
          control('merged'),
          { type: 'ListWithDetail', scope: '#/properties/items' },
          {
            type: 'Categorization',
            options: { variant: 'accordion' },
            elements: [
              { type: 'Category', label: 'Open panel', elements: [control('openPanel')] },
              { type: 'Category', label: 'Folded panel', elements: [control('foldedPanel')] },
            ],
          },
        ],
      },
    ],
  }) as unknown as UISchemaElement

export const data = {
  text: 'ab',
  city: 'paris',
  shownByRule: 'visible once checked',
  multiline: 'line one',
  password: 'secret',
  pin: '12',
  color: '#3366ff',
  fixed: 'fixed value',
  integer: 3,
  slider: 4,
  range: [2, 8],
  rating: 2,
  checkbox: false,
  toggle: true,
  enum: 'beta',
  oneOfConstants: 'draft',
  select: 'north',
  radio: 'yes',
  numericConstants: 2,
  radioBoolean: true,
  multiEnum: ['red'],
  listbox: 10,
  listboxMany: ['forms'],
  tags: ['one'],
  date: '2026-11-17',
  dateTime: '2026-11-17T10:30:00+05:30',
  time: '08:15:00',
  calendar: '2026-11-20',
  address: { street: '1 rue', city: 'Paris' },
  contacts: [{ name: 'Ada', email: 'ada@example.test' }],
  variant: { first: 'Ada' },
  merged: { a: 'a', b: 'b' },
  items: [{ label: 'first' }, { label: 'second' }],
  openPanel: 'visible',
  foldedPanel: 'folded',
}
