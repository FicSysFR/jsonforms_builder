import type { FormRecord } from '../../shared/contract'

export const DEFINITION = JSON.stringify({
  schema: { type: 'object', properties: { city: { type: 'string', title: 'City' } } },
  uischema: {
    type: 'VerticalLayout',
    elements: [{ type: 'Control', scope: '#/properties/city' }],
  },
})

export const record = (changes: Partial<FormRecord> = {}): FormRecord => ({
  id: '0b9c1b0e-6d5a-4b7e-9a51-0d6f1c1f2a10',
  name: 'Contact',
  description: null,
  updated_at: '2026-01-02T09:05:00Z',
  definition: DEFINITION,
  version: 3,
  ...changes,
})
