import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps, StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PAGE_NAMES } from '../../shared/contract'
import { pages } from '..'
import { record } from '../test/fixtures'
import Edit from './Forms/Edit'
import Index from './Forms/Index'
import Show from './Forms/Show'

type Callback = (argument: unknown) => void
interface Visit {
  method: string
  url: string
  data: Record<string, unknown>
  options: Record<'onSuccess' | 'onError' | 'onStart' | 'onFinish', Callback>
}

const inertia = vi.hoisted(() => ({
  visits: [] as unknown[],
  listeners: new Set<(event: unknown) => unknown>(),
  asked: [] as unknown[],
}))

// The form helper is the real one; only what reaches the network is replaced.
vi.mock('@inertiajs/react', async (importOriginal) => {
  const original = await importOriginal<typeof import('@inertiajs/react')>()
  const fire = (visit: object) =>
    [...inertia.listeners].map((listener) => listener({ detail: { visit } }))
  const send = (method: string) => (url: string, data: unknown, options: unknown) => {
    inertia.asked.push(...fire({ url: new URL(url, location.href), method }))
    inertia.visits.push({ method, url, data, options })
  }
  Object.assign(original.router, {
    on: (_: string, listener: (event: unknown) => unknown) => {
      inertia.listeners.add(listener)
      return () => inertia.listeners.delete(listener)
    },
    post: send('post'),
    put: send('put'),
    delete: (url: string, options: unknown) => send('delete')(url, undefined, options),
  })
  return {
    ...original,
    Head: ({ title }: { title: string }) => <title>{title}</title>,
    Link: ({ href, ...props }: ComponentProps<'a'>) => <a href={href} {...props} />,
  }
})

const visit = () => inertia.visits.at(-1) as Visit
const settle = (callback: 'onSuccess' | 'onError', argument: unknown) =>
  act(async () => {
    await visit().options[callback](argument)
    visit().options.onFinish(undefined)
  })
const leave = (changes: object = {}) =>
  [...inertia.listeners].map((listener) =>
    listener({ detail: { visit: { url: new URL('/other', location.href), ...changes } } }),
  )

const can = { manage: true }
const cannot = { manage: false }
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }))
const rename = (value: string) =>
  fireEvent.change(screen.getByLabelText('Name'), { target: { value } })

beforeEach(() => {
  inertia.visits.length = 0
  inertia.asked.length = 0
  inertia.listeners.clear()
  vi.restoreAllMocks()
})

it('exports every page of the contract', async () => {
  expect(Object.keys(pages)).toEqual(
    PAGE_NAMES.map((name) => `plugins/jsonforms-builder/pages/${name}.tsx`),
  )
  for (const load of Object.values(pages)) expect((await load()).default).toBeTypeOf('function')
})

describe('Index', () => {
  it('lists forms and deletes after confirmation', async () => {
    render(<Index forms={[record()]} can={can} locale="en" />)
    expect(screen.getByRole('link', { name: 'Contact' }).getAttribute('href')).toBe(
      `/plugins/jsonforms-builder/forms/${record().id}`,
    )
    await userEvent.click(screen.getByRole('button', { name: /^Delete/ }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('“Contact”')
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(inertia.visits).toEqual([])

    await userEvent.click(screen.getByRole('button', { name: /^Delete/ }))
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }),
    )
    expect(visit()).toMatchObject({
      method: 'delete',
      url: `/plugins/jsonforms-builder/forms/${record().id}`,
    })
  })

  it('hides management without the permission', () => {
    render(<Index forms={[record()]} can={cannot} locale="en" />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })

  it('says when there is nothing', () => {
    render(<Index forms={[]} can={cannot} locale="fr" />)
    screen.getByText('Aucun formulaire.')
  })
})

describe('Edit', () => {
  const edit = (form = record() as ReturnType<typeof record> | null, abilities = can) => (
    <StrictMode>
      <Edit form={form} can={abilities} locale="en" />
    </StrictMode>
  )

  it('creates', async () => {
    render(edit(null))
    rename('Survey')
    await userEvent.click(screen.getByRole('button', { name: 'Text' }))
    await save()

    expect(visit()).toMatchObject({ method: 'post', url: '/plugins/jsonforms-builder/forms' })
    const { definition, ...data } = visit().data
    expect(data).toEqual({ name: 'Survey', description: null })
    expect(Object.keys(JSON.parse(definition as string).schema.properties)).toEqual(['text'])
  })

  it('goes on with the created form, and what was typed meanwhile', async () => {
    const { rerender } = render(edit(null))
    rename('First')
    await save()
    // Otherwise Inertia mounts the page again from the saved record.
    expect(visit().options).toMatchObject({ preserveState: true })
    rename('First, typed while creating')
    await userEvent.click(screen.getByRole('button', { name: 'Text' }))

    const saved = record({ name: 'First', version: 1 })
    rerender(edit(saved))
    await settle('onSuccess', { props: { form: saved } })
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe(
      'First, typed while creating',
    )
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    expect(leave()).toEqual([false])
    await save()
    expect(visit()).toMatchObject({
      method: 'put',
      url: `/plugins/jsonforms-builder/forms/${saved.id}`,
      data: { name: 'First, typed while creating', version: 1 },
    })
    expect(visit().data.definition).toContain('"text"')
  })

  it('sends the version it received after the previous save', async () => {
    const { rerender } = render(edit())
    rename('A')
    await save()
    expect(visit()).toMatchObject({
      method: 'put',
      url: `/plugins/jsonforms-builder/forms/${record().id}`,
      data: { name: 'A', version: 3, definition: record().definition },
    })

    const saved = record({ name: 'A', version: 4 })
    rerender(edit(saved))
    await settle('onSuccess', { props: { form: saved } })
    rename('B')
    await save()
    expect(visit().data).toMatchObject({ name: 'B', version: 4 })
  })

  it('shows a conflict and does not adopt the version of the other edit', async () => {
    const { rerender } = render(edit())
    rename('Mine')
    await save()
    // The error comes back with the current props of the page.
    rerender(edit(record({ name: 'Theirs', version: 9 })))
    await settle('onError', { version: 'Changed meanwhile', name: 'Too short' })

    expect(screen.getByRole('alert').textContent).toBe('Changed meanwhile')
    const name = screen.getByLabelText<HTMLInputElement>('Name')
    expect(name.value).toBe('Mine')
    expect(name.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(name.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'Too short',
    )
    await save()
    expect(visit().data).toMatchObject({ version: 3 })
  })

  it('guards unsaved changes, except the save itself', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(edit())
    expect(leave()).toEqual([])
    const unload = () => {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(unload()).toBe(false)

    rename('Changed')
    expect(leave()).toEqual([false])
    expect(leave({ prefetch: true })).toEqual([undefined])
    expect(leave({ preserveState: true, url: new URL(location.href) })).toEqual([undefined])
    expect(unload()).toBe(true)
    expect(confirm).toHaveBeenCalledTimes(1)

    await save()
    expect(inertia.asked).toEqual([undefined])
    expect(confirm).toHaveBeenCalledTimes(1)

    // Typed while the save was running: still unsaved.
    rename('Changed again')
    await settle('onSuccess', { props: { form: record({ name: 'Changed', version: 4 }) } })
    expect(leave()).toEqual([false])
    rename('Changed')
    await waitFor(() => expect(leave()).toEqual([]))
  })

  it('cannot save without the permission', () => {
    render(edit(record(), cannot))
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })
})

describe('Show', () => {
  it('fills the form and shows the data', async () => {
    render(<Show form={record({ description: 'Help' })} can={cannot} locale="en" />)
    screen.getByText('Help')
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Lyon' } })
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Entered data' }).textContent).toContain('"Lyon"'),
    )
    expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull()
  })
})
