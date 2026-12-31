// @vitest-environment node
import { createInertiaApp } from '@inertiajs/react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  addFieldToDefinition,
  createEmptyDefinition,
  PALETTE_FIELDS,
} from '../../../../../src/builder/neutral'
import { PLUGIN_ID, type PageName } from '../../shared/contract'
import { pages } from '..'
import { record } from '../test/fixtures'

/** Renders a page the way an Inertia SSR server does. */
const renderPage = async (name: PageName, props: object) => {
  const { default: component } = await pages[`plugins/${PLUGIN_ID}/pages/${name}.tsx`]()
  const result = await createInertiaApp({
    page: {
      component: name,
      props: { errors: {}, can: { manage: true }, locale: 'en', ...props },
      url: '/',
      version: null,
      flash: {},
      rescuedProps: [],
      rememberedState: {},
    },
    render: renderToString,
    resolve: () => component,
    setup: ({ App, props }) => <App {...props} />,
  })
  return `${result?.head.join('')}${result?.body}`
}

describe('server rendering', () => {
  it('runs without a browser', () => {
    expect(typeof window).toBe('undefined')
  })

  it('renders the list, with UTC dates', async () => {
    const html = await renderPage('Forms/Index', { forms: [record()] })
    expect(html).toContain('Contact')
    expect(html).toMatch(/9:05/)
  })

  it('renders the builder', async () => {
    const html = await renderPage('Forms/Edit', { form: record() })
    expect(html).toContain('value="Contact"')
    expect(html).toContain('City')
    expect(await renderPage('Forms/Edit', { form: null })).toContain('New form')
  })

  it('renders every palette field', async () => {
    const definition = PALETTE_FIELDS.reduce(
      (form, { key }, index) => addFieldToDefinition(form, key, [], index)?.definition ?? form,
      createEmptyDefinition(),
    )
    const html = await renderPage('Forms/Show', {
      form: record({ definition: JSON.stringify(definition) }),
    })
    for (const { label } of PALETTE_FIELDS) expect(html).toContain(label)
    expect(html).not.toContain('role="note"')
  })

  it('renders the form, the same way each time', async () => {
    const html = await renderPage('Forms/Show', { form: record() })
    expect(html).toContain('City')
    expect(await renderPage('Forms/Show', { form: record() })).toBe(html)
  })
})
