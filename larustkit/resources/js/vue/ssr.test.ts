// @vitest-environment node
import { createSSRApp, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import Edit from './pages/Forms/Edit.vue'
import Index from './pages/Forms/Index.vue'
import Show from './pages/Forms/Show.vue'
import { record } from './testing'

vi.mock('@inertiajs/vue3', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inertiajs/vue3')>()),
  usePage: () => ({ url: '/', props: {} }),
  Head: { render: () => null },
}))

const render = (page: Component, props: object) =>
  renderToString(createSSRApp(page, { can: { manage: true }, locale: 'en', ...props }))

describe('server rendering', () => {
  it('runs without a browser', () => {
    expect(typeof window).toBe('undefined')
  })

  it('renders the list, with UTC dates', async () => {
    const html = await render(Index, { forms: [record()] })
    expect(html).toContain('Contact')
    expect(html).toContain('9:05')
  })

  it('renders the builder', async () => {
    const html = await render(Edit, { form: record() })
    expect(html).toContain('form-builder')
    expect(html).toContain('value="Contact"')
    expect(await render(Edit, { form: null })).toContain('New form')
  })

  it('renders the form page, leaving the form itself to the browser', async () => {
    const html = await render(Show, { form: record() })
    expect(html).toContain('Contact')
    expect(html).not.toContain('City')
  })
})
