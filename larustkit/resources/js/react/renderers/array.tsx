// biome-ignore-all lint/suspicious/noArrayIndexKey: rows have no identity besides their rank

import {
  composePaths,
  createDefaultValue,
  findUISchema,
  Generate,
  type JsonSchema,
  Resolve,
  type UISchemaElement,
} from '@jsonforms/core'
import { JsonFormsDispatch, useJsonForms } from '@jsonforms/react'
import { type ReactNode, useMemo, useState } from 'react'
import { Button, CARD_CLASS, ConfirmDialog, cx, FOCUS_RING } from '../ui/components'
import { asString, ControlNotes, type ControlRendererProps, useControl } from './useControl'

const isPrimitive = ({ type, properties }: JsonSchema): boolean =>
  !properties &&
  ['string', 'number', 'integer', 'boolean'].includes(String(Array.isArray(type) ? type[0] : type))

/** List of items: rows, uischema of one item, and edits. */
const useItems = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { schema, uischema, rootSchema, path, options, locked, t } = control
  const { uischemas } = useJsonForms()

  const items: unknown[] = Array.isArray(control.data) ? control.data : []
  const itemSchema = useMemo(
    () => Resolve.schema(schema, 'items', rootSchema) ?? {},
    [schema, rootSchema],
  )

  // Stable identity: the dispatcher picks its renderer again when the element changes.
  const itemUiSchema = useMemo((): UISchemaElement => {
    // Label and help of a plain value would repeat on every row.
    if (isPrimitive(itemSchema)) {
      return {
        type: 'Control',
        scope: '#',
        label: false,
        options: { hideDescription: true },
      } as UISchemaElement
    }
    if (itemSchema.oneOf || itemSchema.anyOf || itemSchema.allOf) {
      return { type: 'Control', scope: '#' } as UISchemaElement
    }
    return findUISchema(
      uischemas ?? [],
      itemSchema,
      uischema.scope,
      path,
      () => Generate.uiSchema(itemSchema, 'VerticalLayout', undefined, rootSchema),
      uischema,
      rootSchema,
    )
  }, [uischemas, itemSchema, uischema, path, rootSchema])

  const labelOf = (index: number): string => {
    const property = asString(options.elementLabelProp)
    const item = items[index]
    const value =
      property && item && typeof item === 'object'
        ? (item as Record<string, unknown>)[property]
        : undefined
    return value === undefined || value === null || value === ''
      ? t('jsonformsBuilder.array.item', { index: index + 1 })
      : String(value)
  }

  return {
    control,
    items,
    isPrimitive: isPrimitive(itemSchema),
    labelOf,
    canAdd: !locked && !(schema.maxItems !== undefined && items.length >= schema.maxItems),
    canRemove: !locked && !(schema.minItems !== undefined && items.length <= schema.minItems),
    add: () => control.setValue([...items, createDefaultValue(itemSchema, rootSchema)]),
    remove: (index: number) => control.setValue(items.filter((_, i) => i !== index)),
    move: (from: number, to: number) => {
      const next = [...items]
      next.splice(to, 0, ...next.splice(from, 1))
      control.setValue(next)
    },
    renderItem: (index: number) => (
      <JsonFormsDispatch
        key={index}
        schema={itemSchema}
        uischema={itemUiSchema}
        path={composePaths(path, `${index}`)}
        enabled={!locked}
        renderers={props.renderers}
        cells={props.cells}
      />
    ),
  }
}

type Items = ReturnType<typeof useItems>

const RowActions = ({
  list,
  index,
  onMove,
  onRemove,
}: {
  list: Items
  index: number
  onMove: (from: number, to: number) => void
  onRemove: (index: number) => void
}) => {
  const { control, items } = list
  const { t, locked } = control

  return (
    <div className="flex shrink-0 items-center">
      {!!control.options.showSortButtons && (
        <>
          <Button
            variant="ghost"
            icon="i-lucide-chevron-up"
            label={t('jsonformsBuilder.array.moveUp')}
            disabled={locked || index === 0}
            onClick={() => onMove(index, index - 1)}
          />
          <Button
            variant="ghost"
            icon="i-lucide-chevron-down"
            label={t('jsonformsBuilder.array.moveDown')}
            disabled={locked || index === items.length - 1}
            onClick={() => onMove(index, index + 1)}
          />
        </>
      )}
      <Button
        variant="ghostDanger"
        icon="i-lucide-trash-2"
        label={t('jsonformsBuilder.array.remove')}
        disabled={!list.canRemove}
        onClick={() => onRemove(index)}
      />
    </div>
  )
}

/** Title, add button, notes and removal confirmation around a list. */
const ListFrame = ({
  list,
  onAdd,
  children,
}: {
  list: Items
  onAdd: () => void
  children: (askRemove: (index: number) => void) => ReactNode
}) => {
  const { control, items } = list
  const { t } = control
  const [pending, setPending] = useState<number>()

  if (!control.visible) return null

  return (
    <fieldset aria-describedby={control.describedBy} className="min-w-0 space-y-3">
      <legend className="float-start text-sm font-semibold">
        {control.label}
        {control.showAsterisk && (
          <span aria-hidden="true" className="text-jfb-danger">
            {' '}
            *
          </span>
        )}
      </legend>
      <div className="flex justify-end">
        <Button icon="i-lucide-plus" disabled={!list.canAdd} onClick={onAdd}>
          {t('jsonformsBuilder.array.add')}
        </Button>
      </div>
      {items.length ? (
        children(setPending)
      ) : (
        <p className="text-sm text-jfb-muted">{t('jsonformsBuilder.array.empty')}</p>
      )}
      <ControlNotes control={control} />
      {pending !== undefined && (
        <ConfirmDialog
          title={t('jsonformsBuilder.array.removeTitle', { label: `« ${list.labelOf(pending)} »` })}
          description={t('jsonformsBuilder.array.removeDescription')}
          onCancel={() => setPending(undefined)}
          onConfirm={() => {
            setPending(undefined)
            list.remove(pending)
          }}
        />
      )}
    </fieldset>
  )
}

export const ArrayControl = (props: ControlRendererProps) => {
  const list = useItems(props)

  return (
    <ListFrame list={list} onAdd={list.add}>
      {(askRemove) => (
        <ol className="space-y-2">
          {list.items.map((_, index) => {
            const actions = (
              <RowActions
                key="actions"
                list={list}
                index={index}
                onMove={list.move}
                onRemove={askRemove}
              />
            )
            return list.isPrimitive ? (
              <li key={index} className="flex items-start gap-1">
                <div className="min-w-0 flex-1">{list.renderItem(index)}</div>
                {actions}
              </li>
            ) : (
              <li key={index} className={CARD_CLASS}>
                <div className="flex items-center justify-between gap-2 border-b border-jfb-border px-3 py-1.5">
                  <span className="truncate text-sm font-medium">{list.labelOf(index)}</span>
                  {actions}
                </div>
                <div className="p-3">{list.renderItem(index)}</div>
              </li>
            )
          })}
        </ol>
      )}
    </ListFrame>
  )
}

/** Entries on one side, the form of the selected one on the other. */
export const ListWithDetailControl = (props: ControlRendererProps) => {
  const list = useItems(props)
  const { items } = list
  const [selection, setSelection] = useState(0)
  const selected = Math.min(selection, items.length - 1)

  return (
    <ListFrame
      list={list}
      onAdd={() => {
        list.add()
        setSelection(items.length)
      }}
    >
      {(askRemove) => (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[16rem_1fr]">
          <ol className={cx(CARD_CLASS, 'space-y-0.5 self-start p-1')}>
            {items.map((_, index) => (
              <li
                key={index}
                className={cx(
                  'flex items-center rounded-md',
                  index === selected ? 'bg-jfb-raised' : 'hover:bg-jfb-raised',
                )}
              >
                <button
                  type="button"
                  aria-current={index === selected}
                  className={cx(
                    'min-w-0 flex-1 cursor-pointer truncate rounded-md px-2 py-1.5 text-start text-sm',
                    index === selected && 'font-medium text-jfb-primary',
                    FOCUS_RING,
                  )}
                  onClick={() => setSelection(index)}
                >
                  {list.labelOf(index)}
                </button>
                <RowActions
                  list={list}
                  index={index}
                  onRemove={askRemove}
                  onMove={(from, to) => {
                    list.move(from, to)
                    if (selected === from) setSelection(to)
                    else if (selected === to) setSelection(from)
                  }}
                />
              </li>
            ))}
          </ol>
          <div className={cx(CARD_CLASS, 'min-w-0 p-3')}>{list.renderItem(selected)}</div>
        </div>
      )}
    </ListFrame>
  )
}
