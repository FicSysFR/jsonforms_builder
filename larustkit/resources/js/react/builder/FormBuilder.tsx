import type {
  JsonFormsI18nState,
  JsonFormsRendererRegistryEntry,
  Translator,
} from '@jsonforms/core'
import { JsonForms } from '@jsonforms/react'
import { useContext, useMemo, useState } from 'react'
import {
  createJsonFormsTranslator,
  createPaletteContainers,
  createPaletteFields,
  createUiText,
  type DragPayload,
  type ElementPath,
  type FormDefinition,
  getElementAt,
  paletteGroupLabel,
  writeDragPayload,
} from '../../../../../src/builder/neutral'
import { reactRenderers } from '../renderers'
import {
  Button,
  CARD_CLASS,
  ConfirmDialog,
  cx,
  FOCUS_RING,
  ROOT_CLASS,
  Tabs,
} from '../ui/components'
import { Icon } from '../ui/icons'
import { UiTranslatorContext } from '../ui/text'
import { BuilderInspector } from './BuilderInspector'
import { BuilderNode, childrenOf, InsideDropZone } from './BuilderNode'
import { ImportDialog } from './ImportDialog'
import { useFormBuilder } from './useFormBuilder'

const HEADING_CLASS = 'text-xs font-semibold tracking-wide text-jfb-muted uppercase'

const PaletteButton = ({
  label,
  icon,
  payload,
  onAdd,
}: {
  label: string
  icon: string
  payload: DragPayload
  onAdd: () => void
}) => (
  <button
    type="button"
    draggable
    title={label}
    className={cx(
      'flex min-w-0 cursor-grab items-center gap-1.5 rounded border border-jfb-border p-1.5 text-start text-xs',
      'hover:border-jfb-primary hover:bg-jfb-raised',
      FOCUS_RING,
    )}
    onDragStart={(event) => writeDragPayload(event.nativeEvent, payload)}
    onClick={onAdd}
  >
    <Icon name={icon} className="size-4 shrink-0 text-jfb-muted" />
    <span className="truncate">{label}</span>
  </button>
)

const JsonPanel = ({ title, value }: { title: string; value: unknown }) => (
  <section aria-label={title} className={cx(CARD_CLASS, 'min-w-0')}>
    <h3 className={cx(HEADING_CLASS, 'border-b border-jfb-border p-3')}>{title}</h3>
    <pre className="overflow-x-auto p-3 text-xs">{JSON.stringify(value, null, 2)}</pre>
  </section>
)

const Preview = ({
  definition,
  initialData,
  renderers,
  i18n,
  onChange,
}: {
  definition: FormDefinition
  initialData: unknown
  renderers: JsonFormsRendererRegistryEntry[]
  i18n?: JsonFormsI18nState
  onChange: (data: unknown) => void
}) => {
  // JSON Forms holds the data while mounted. Its change event is delayed: giving the result back
  // could undo an edit made in the meantime.
  const [data] = useState(initialData)

  return (
    <JsonForms
      {...definition}
      data={data}
      renderers={renderers}
      i18n={i18n}
      onChange={(state) => onChange(state.data)}
    />
  )
}

export interface FormBuilderProps {
  /** Form being edited. Later changes of its content replace the form and its history. */
  value?: Partial<FormDefinition>
  onChange?: (definition: FormDefinition) => void
  /** Interface language of the builder and its preview (`fr`, `en`, `en-GB`…). French by default. */
  locale?: string
  /** Translator of the interface and the preview; wins over `locale`. */
  translate?: Translator
  /** `localStorage` key of the draft, `true` for the default one. Nothing is kept by default. */
  storageKey?: string | boolean
  /** Renderers of the preview. */
  renderers?: JsonFormsRendererRegistryEntry[]
}

/** Visual editor of a `{ schema, uischema }` pair: palette, tree, inspector, preview and import. */
export const FormBuilder = ({
  value,
  onChange,
  locale,
  translate,
  storageKey,
  renderers = reactRenderers,
}: FormBuilderProps) => {
  const inherited = useContext(UiTranslatorContext)
  const own = useMemo(
    () => translate ?? (locale ? createJsonFormsTranslator({ locale }) : undefined),
    [translate, locale],
  )
  const translator = own ?? inherited
  const t = useMemo(() => createUiText(translator), [translator])
  const i18n = useMemo(() => own && { locale, translate: own }, [own, locale])

  const builder = useFormBuilder({ value, onChange, storageKey, t })
  const { schema, uischema } = builder.definition
  const elements = childrenOf(uischema) ?? []
  const end = { parentPath: [], index: elements.length }

  const [view, setView] = useState('edit')
  const [importing, setImporting] = useState(false)
  const [removing, setRemoving] = useState<ElementPath>()

  const { groups, containers } = useMemo(() => {
    const fields = createPaletteFields(t)
    return {
      groups: [...new Set(fields.map((field) => field.group))].map((group) => ({
        label: paletteGroupLabel(group, t),
        fields: fields.filter((field) => field.group === group),
      })),
      containers: createPaletteContainers(t),
    }
  }, [t])

  const removedChildren = removing ? (childrenOf(getElementAt(uischema, removing))?.length ?? 0) : 0

  const palette = [
    ...groups.map((group) => ({ ...group, kind: 'field' as const, entries: group.fields })),
    {
      label: t('jsonformsBuilder.builder.palette.containers'),
      kind: 'container' as const,
      entries: containers,
    },
  ]

  return (
    <UiTranslatorContext.Provider value={translator}>
      <div className={ROOT_CLASS}>
        <Tabs
          value={view}
          onChange={setView}
          items={[
            {
              value: 'edit',
              label: t('jsonformsBuilder.builder.view.edit'),
              icon: 'i-lucide-pencil-ruler',
            },
            {
              value: 'preview',
              label: t('jsonformsBuilder.builder.view.preview'),
              icon: 'i-lucide-eye',
            },
            { value: 'json', label: 'JSON', icon: 'i-lucide-braces' },
          ]}
          toolbar={
            <div className="flex flex-wrap items-center gap-1">
              <Button
                variant="ghost"
                icon="i-lucide-undo-2"
                disabled={!builder.canUndo}
                onClick={builder.undo}
              >
                {t('jsonformsBuilder.builder.toolbar.undo')}
              </Button>
              <Button
                variant="ghost"
                icon="i-lucide-redo-2"
                disabled={!builder.canRedo}
                onClick={builder.redo}
              >
                {t('jsonformsBuilder.builder.toolbar.redo')}
              </Button>
              <Button icon="i-lucide-upload" onClick={() => setImporting(true)}>
                {t('jsonformsBuilder.builder.toolbar.import')}
              </Button>
            </div>
          }
        >
          {view === 'edit' && (
            <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[16rem_1fr_20rem]">
              <div className={cx(CARD_CLASS, 'space-y-4 p-3')}>
                {palette.map(({ label, kind, entries }) => (
                  <section key={label} aria-label={label} className="space-y-2">
                    <h3 className={HEADING_CLASS}>{label}</h3>
                    <div className="grid grid-cols-2 gap-1">
                      {entries.map((entry) => {
                        const payload = { kind, key: entry.key }
                        return (
                          <PaletteButton
                            key={entry.key}
                            label={entry.label}
                            icon={entry.icon}
                            payload={payload}
                            onAdd={() => builder.drop({ ...end, payload })}
                          />
                        )
                      })}
                    </div>
                  </section>
                ))}
              </div>

              <div className={cx(CARD_CLASS, 'min-w-0 p-3')}>
                <p className="mb-2 text-xs text-jfb-muted">
                  {t('jsonformsBuilder.builder.canvas.hint')}
                </p>
                <ul className="mb-1">
                  {elements.map((element, index) => (
                    <BuilderNode
                      // biome-ignore lint/suspicious/noArrayIndexKey: elements only have a rank
                      key={index}
                      element={element}
                      path={[index]}
                      isLast={index === elements.length - 1}
                      schema={schema}
                      selectedPath={builder.selectedPath}
                      onSelect={builder.select}
                      onRemove={setRemoving}
                      onShift={builder.shift}
                      onDrop={builder.drop}
                      t={t}
                    />
                  ))}
                </ul>
                <InsideDropZone {...end} onDrop={builder.drop} className="py-6">
                  {t(
                    elements.length
                      ? 'jsonformsBuilder.builder.canvas.dropAtEnd'
                      : 'jsonformsBuilder.builder.canvas.dropFirst',
                  )}
                </InsideDropZone>
              </div>

              <div className={cx(CARD_CLASS, 'min-w-0 p-3')}>
                <BuilderInspector key={builder.selectedPath?.join('.')} builder={builder} t={t} />
              </div>
            </div>
          )}

          {view === 'preview' && (
            <div className={cx(CARD_CLASS, 'p-4')}>
              <Preview
                key={builder.revision}
                definition={builder.definition}
                initialData={builder.data}
                renderers={renderers}
                i18n={i18n}
                onChange={builder.setData}
              />
            </div>
          )}

          {view === 'json' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              <JsonPanel title={t('jsonformsBuilder.builder.json.data')} value={builder.data} />
              <JsonPanel title="JSON Schema" value={schema} />
              <JsonPanel title="UI Schema" value={uischema} />
            </div>
          )}
        </Tabs>

        {removing && (
          <ConfirmDialog
            title={t('jsonformsBuilder.builder.remove.title')}
            description={
              removedChildren
                ? t('jsonformsBuilder.builder.remove.withChildren', { count: removedChildren })
                : t('jsonformsBuilder.builder.remove.single')
            }
            onCancel={() => setRemoving(undefined)}
            onConfirm={() => {
              setRemoving(undefined)
              builder.remove(removing)
            }}
          />
        )}

        {importing && (
          <ImportDialog
            t={t}
            onClose={() => setImporting(false)}
            onImport={({ data, ...definition }) => {
              builder.load(definition, data)
              setView('edit')
              setImporting(false)
            }}
          />
        )}
      </div>
    </UiTranslatorContext.Provider>
  )
}
