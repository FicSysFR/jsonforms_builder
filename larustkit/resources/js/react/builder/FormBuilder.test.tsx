import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addContainerToDefinition,
  addFieldToDefinition,
  createEmptyDefinition,
  DRAG_MIME,
  type DragPayload,
  type FormDefinition,
  PALETTE_FIELDS,
  readFormDraft,
} from '../../../../../src/builder/neutral'
import { FormBuilder, type FormBuilderProps } from './FormBuilder'

const onChange = vi.fn<(definition: FormDefinition) => void>()
const last = () => onChange.mock.lastCall?.[0] as FormDefinition
const elements = (definition = last()) =>
  (
    definition.uischema as unknown as {
      elements: { type: string; scope?: string; elements?: [] }[]
    }
  ).elements

const mount = (props: FormBuilderProps = {}) =>
  render(
    <StrictMode>
      <FormBuilder onChange={onChange} {...props} />
    </StrictMode>,
  )

const withFields = (...keys: string[]) =>
  keys.reduce((definition, key) => {
    const index = elements(definition).length
    return addFieldToDefinition(definition, key, [], index)?.definition ?? definition
  }, createEmptyDefinition())

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name })
const node = (path: string) =>
  within(document.querySelector(`[data-node="${path}"]`) as HTMLElement).getAllByRole('button')[0]
const property = (name: string) =>
  last().schema.properties?.[name] as Record<string, unknown> | undefined

const drop = (zone: string, payload: DragPayload) =>
  fireEvent.drop(document.querySelector(`[data-drop="${zone}"]`) as HTMLElement, {
    dataTransfer: {
      getData: (type: string) => (type === DRAG_MIME ? JSON.stringify(payload) : ''),
    },
  })

beforeEach(() => {
  onChange.mockClear()
  localStorage.clear()
})

describe('edits', () => {
  it('adds a field by click, selects it and emits once', async () => {
    mount()
    await userEvent.click(button('Texte'))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(elements()).toEqual([{ type: 'Control', scope: '#/properties/texte' }])
    expect(node('0').getAttribute('aria-pressed')).toBe('true')

    fireEvent.change(screen.getByLabelText('Libellé'), { target: { value: 'Prénom' } })
    expect(property('texte')?.title).toBe('Prénom')
    fireEvent.click(screen.getByLabelText('Champ obligatoire'))
    expect(last().schema.required).toEqual(['texte'])
  })

  it('undoes and redoes', async () => {
    mount()
    expect(button('Précédent').disabled).toBe(true)
    await userEvent.click(button('Texte'))
    const added = last()
    await userEvent.click(button('Précédent'))
    expect(elements()).toEqual([])
    await userEvent.click(button('Suivant'))
    expect(last()).toEqual(added)
    expect(button('Suivant').disabled).toBe(true)
  })

  it('shifts an element, and the selection with it', async () => {
    mount({ value: withFields('text', 'number') })
    await userEvent.click(node('0'))
    await userEvent.click(screen.getAllByRole('button', { name: /^Descendre/ })[0])
    expect(elements().map(({ scope }) => scope)).toEqual([
      '#/properties/nombre',
      '#/properties/texte',
    ])
    expect(node('1').getAttribute('aria-pressed')).toBe('true')
    expect(
      screen.getAllByRole<HTMLButtonElement>('button', { name: /^Descendre/ })[1].disabled,
    ).toBe(true)
  })

  it('removes after confirmation only', async () => {
    mount({ value: withFields('text', 'number') })
    await userEvent.click(node('1'))
    await userEvent.click(screen.getAllByRole('button', { name: /^Supprimer/ })[0])
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Annuler' }),
    )
    expect(onChange).not.toHaveBeenCalled()

    await userEvent.click(screen.getAllByRole('button', { name: /^Supprimer/ })[0])
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }),
    )
    expect(Object.keys(last().schema.properties ?? {})).toEqual(['nombre'])
    expect(node('0').getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('drops before, after and inside', () => {
    const group = addContainerToDefinition(withFields('text'), 'Group', [], 1)?.definition
    mount({ value: group })

    drop('0', { kind: 'field', key: 'date' })
    expect(elements().map(({ type }) => type)).toEqual(['Control', 'Control', 'Group'])
    drop('2.0', { kind: 'move', path: [0] })
    expect(elements().map(({ type }) => type)).toEqual(['Control', 'Group'])
    expect(elements()[1].elements).toHaveLength(1)
    drop('2', { kind: 'container', key: 'Label' })
    expect(elements().map(({ type }) => type)).toEqual(['Control', 'Group', 'Label'])

    const calls = onChange.mock.calls.length
    drop('1.0', { kind: 'move', path: [1] })
    fireEvent.drop(document.querySelector('[data-drop="0"]') as HTMLElement, {
      dataTransfer: { getData: () => '' },
    })
    expect(onChange).toHaveBeenCalledTimes(calls)
  })

  it('writes the drag payload', () => {
    mount()
    const setData = vi.fn()
    fireEvent.dragStart(button('Texte'), { dataTransfer: { setData } })
    expect(setData).toHaveBeenCalledWith(DRAG_MIME, '{"kind":"field","key":"text"}')
  })

  it('moves the property when its path is confirmed', async () => {
    mount({ value: withFields('text') })
    await userEvent.click(node('0'))
    const path = screen.getByLabelText('Chemin')
    await userEvent.clear(path)
    await userEvent.type(path, 'adresse/rue')
    expect(onChange).not.toHaveBeenCalled()
    await userEvent.keyboard('{Enter}')
    expect(elements()[0].scope).toBe('#/properties/adresse/properties/rue')
  })
})

describe('inspector', () => {
  const DATE = [
    'Pattern dayjs',
    'Locale',
    'Nombre de mois',
    'Numéros de semaine',
    'Date min',
    'Date max',
    'Jours exclus',
    'Jours de semaine exclus',
  ]
  const BOUNDS = ['Minimum', 'Maximum']
  const PLACEHOLDER = 'Texte indicatif'

  /** Options of each kind besides the common ones, as in `BuilderInspector.vue`. */
  const OPTIONS: Record<string, string[]> = {
    text: [PLACEHOLDER, 'Longueur maximale', 'Compteur maxLength (restrict)'],
    textarea: [PLACEHOLDER, 'Longueur maximale', 'Lignes min', 'Lignes max'],
    wysiwyg: ['Format stocké'],
    password: [PLACEHOLDER, 'Longueur maximale', 'Compteur maxLength (restrict)'],
    number: [PLACEHOLDER, ...BOUNDS, 'Pas (step)'],
    integer: [PLACEHOLDER, ...BOUNDS, 'Pas (step)'],
    slider: [...BOUNDS, 'Pas (multipleOf)'],
    pin: [
      PLACEHOLDER,
      'Longueur maximale',
      'Nombre de cellules',
      'Type de saisie',
      'Masquer les caractères',
      'Autocomplete OTP SMS',
    ],
    color: [PLACEHOLDER, 'Effaçable (clearable)', 'Format de sortie', 'Afficher le champ texte'],
    file: [
      PLACEHOLDER,
      'Types acceptés (accept)',
      'Titre zone de dépôt',
      'Sous-texte zone de dépôt',
      'Layout',
    ],
    rating: [
      ...BOUNDS,
      'Effaçable (clearable)',
      "Nombre d'icônes",
      'Icône remplie',
      'Icône vide',
      'Masquer la valeur numérique',
    ],
    boolean: ['Interrupteur (toggle → USwitch)'],
    enum: [PLACEHOLDER, 'Options', 'Présentation'],
    radio: [PLACEHOLDER, 'Options', 'Présentation', 'Orientation'],
    select: [PLACEHOLDER, 'Options', 'Présentation'],
    tags: [PLACEHOLDER, 'Séparateur'],
    'multi-enum': [PLACEHOLDER, 'Options', 'Orientation'],
    date: [PLACEHOLDER, ...DATE],
    datetime: [PLACEHOLDER, ...DATE],
    time: [PLACEHOLDER, ...DATE],
    calendar: ['Sélection de plage (range)', ...DATE],
    'date-range': ['Sélection de plage (range)', ...DATE],
    array: ['Boutons monter / descendre', "Propriété titre d'élément"],
    'list-with-detail': ['Boutons monter / descendre', "Propriété titre d'élément"],
    object: [],
  }
  const COMMON = [
    'Chemin',
    'Libellé',
    'Description',
    'Champ obligatoire',
    'Icône avant',
    'Icône après',
    'Icônes dans le champ (sinon à côté)',
    'Autofocus',
    'Lecture seule',
    "Masquer l'astérisque requis",
    'Description toujours visible',
    'Masquer la description',
    'Conserver la valeur si masqué (clearOnHide: false)',
    'Masquer les erreurs avant interaction',
  ]

  it.each(PALETTE_FIELDS.map(({ key }) => key))('%s has exactly its options', async (key) => {
    mount({ value: withFields(key) })
    await userEvent.click(node('0'))
    const labels = [...document.querySelectorAll('label')].map((label) => label.textContent)
    expect(labels.sort()).toEqual([...COMMON, ...OPTIONS[key]].sort())
  })

  it('writes options, and removes them when emptied', async () => {
    mount({ value: withFields('radio') })
    await userEvent.click(node('0'))
    const options = () => (elements()[0] as { options?: object }).options

    await userEvent.selectOptions(screen.getByLabelText('Orientation'), 'horizontal')
    expect(options()).toEqual({ format: 'radio', orientation: 'horizontal' })
    await userEvent.selectOptions(screen.getByLabelText('Présentation'), 'menu')
    expect(options()).toEqual({ orientation: 'horizontal' })

    const placeholder = screen.getByLabelText('Texte indicatif')
    fireEvent.change(placeholder, { target: { value: 'x' } })
    expect(options()).toMatchObject({ placeholder: 'x' })
    fireEvent.change(placeholder, { target: { value: '' } })
    expect(options()).toEqual({ orientation: 'horizontal' })

    fireEvent.click(screen.getByLabelText(/Conserver la valeur/))
    expect(options()).toMatchObject({ clearOnHide: false })
  })

  it('keeps blank lines while typing choices', async () => {
    mount({ value: withFields('multi-enum') })
    await userEvent.click(node('0'))
    const lines = screen.getByLabelText<HTMLTextAreaElement>('Options')
    await userEvent.clear(lines)
    await userEvent.type(lines, 'un{Enter}{Enter}deux')
    expect(lines.value).toBe('un\n\ndeux')
    const [name] = Object.keys(last().schema.properties ?? {})
    expect(property(name)?.items).toEqual({ type: 'string', enum: ['un', 'deux'] })
    await userEvent.clear(lines)
    await userEvent.tab()
    expect(lines.value).toBe('un\ndeux')
  })

  it('changes the schema type with the rich text format', async () => {
    mount({ value: withFields('wysiwyg') })
    await userEvent.click(node('0'))
    await userEvent.selectOptions(screen.getByLabelText('Format stocké'), 'html')
    const [name] = Object.keys(last().schema.properties ?? {})
    expect(property(name)?.type).toBe('string')
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})

describe('views and import', () => {
  it('keeps the preview data and shows it as JSON', async () => {
    mount({ value: withFields('text') })
    await userEvent.click(screen.getByRole('tab', { name: 'Aperçu' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Texte' }), { target: { value: 'Ada' } })
    await waitFor(async () => {
      await userEvent.click(screen.getByRole('tab', { name: 'JSON' }))
      expect(screen.getByRole('region', { name: 'Data' }).textContent).toContain('"Ada"')
    })
    expect(screen.getByRole('region', { name: 'JSON Schema' }).textContent).toContain('"texte"')
    await userEvent.click(screen.getByRole('tab', { name: 'Aperçu' }))
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Texte' }).value).toBe('Ada')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('keeps the preview data through undo and redo', async () => {
    mount({ value: withFields('text') })
    await userEvent.click(button('Nombre'))
    await userEvent.click(screen.getByRole('tab', { name: 'Aperçu' }))
    const input = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Texte' })
    fireEvent.change(input(), { target: { value: 'Ada' } })
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    await userEvent.click(button('Précédent'))
    expect(input().value).toBe('Ada')
    await userEvent.click(button('Suivant'))
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(input().value).toBe('Ada')
    screen.getByRole('spinbutton')
  })

  it('imports pasted JSON or a file, and explains errors', async () => {
    mount()
    await userEvent.click(button('Importer'))
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.change(dialog.getByLabelText('JSON'), { target: { value: '{oops' } })
    await userEvent.click(dialog.getByRole('button', { name: 'Importer' }))
    expect(dialog.getByRole('alert').textContent).toContain('JSON invalide')

    const content = JSON.stringify({ type: 'object', properties: { a: { type: 'string' } } })
    const file = new File([content], 'a.json', { type: 'application/json' })
    file.text ??= async () => content
    fireEvent.change(document.querySelector('input[type=file]') as HTMLElement, {
      target: { files: [file] },
    })
    await waitFor(() =>
      expect(dialog.getByLabelText<HTMLTextAreaElement>('JSON').value).toBe(content),
    )
    // Closing the file picker must not close the dialog.
    fireEvent(
      document.querySelector('input[type=file]') as HTMLElement,
      new Event('cancel', { bubbles: true }),
    )
    expect(dialog.getByLabelText<HTMLTextAreaElement>('JSON').value).toBe(content)
    await userEvent.click(dialog.getByRole('button', { name: 'Importer' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(elements()[0].scope).toBe('#/properties/a')
  })
})

describe('host', () => {
  it('works as a controlled component and follows replacements', async () => {
    let replace: (value: FormDefinition) => void = () => {}
    const Host = () => {
      const [value, setValue] = useState<FormDefinition>()
      replace = setValue
      return (
        <FormBuilder
          value={value}
          onChange={(next) => {
            onChange(next)
            setValue(next)
          }}
        />
      )
    }
    render(<Host />)
    await userEvent.click(button('Texte'))
    // The echo of the change keeps the history.
    expect(button('Précédent').disabled).toBe(false)

    act(() => replace(withFields('number', 'date')))
    expect(document.querySelectorAll('[data-node]')).toHaveLength(2)
    expect(button('Précédent').disabled).toBe(true)
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('ignores the late echo of older changes, not a replacement by one of them', async () => {
    const sent: FormDefinition[] = []
    let give: (value: FormDefinition) => void = () => {}
    const Host = () => {
      const [value, setValue] = useState<FormDefinition>()
      give = setValue
      return <FormBuilder value={value} onChange={(next) => sent.push(next)} />
    }
    render(<Host />)
    await userEvent.click(button('Texte'))
    await userEvent.click(button('Nombre'))
    expect(sent).toHaveLength(2)
    const nodes = () => document.querySelectorAll('[data-node]')

    // As a host that serializes the value gives it back.
    for (const definition of sent) act(() => give(structuredClone(definition)))
    expect(nodes()).toHaveLength(2)
    expect(button('Précédent').disabled).toBe(false)

    act(() => give(structuredClone(sent[0])))
    expect(nodes()).toHaveLength(1)
    expect(button('Précédent').disabled).toBe(true)
  })

  it('speaks English', () => {
    mount({ locale: 'en-GB' })
    screen.getByRole('tab', { name: 'Preview' })
  })

  it('keeps nothing in the browser by default, and a draft with storageKey', async () => {
    const { unmount } = mount()
    await userEvent.click(button('Texte'))
    expect(localStorage).toHaveLength(0)
    unmount()

    const stored = mount({ storageKey: 'draft' })
    await userEvent.click(button('Nombre'))
    expect(readFormDraft(localStorage, 'draft')?.schema.properties).toHaveProperty('nombre')
    stored.unmount()

    onChange.mockClear()
    const restored = mount({ storageKey: 'draft' })
    expect(document.querySelectorAll('[data-node]')).toHaveLength(1)
    expect(elements()[0].scope).toBe('#/properties/nombre')
    restored.unmount()

    mount({ storageKey: 'draft', value: withFields('text', 'date') })
    expect(document.querySelectorAll('[data-node]')).toHaveLength(2)
  })
})
