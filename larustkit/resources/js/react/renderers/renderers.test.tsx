import type { JsonSchema, UISchemaElement } from '@jsonforms/core'
import { JsonForms } from '@jsonforms/react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Editor } from '@tiptap/react'
import { StrictMode, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import {
  addContainerToDefinition,
  addFieldToDefinition,
  createEmptyDefinition,
  createJsonFormsTranslator,
  type FormDefinition,
  PALETTE_CONTAINERS,
  PALETTE_FIELDS,
} from '../../../../../src/builder/neutral'
import { reactRenderers } from '.'

let latest: { data?: unknown; errors?: unknown[] }

// `data` stays the initial one: echoing it back could undo an edit made in the meantime.
const Form = ({
  definition,
  initial,
  readonly,
}: {
  definition: FormDefinition
  initial: unknown
  readonly?: boolean
}) => {
  const [i18n] = useState(() => ({
    locale: 'fr',
    translate: createJsonFormsTranslator({ locale: 'fr' }),
  }))
  return (
    <StrictMode>
      <JsonForms
        {...definition}
        data={initial}
        readonly={readonly}
        renderers={reactRenderers}
        i18n={i18n}
        onChange={(state) => {
          latest = state
        }}
      />
    </StrictMode>
  )
}

const mount = (definition: FormDefinition, initial: unknown = {}, readonly = false) => {
  latest = { data: initial, errors: [] }
  return render(<Form definition={definition} initial={initial} readonly={readonly} />)
}

/** Form with the single property `value`. */
const field = (
  schema: object,
  options?: object,
  { required = false, ...element }: Record<string, unknown> = {},
): FormDefinition => ({
  schema: {
    type: 'object',
    properties: { value: { title: 'Champ', ...schema } },
    ...(required ? { required: ['value'] } : {}),
  } as JsonSchema,
  uischema: {
    type: 'Control',
    scope: '#/properties/value',
    options,
    ...element,
  } as UISchemaElement,
})

const palette = (key: string): FormDefinition => {
  const added = addFieldToDefinition(createEmptyDefinition(), key, [], 0)
  if (!added) throw new Error(key)
  return added.definition
}

/** Waits for the debounced change event of JSON Forms. */
const expectData = (expected: unknown) => waitFor(() => expect(latest.data).toEqual(expected))

const change = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } })

const editor = async () => screen.findByRole('textbox', { name: 'Texte riche' })

/** For each palette entry: how to fill it, and what it must write. */
const FILL: Record<string, [fill: () => unknown, expected: unknown]> = {
  text: [() => change(screen.getByRole('textbox'), 'Ada'), 'Ada'],
  textarea: [() => change(screen.getByRole('textbox'), 'a\nb'), 'a\nb'],
  wysiwyg: [
    async () => {
      const node = (await editor()) as HTMLElement & { editor: Editor }
      act(() => {
        node.editor.commands.setContent('<p>Bonjour</p>', { emitUpdate: true })
      })
    },
    expect.objectContaining({ type: 'doc' }),
  ],
  password: [
    () => change(document.querySelector('input[type=password]') as HTMLElement, 's3cret'),
    's3cret',
  ],
  number: [() => change(screen.getByRole('spinbutton'), '1.5'), 1.5],
  integer: [() => change(screen.getByRole('spinbutton'), '0'), 0],
  slider: [() => change(screen.getByRole('slider'), '70'), 70],
  pin: [() => change(screen.getByRole('textbox'), '12a34 56'), '123456'],
  color: [
    () => change(document.querySelector('input[type=color]') as HTMLElement, '#ff8000'),
    '#FF8000',
  ],
  file: [
    () =>
      userEvent.upload(
        document.querySelector('input[type=file]') as HTMLElement,
        new File(['hi'], 'é t.txt', { type: 'text/plain' }),
      ),
    'data:text/plain;name=%C3%A9%20t.txt;base64,aGk=',
  ],
  rating: [() => fireEvent.click(screen.getByRole('radio', { name: '3 / 5' })), 3],
  boolean: [() => fireEvent.click(screen.getByRole('checkbox')), true],
  enum: [() => userEvent.selectOptions(screen.getByRole('combobox'), 'Option B'), 'Option B'],
  select: [() => userEvent.selectOptions(screen.getByRole('combobox'), 'Option A'), 'Option A'],
  radio: [() => fireEvent.click(screen.getByRole('radio', { name: 'Option B' })), 'Option B'],
  tags: [() => userEvent.type(screen.getByRole('textbox'), 'a,b{Enter}a{Enter}'), ['a', 'b']],
  'multi-enum': [
    async () => {
      await userEvent.click(screen.getByRole('checkbox', { name: 'Option C' }))
      await userEvent.click(screen.getByRole('checkbox', { name: 'Option A' }))
    },
    ['Option C', 'Option A'],
  ],
  date: [
    () => change(document.querySelector('input[type=date]') as HTMLElement, '2026-02-03'),
    '2026-02-03',
  ],
  datetime: [
    () =>
      change(
        document.querySelector('input[type=datetime-local]') as HTMLElement,
        '2026-02-03T04:05',
      ),
    expect.stringMatching(/^2026-02-03T04:05:00[+-]\d{2}:\d{2}$/),
  ],
  time: [
    () => change(document.querySelector('input[type=time]') as HTMLElement, '04:05'),
    '04:05:00',
  ],
  calendar: [
    () => fireEvent.click(document.querySelector('[data-day$="-15"]') as HTMLElement),
    expect.stringMatching(/^\d{4}-\d{2}-15$/),
  ],
  'date-range': [
    async () => {
      const days = () => document.querySelectorAll('[data-day$="-15"], [data-day$="-10"]')
      fireEvent.click(days()[1])
      await waitFor(() => expect(latest.data).not.toEqual({}))
      fireEvent.click(days()[0])
    },
    { start: expect.stringMatching(/-10$/), end: expect.stringMatching(/-15$/) },
  ],
  array: [
    async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
      change(await screen.findByRole('textbox'), 'un')
    },
    [{ label: 'un' }],
  ],
  'list-with-detail': [
    async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
      change((await screen.findAllByRole('textbox'))[1], 'note')
    },
    [{ notes: 'note' }],
  ],
  object: [() => change(screen.getByRole('textbox'), 'x'), { champ: 'x' }],
}

describe('palette', () => {
  it.each(PALETTE_FIELDS.map(({ key }) => key))('%s writes its value', async (key) => {
    const definition = palette(key)
    const name = Object.keys(definition.schema.properties ?? {})[0]
    mount(definition)
    expect(screen.queryByRole('note')).toBeNull()

    const [fill, expected] = FILL[key]
    await fill()
    await expectData({ [name]: expected })
    expect(latest.errors).toEqual([])
  })

  it.each(PALETTE_CONTAINERS.map(({ key }) => key))('%s renders with a field inside', (key) => {
    const container = addContainerToDefinition(createEmptyDefinition(), key, [], 0)
    if (!container) throw new Error(key)
    const parent = key === 'Categorization' ? [0, 0] : [0]
    const definition =
      key === 'Label'
        ? container.definition
        : addFieldToDefinition(container.definition, 'text', parent, 0)?.definition
    mount(definition as FormDefinition)

    expect(screen.queryByRole('note')).toBeNull()
    if (key === 'Label') screen.getByRole('heading', { name: 'Titre de section', level: 3 })
    else screen.getByRole('textbox')
  })
})

describe('controls', () => {
  it('ties the label, the help and the translated errors to the input', async () => {
    mount(field({ type: 'string', description: 'Aide' }, undefined, { required: true }))
    const input = screen.getByLabelText(/Champ/)

    expect(input.getAttribute('aria-required')).toBe('true')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    const described = (input.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
    expect(described[0]).toBe('Aide')
    expect(described[1]).not.toMatch(/required property/)

    change(input, 'x')
    await waitFor(() => expect(input.getAttribute('aria-invalid')).toBeNull())
    change(input, '')
    await expectData({})
  })

  it('hides errors until touched when asked', async () => {
    mount(field({ type: 'string' }, { enableFilterErrorsBeforeTouch: true }, { required: true }))
    const input = screen.getByRole('textbox')
    expect(input.getAttribute('aria-invalid')).toBeNull()
    fireEvent.blur(input)
    await waitFor(() => expect(input.getAttribute('aria-invalid')).toBe('true'))
  })

  it.each(PALETTE_FIELDS.map(({ key }) => key))(
    '%s cannot be edited when read-only',
    async (key) => {
      const definition = palette(key)
      mount(definition, {}, true)
      if (key === 'wysiwyg') {
        expect((await editor()).getAttribute('contenteditable')).toBe('false')
        return
      }
      for (const element of document.querySelectorAll<HTMLInputElement>(
        'input, textarea, select',
      )) {
        expect(element.disabled || element.readOnly).toBe(true)
      }
      const add = screen.queryByRole<HTMLButtonElement>('button', { name: 'Ajouter' })
      if (add) expect(add.disabled).toBe(true)
    },
  )

  it('applies rules and clears what they hide', async () => {
    const definition: FormDefinition = {
      schema: {
        type: 'object',
        properties: { on: { type: 'boolean' }, a: { type: 'string' }, b: { type: 'string' } },
      },
      uischema: {
        type: 'VerticalLayout',
        elements: ['on', 'a', 'b'].map((name) => ({
          type: 'Control',
          scope: `#/properties/${name}`,
          ...(name !== 'on' && {
            options: name === 'b' ? { clearOnHide: false } : undefined,
            rule: {
              effect: 'SHOW',
              condition: { scope: '#/properties/on', schema: { const: true } },
            },
          }),
        })),
      } as UISchemaElement,
    }
    mount(definition, { on: true, a: 'x', b: 'y' })
    expect(screen.getAllByRole('textbox')).toHaveLength(2)
    fireEvent.click(screen.getByRole('checkbox'))
    await expectData({ on: false, b: 'y' })
    expect(screen.queryAllByRole('textbox')).toHaveLength(0)
  })

  it('labels and writes oneOf enums of any type', async () => {
    const schema = {
      oneOf: [
        { const: 1, title: 'Un' },
        { const: 2, title: 'Deux' },
      ],
    }
    const { unmount } = mount(field({ type: 'integer', ...schema }))
    await userEvent.selectOptions(screen.getByRole('combobox'), 'Deux')
    await expectData({ value: 2 })
    await userEvent.selectOptions(screen.getByRole('combobox'), '')
    await expectData({})
    unmount()

    mount(field({ type: 'integer', ...schema }, { format: 'radio' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Un' }))
    await expectData({ value: 1 })
  })

  it('limits and counts the characters with restrict', () => {
    mount(field({ type: 'string', maxLength: 5 }, { restrict: true }), { value: 'abc' })
    expect((screen.getByRole('textbox') as HTMLInputElement).maxLength).toBe(5)
    screen.getByText('3 / 5')
  })

  it('removes a rating picked again, unless required', async () => {
    const schema = { type: 'integer', minimum: 1, maximum: 5 }
    mount(field(schema, { format: 'rating' }), { value: 2 })
    fireEvent.click(screen.getByRole('radio', { name: '2 / 5' }))
    await expectData({})
  })

  it('empties lists of choices to undefined', async () => {
    mount(field({ type: 'array', items: { type: 'string', enum: ['a'] } }), { value: ['a'] })
    fireEvent.click(screen.getByRole('checkbox', { name: 'a' }))
    await expectData({})
  })

  it('keeps an empty list when the choices are required', async () => {
    mount(
      field({ type: 'array', items: { type: 'string', enum: ['a'] } }, undefined, {
        required: true,
      }),
      { value: ['a'] },
    )
    fireEvent.click(screen.getByRole('checkbox', { name: 'a' }))
    await expectData({ value: [] })
    expect(latest.errors).toEqual([])
  })

  it('offers the suggestions of a list of values', async () => {
    mount(field({ type: 'array', items: { type: 'string' } }, { suggestion: ['x', 'y'] }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'y' }))
    await expectData({ value: ['y'] })
    expect(screen.queryByRole('button', { name: 'Ajouter' })).toBeNull()
  })

  it('takes a color typed with spaces', async () => {
    mount(field({ type: 'string', format: 'color' }, { colorFormat: 'rgb' }))
    await userEvent.type(screen.getByRole('textbox'), 'rgb(255 0 0)')
    await expectData({ value: 'rgb(255 0 0)' })
  })

  it('shows an element it does not know', () => {
    mount({ schema: {}, uischema: { type: 'Mystery' } })
    expect(screen.getByRole('note').textContent).toContain('Mystery')
  })

  it('writes HTML and says that Markdown is not edited as rich text', async () => {
    const { unmount } = mount(field({ type: 'string', title: 'Texte riche' }, { wysiwyg: true }), {
      value: '<p>Un</p>',
    })
    const node = (await editor()) as HTMLElement & { editor: Editor }
    expect(node.textContent).toBe('Un')
    act(() => node.editor.commands.setContent('<p>Deux</p>', { emitUpdate: true }))
    await expectData({ value: '<p>Deux</p>' })
    act(() => node.editor.commands.clearContent(true))
    await expectData({})
    unmount()

    mount(field({ type: 'string' }, { wysiwyg: true, contentType: 'markdown' }))
    screen.getByText(/Markdown n’est pas disponible/)
    change(screen.getByRole('textbox'), '# T')
    await expectData({ value: '# T' })
  })

  const paragraph = (attrs?: object) => ({
    type: 'paragraph',
    ...(attrs && { attrs }),
    content: [{ type: 'text', text: 'hi' }],
  })
  const richText = (value: unknown) =>
    mount(
      field(
        { type: typeof value === 'string' ? 'string' : 'object', title: 'Texte riche' },
        { wysiwyg: true },
      ),
      { value },
    )

  it('keeps the alignment written by the Vue editor', async () => {
    const append = async () => {
      const node = (await editor()) as HTMLElement & { editor: Editor }
      act(() => {
        node.editor.commands.insertContentAt(node.editor.state.doc.content.size, '<p>more</p>')
      })
    }
    const { unmount } = richText('<p style="text-align: center">hi</p>')
    await append()
    await expectData({ value: '<p style="text-align: center;">hi</p><p>more</p>' })
    unmount()

    richText({ type: 'doc', content: [paragraph({ textAlign: 'center' })] })
    await append()
    await waitFor(() =>
      expect(latest.data).toMatchObject({
        value: { content: [paragraph({ textAlign: 'center' }), { type: 'paragraph' }] },
      }),
    )
  })

  it.each([
    '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>hi</p></li></ul>',
    '<p style="text-align: center; color: red">hi</p>',
    '<p style="text-align: start">hi</p>',
    '<p data-type="note">hi</p>',
    { type: 'doc', content: { type: 'paragraph' } },
    { type: 'doc', content: [paragraph({ textAlign: null, indent: 2 })] },
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'hi', marks: [{ type: 'bold', attrs: { weight: 900 } }] },
          ],
        },
      ],
    },
  ])('does not edit content whose attributes it would lose: %j', async (value) => {
    richText(value)
    await screen.findByRole('note')
    await expectData({ value })
  })

  it.each([
    '<h2>T</h2><p><a target="_blank" rel="noopener" class="link" href="https://example.com">a</a></p>',
    '<ol start="3"><li><p>hi</p></li></ol><pre><code class="language-js">x</code></pre>',
    '<p>a</p><hr><p class="">b</p>',
    { type: 'doc', content: [paragraph({ textAlign: null, color: null })] },
  ])('edits ordinary content: %j', async (value) => {
    richText(value)
    await editor()
    expect(screen.queryByRole('note')).toBeNull()
  })

  it('checks the content given after the first one', async () => {
    const definition = field({ type: 'string', title: 'Texte riche' }, { wysiwyg: true })
    const { rerender } = mount(definition, { value: '<p>hi</p>' })
    await editor()
    rerender(<Form definition={definition} initial={{ value: '<p data-x="1">hi</p>' }} />)
    await screen.findByRole('note')
    rerender(<Form definition={definition} initial={{ value: '<p>back</p>' }} />)
    expect((await editor()).textContent).toBe('back')
  })

  it('keeps rich content it cannot read', async () => {
    const value = { type: 'doc', content: [{ type: 'alien' }] }
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    mount(field({ type: 'object' }, { wysiwyg: true, contentType: 'json' }), { value })
    await screen.findByRole('note')
    await expectData({ value })
  })
})

describe('dates', () => {
  it('keeps the stored offset, and naive values naive', async () => {
    const { unmount } = mount(field({ type: 'string', format: 'date-time' }), {
      value: '2026-02-03T04:05:06Z',
    })
    const input = () => document.querySelector('input[type=datetime-local]') as HTMLInputElement
    expect(input().value).toMatch(/^2026-02-03T04:05:06/)
    screen.getByText('UTC')
    change(input(), '2026-02-03T05:00')
    await expectData({ value: '2026-02-03T05:00:00Z' })
    unmount()

    mount(field({ type: 'string', format: 'date-time' }), { value: '2026-02-03T04:05:06' })
    change(input(), '2026-02-03T05:00')
    await expectData({ value: '2026-02-03T05:00:00' })
  })

  it.each(['Z', ''])('keeps the offset "%s" while a segment is cleared', async (offset) => {
    mount(field({ type: 'string', format: 'date-time' }), {
      value: `2026-02-03T04:05:06${offset}`,
    })
    const input = document.querySelector('input[type=datetime-local]') as HTMLInputElement
    change(input, '')
    await expectData({})
    change(input, '2026-02-04T04:05:06')
    await expectData({ value: `2026-02-04T04:05:06${offset}` })
  })

  it('refuses excluded days', async () => {
    mount(field({ type: 'string', format: 'date' }, { disabledDates: ['2026-02-03'] }))
    const input = document.querySelector('input[type=date]') as HTMLInputElement
    change(input, '2026-02-03')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    change(input, '2026-02-04')
    await expectData({ value: '2026-02-04' })
  })

  it('accepts the month and the year of a full-day bound', async () => {
    // Without `format` in the schema: a month is not a valid `date` for JSON Schema.
    const date = { type: 'string' }
    const { unmount } = mount(
      field(date, { format: 'date', pattern: 'YYYY-MM', minDate: '2024-05-10' }),
    )
    const month = document.querySelector('input[type=month]') as HTMLInputElement
    change(month, '2024-05')
    await expectData({ value: '2024-05' })
    expect(month.getAttribute('aria-invalid')).not.toBe('true')
    unmount()

    mount(
      field(date, {
        format: 'date',
        pattern: 'YYYY',
        minDate: '2020-01-01',
        disabledYears: [2022],
      }),
    )
    const year = screen.getByRole<HTMLInputElement>('spinbutton')
    expect(year.min).toBe('2020')
    for (const refused of ['2019', '2022']) {
      change(year, refused)
      expect(year.getAttribute('aria-invalid')).toBe('true')
    }
    // Still being typed.
    change(year, '201')
    expect(year.getAttribute('aria-invalid')).not.toBe('true')
    change(year, '2020')
    await expectData({ value: '2020' })
  })

  it('writes custom patterns', async () => {
    mount(field({ type: 'string', format: 'date' }, { pattern: 'DD/MM/YYYY' }), {
      value: '03/02/2026',
    })
    const input = document.querySelector('input[type=date]') as HTMLInputElement
    expect(input.value).toBe('2026-02-03')
    change(input, '2026-12-31')
    await expectData({ value: '31/12/2026' })
  })

  it('moves in the calendar with the keyboard', async () => {
    mount(
      field({ type: 'string', format: 'date' }, { format: 'calendar', maxDate: '2026-03-02' }),
      {
        value: '2026-02-28',
      },
    )
    const day = document.querySelector('[data-day="2026-02-28"]') as HTMLElement
    expect(day.getAttribute('aria-pressed')).toBe('true')
    day.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect((document.activeElement as HTMLElement).dataset.day).toBe('2026-03-01')
    await userEvent.keyboard('{Enter}')
    await expectData({ value: '2026-03-01' })
    fireEvent.click(document.querySelector('[data-day="2026-03-03"]') as HTMLElement)
    fireEvent.click(screen.getByRole('button', { name: /Effacer/ }))
    await expectData({})
  })
})

describe('lists', () => {
  const list = field(
    { type: 'array', items: { type: 'object', properties: { name: { type: 'string' } } } },
    { showSortButtons: true, elementLabelProp: 'name' },
  )

  it.each(['Control', 'ListWithDetail'])('%s moves and removes items', async (type) => {
    mount(
      { ...list, uischema: { ...list.uischema, type } },
      {
        value: [{ name: 'a' }, { name: 'b' }, { name: 'c' }],
      },
    )
    const down = () => screen.getAllByRole('button', { name: /^Descendre/ })
    fireEvent.click(down()[0])
    await expectData({ value: [{ name: 'b' }, { name: 'a' }, { name: 'c' }] })

    fireEvent.click(screen.getAllByRole('button', { name: /^Supprimer/ })[1])
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('« a »')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))
    await expectData({ value: [{ name: 'b' }, { name: 'c' }] })
  })

  it('edits lists of plain values and respects their bounds', async () => {
    mount(field({ type: 'array', minItems: 1, maxItems: 2, items: { type: 'number' } }), {
      value: [1],
    })
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /^Supprimer/ }).disabled).toBe(
      true,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
    await waitFor(() => expect(screen.getAllByRole('spinbutton')).toHaveLength(2))
    change(screen.getByRole('spinbutton', { name: 'Élément 2' }), '7')
    await expectData({ value: [1, 7] })
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Ajouter' }).disabled).toBe(true)
  })
})

describe('combinators and objects', () => {
  it('switches between variants', async () => {
    mount(
      field({
        oneOf: [
          { title: 'Mail', type: 'object', properties: { mail: { type: 'string' } } },
          { title: 'Tél', type: 'object', properties: { phone: { type: 'string' } } },
        ],
      }),
    )
    await userEvent.selectOptions(screen.getByRole('combobox'), 'Tél')
    change(await screen.findByRole('textbox'), '06')
    await expectData({ value: { phone: '06' } })
  })

  it('edits a list whose items refer to variants, recursively', async () => {
    const node = {
      oneOf: [
        { title: 'Feuille', type: 'object', properties: { name: { type: 'string' } } },
        {
          title: 'Branche',
          type: 'object',
          properties: { nodes: { type: 'array', items: { $ref: '#/definitions/node' } } },
        },
      ],
    }
    const definition = field({ type: 'array', items: { $ref: '#/definitions/node' } })
    mount({ ...definition, schema: { ...definition.schema, definitions: { node } } as object })
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
    change(await screen.findByRole('textbox'), 'a')
    await expectData({ value: [{ name: 'a' }] })
    await userEvent.selectOptions(screen.getByRole('combobox'), 'Branche')
    const confirm = screen.queryByRole('dialog')
    if (confirm) await userEvent.click(within(confirm).getAllByRole('button')[1])
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Ajouter' })).toHaveLength(2))
  })

  it('picks a renderer when a reference is broken', () => {
    const { schema, uischema } = field({ type: 'array', items: { $ref: '#/definitions/missing' } })
    const context = { rootSchema: schema, config: {} }
    for (const { tester } of reactRenderers) {
      expect(() => tester(uischema, schema, context)).not.toThrow()
    }
  })

  it('shows the properties the schema does not declare', () => {
    mount(field({ type: 'object', properties: { a: { type: 'string' } } }), {
      value: { a: '1', extra: 42 },
    })
    screen.getByText('extra')
    screen.getByText('42')
  })

  it('walks through a stepper', async () => {
    const { schema } = createEmptyDefinition()
    const root = PALETTE_CONTAINERS.find(({ key }) => key === 'Categorization')?.create()
    mount({ schema, uischema: { ...(root as UISchemaElement), options: { variant: 'stepper' } } })
    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }))
    expect(screen.getByRole('button', { name: /^2\./ }).getAttribute('aria-current')).toBe('step')
  })
})
