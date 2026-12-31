import { usePage } from '@inertiajs/vue3'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FormsEditProps, FormsIndexProps } from '../shared/contract'
import { formUrls, pages } from './index'
import Edit from './pages/Forms/Edit.vue'
import Index from './pages/Forms/Index.vue'
import Show from './pages/Forms/Show.vue'
import { DEFINITION, record, stubVisits } from './testing'

vi.mock('@inertiajs/vue3', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inertiajs/vue3')>()),
  usePage: vi.fn(),
  Head: { props: ['title'], template: '<i data-head>{{ title }}</i>' },
}))

const manager = { can: { manage: true }, locale: 'en' }
const reader = { can: { manage: false }, locale: 'en' }

beforeEach(() => {
  vi.mocked(usePage).mockReturnValue({ url: '/', props: {} } as never)
  document.body.innerHTML = ''
})

describe('pages record', () => {
  it('follows the keys read by the page resolver and loads each page', async () => {
    expect(Object.keys(pages)).toEqual([
      'plugins/jsonforms-builder/pages/Forms/Index.vue',
      'plugins/jsonforms-builder/pages/Forms/Edit.vue',
      'plugins/jsonforms-builder/pages/Forms/Show.vue',
    ])
    const loaded = await Promise.all(Object.values(pages).map((load) => load()))
    expect(loaded.map((module) => module.default)).toEqual([Index, Edit, Show])
  })
})

describe('Forms/Index', () => {
  const mountIndex = (props: Partial<FormsIndexProps> = {}) =>
    mount(Index, { props: { ...manager, forms: [record()], ...props }, attachTo: document.body })

  const bodyButton = (label: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
      (button) => button.textContent?.trim() === label,
    )

  it('links to the pages of each form', () => {
    const wrapper = mountIndex()
    const links = wrapper.findAll('a').map((link) => link.attributes('href'))

    expect(links).toEqual([
      formUrls.create(),
      formUrls.show('f 1'),
      formUrls.show('f 1'),
      formUrls.edit('f 1'),
    ])
    expect(wrapper.get('time').text()).toContain('2026')
    wrapper.unmount()
  })

  it('accepts a locale written with an underscore', () => {
    const wrapper = mountIndex({ locale: 'fr_CA' })
    expect(wrapper.get('h1').text()).toBe('Formulaires')
    wrapper.unmount()
  })

  it('hides the management actions from a reader', () => {
    const wrapper = mountIndex(reader)
    expect(wrapper.findAll('a').map((link) => link.attributes('href'))).toEqual([
      formUrls.show('f 1'),
      formUrls.show('f 1'),
    ])
    expect(wrapper.findAll('button')).toHaveLength(0)
    wrapper.unmount()
  })

  it('shows the empty state', () => {
    const wrapper = mountIndex({ forms: [] })
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.text()).toContain('No form yet.')
    wrapper.unmount()
  })

  it('deletes only after confirmation', async () => {
    const { visits, answer } = stubVisits()
    const wrapper = mountIndex()

    await wrapper.get('button[aria-label="Delete Contact"]').trigger('click')
    await flushPromises()
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('“Contact”')
    expect(visits).toHaveLength(0)

    bodyButton('Cancel')?.click()
    await flushPromises()
    expect(document.querySelector('[role="dialog"][data-state="open"]')).toBeNull()
    expect(visits).toHaveLength(0)

    await wrapper.get('button[aria-label="Delete Contact"]').trigger('click')
    await flushPromises()
    bodyButton('Delete')?.click()
    expect(visits).toHaveLength(1)
    expect(visits[0]).toMatchObject({
      url: formUrls.destroy('f 1'),
      options: { method: 'delete' },
    })

    await answer({})
    await flushPromises()
    expect(document.querySelector('[role="dialog"][data-state="open"]')).toBeNull()
    wrapper.unmount()
  })
})

describe('Forms/Edit', () => {
  const mountEdit = (props: Partial<FormsEditProps> = {}) =>
    mount(Edit, {
      props: { ...manager, form: record(), ...props },
      attachTo: document.body,
    })
  type Page = ReturnType<typeof mountEdit>

  const setName = (wrapper: Page, name: string) => wrapper.get('input[name="name"]').setValue(name)
  const save = (wrapper: Page) => wrapper.get('form').trigger('submit')

  it('creates a form from fields added in the real builder', async () => {
    const { visits } = stubVisits()
    const wrapper = mountEdit({ form: null })
    expect(wrapper.get('h1').text()).toBe('New form')

    await setName(wrapper, 'Survey')
    await wrapper.get('.form-builder button[draggable="true"]').trigger('click')
    await flushPromises()
    await save(wrapper)

    expect(visits).toHaveLength(1)
    const { url, options } = visits[0]
    const data = options.data as Record<string, unknown>
    expect([options.method, url]).toEqual(['post', formUrls.store()])
    expect(Object.keys(data).sort()).toEqual(['definition', 'description', 'name'])
    expect(data).toMatchObject({ name: 'Survey', description: null })
    expect(typeof data.definition).toBe('string')
    const definition = JSON.parse(data.definition as string)
    expect(Object.keys(definition)).toEqual(['schema', 'uischema'])
    expect(Object.keys(definition.schema.properties)).toHaveLength(1)
    expect(definition.uischema.elements).toHaveLength(1)
    wrapper.unmount()
  })

  it('updates the created form at the next save of the same instance', async () => {
    const { visits, answer } = stubVisits()
    const wrapper = mountEdit({ form: null })
    await setName(wrapper, 'Survey')
    await save(wrapper)

    const form = record({ id: 'new', version: 1 })
    await wrapper.setProps({ form })
    await answer({ page: { form } })
    await save(wrapper)

    expect(visits[1].url).toBe(formUrls.update('new'))
    expect(visits[1].options).toMatchObject({ method: 'put', data: { version: 1 } })
    wrapper.unmount()
  })

  it('sends the version received after a successful save', async () => {
    const { visits, answer } = stubVisits()
    const wrapper = mountEdit()

    await save(wrapper)
    expect(visits[0].options.data).toEqual({
      name: 'Contact',
      description: null,
      definition: JSON.stringify(DEFINITION),
      version: 3,
    })

    const form = record({ version: 4 })
    await wrapper.setProps({ form })
    await answer({ page: { form } })
    await save(wrapper)
    expect(visits[1].options.data).toMatchObject({ version: 4 })
    wrapper.unmount()
  })

  it('keeps the draft and its version after a conflict', async () => {
    const { visits, answer, isBlocked } = stubVisits()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const wrapper = mountEdit()
    await setName(wrapper, 'Mine')
    await save(wrapper)

    // The redirect brings the latest record along with the error.
    await wrapper.setProps({ form: record({ name: 'Theirs', version: 9 }) })
    await answer({ errors: { version: 'The form changed.' } })
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('The form changed.')
    expect(isBlocked('/elsewhere')).toBe(true)
    await save(wrapper)
    expect(visits[1].options.data).toMatchObject({ name: 'Mine', version: 3 })
    wrapper.unmount()
  })

  it('shows the errors of the fields and of the definition', async () => {
    const { answer } = stubVisits()
    const wrapper = mountEdit()
    await save(wrapper)
    await answer({
      errors: { name: 'Name required.', description: 'Too long.', definition: 'Invalid.' },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Name required.')
    expect(wrapper.text()).toContain('Too long.')
    expect(wrapper.get('[role="alert"]').text()).toContain('Invalid.')
    expect(wrapper.get('input[name="name"]').attributes('aria-invalid')).toBe('true')
    wrapper.unmount()
  })

  it('keeps the builder out of the submitted form', () => {
    const wrapper = mountEdit()
    expect(wrapper.find('form .form-builder').exists()).toBe(false)
    wrapper.unmount()
  })

  it('does not let a reader save', async () => {
    const { visits } = stubVisits()
    const wrapper = mountEdit(reader)
    expect(wrapper.find('button[type="submit"]').exists()).toBe(false)
    await save(wrapper)
    expect(visits).toHaveLength(0)
    wrapper.unmount()
  })

  it('guards unsaved changes, except for the save itself, prefetches and reloads', async () => {
    const { visits, isBlocked, answer, stopListening } = stubVisits()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const unload = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
    const wrapper = mountEdit()

    expect(isBlocked('/elsewhere')).toBe(false)
    expect(unload()).toBe(true)

    await setName(wrapper, 'Renamed')
    expect(isBlocked('/elsewhere')).toBe(true)
    expect(isBlocked('/logout', { method: 'post' })).toBe(true)
    expect(confirm).toHaveBeenCalledWith('Leave without saving your changes?')
    expect(unload()).toBe(false)
    confirm.mockClear()
    expect(isBlocked('/elsewhere', { prefetch: true })).toBe(false)
    expect(isBlocked(window.location.href, { preserveState: true })).toBe(false)
    expect(confirm).not.toHaveBeenCalled()

    confirm.mockReturnValueOnce(true)
    expect(isBlocked('/elsewhere')).toBe(false)
    confirm.mockClear()

    await save(wrapper)
    expect(visits[0].blocked).toBe(false)
    expect(confirm).not.toHaveBeenCalled()

    await answer({ page: { form: record({ version: 4 }) } })
    await flushPromises()
    expect(isBlocked('/elsewhere')).toBe(false)
    expect(unload()).toBe(true)

    await setName(wrapper, 'Again')
    wrapper.unmount()
    expect(stopListening).toHaveBeenCalled()
    expect(unload()).toBe(true)
  })

  it('keeps as unsaved what is typed while the save is running', async () => {
    const { visits, isBlocked, answer } = stubVisits()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const wrapper = mountEdit()
    await setName(wrapper, 'First')
    await save(wrapper)
    await save(wrapper)
    expect(visits).toHaveLength(1)

    await setName(wrapper, 'Second')
    await answer({ page: { form: record({ version: 4 }) } })
    await flushPromises()
    expect(isBlocked('/elsewhere')).toBe(true)
    wrapper.unmount()
  })

  it('does not ask to leave for a builder change that was undone', async () => {
    const { isBlocked } = stubVisits()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const wrapper = mountEdit()

    await wrapper.get('.form-builder button[draggable="true"]').trigger('click')
    await flushPromises()
    expect(isBlocked('/elsewhere')).toBe(true)

    await wrapper.get('button[aria-label="Undo"]').trigger('click')
    await flushPromises()
    expect(isBlocked('/elsewhere')).toBe(false)
    wrapper.unmount()
  })
})

describe('Forms/Show', () => {
  it('renders the form and the entered data', async () => {
    const wrapper = mount(Show, { props: { ...manager, form: record() }, attachTo: document.body })
    await flushPromises()
    expect(wrapper.get('[data-head]').text()).toBe('Contact')
    expect(wrapper.text()).toContain('City')

    await wrapper.get('input').setValue('Lyon')
    await vi.waitFor(() => expect(JSON.parse(wrapper.get('pre').text())).toEqual({ city: 'Lyon' }))
    expect(wrapper.findAll('a').map((link) => link.attributes('href'))).toEqual([
      formUrls.index(),
      formUrls.edit('f 1'),
    ])
    wrapper.unmount()
  })

  it('hides the edit link from a reader', () => {
    const wrapper = mount(Show, { props: { ...reader, form: record() } })
    expect(wrapper.findAll('a')).toHaveLength(1)
    wrapper.unmount()
  })
})
