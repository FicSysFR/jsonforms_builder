import { router } from '@inertiajs/vue3'
import { vi } from 'vitest'
import type { FormRecord } from '../shared/contract'

export const DEFINITION = {
  schema: { type: 'object', properties: { city: { type: 'string', title: 'City' } } },
  uischema: {
    type: 'VerticalLayout',
    elements: [{ type: 'Control', scope: '#/properties/city' }],
  },
}

export const record = (values: Partial<FormRecord> = {}): FormRecord => ({
  id: 'f 1',
  name: 'Contact',
  description: null,
  updated_at: '2026-03-04T09:05:00Z',
  definition: JSON.stringify(DEFINITION),
  version: 3,
  ...values,
})

type Visit = Parameters<typeof router.visit>[1]

/** Replaces the requests of the router: each visit is recorded and answered by the test. */
export const stubVisits = () => {
  const visits: { url: string; options: NonNullable<Visit>; blocked: boolean }[] = []
  let before: Parameters<typeof router.on<'before'>>[1] | undefined
  const stopListening = vi.fn(() => {
    before = undefined
  })

  vi.spyOn(router, 'on').mockImplementation((type, callback) => {
    if (type === 'before') before = callback as unknown as typeof before
    return stopListening
  })

  /** `before` event of a visit; true when a listener refuses it. */
  const isBlocked = (url: string, visit: Record<string, unknown> = {}): boolean =>
    before?.({
      detail: {
        visit: { url: new URL(url, window.location.href), prefetch: false, ...visit },
      },
    } as never) === false

  vi.spyOn(router, 'visit').mockImplementation((href, options = {}) => {
    const url = String(href)
    visits.push({ url, options, blocked: isBlocked(url) })
    options.onStart?.({} as never)
  })

  /** Answers the last visit as Inertia does. */
  const answer = async (result: { page?: object; errors?: Record<string, string> }) => {
    const options = visits.at(-1)?.options
    if (result.errors) await options?.onError?.(result.errors)
    else await options?.onSuccess?.({ props: result.page ?? {} } as never)
    options?.onFinish?.({} as never)
  }

  return { visits, isBlocked, answer, stopListening }
}
