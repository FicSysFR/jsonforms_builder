// biome-ignore-all lint/suspicious/noArrayIndexKey: rows have no identity besides their rank

import type {
  Categorization,
  GroupLayout,
  LabelElement,
  Layout,
  OwnPropsOfLabel,
  OwnPropsOfLayout,
  UISchemaElement,
} from '@jsonforms/core'
import {
  ctxToLabelProps,
  ctxToLayoutProps,
  JsonFormsDispatch,
  useJsonForms,
} from '@jsonforms/react'
import { type CSSProperties, useState } from 'react'
import { Button, CARD_CLASS, cx, Tabs } from '../ui/components'
import { useUiText } from '../ui/text'
import { asString, type Options } from './useControl'

type LayoutRendererProps<T extends UISchemaElement> = OwnPropsOfLayout & {
  uischema: T
  path: string
}

const Children = ({
  elements,
  enabled,
  ...props
}: OwnPropsOfLayout & { elements: UISchemaElement[]; enabled: boolean }) =>
  elements.map((element, index) => (
    <div key={`${props.path}-${index}`} className="min-w-0">
      <JsonFormsDispatch
        schema={props.schema}
        uischema={element}
        path={props.path}
        enabled={enabled}
        renderers={props.renderers}
        cells={props.cells}
      />
    </div>
  ))

// Full class names: Tailwind reads sources as text and never sees composed ones.
const COLUMNS = [
  'grid-cols-1',
  'grid-cols-1 md:grid-cols-2',
  'grid-cols-1 md:grid-cols-3',
  'grid-cols-1 md:grid-cols-2 lg:grid-cols-4',
  'grid-cols-1 md:grid-cols-3 lg:grid-cols-5',
  'grid-cols-1 md:grid-cols-3 lg:grid-cols-6',
]

/** `VerticalLayout`, `HorizontalLayout` and the content of a `Category`. */
export const LayoutElement = (props: LayoutRendererProps<Layout>) => {
  const { visible, enabled, direction } = ctxToLayoutProps(useJsonForms(), props)
  if (!visible) return null

  const elements = props.uischema.elements ?? []
  const columns = direction === 'row' ? Math.min(Math.max(elements.length, 1), COLUMNS.length) : 1

  return (
    <div className={cx('grid gap-4', COLUMNS[columns - 1])}>
      <Children {...props} elements={elements} enabled={enabled} />
    </div>
  )
}

export const GroupElement = (props: LayoutRendererProps<GroupLayout>) => {
  const { visible, enabled, label } = ctxToLayoutProps(useJsonForms(), props)
  if (!visible) return null

  return (
    <section aria-label={label || undefined} className={CARD_CLASS}>
      {label && (
        <h4 className="border-b border-jfb-border px-4 py-3 text-sm font-semibold">{label}</h4>
      )}
      <div className="grid grid-cols-1 gap-4 p-4">
        <Children {...props} elements={props.uischema.elements ?? []} enabled={enabled} />
      </div>
    </section>
  )
}

/** Tabs, or one step at a time with `options.variant: 'stepper'`. */
export const CategorizationElement = (props: LayoutRendererProps<Categorization>) => {
  const context = useJsonForms()
  const { visible, enabled, config } = ctxToLayoutProps(context, props)
  const options: Options = { ...config, ...props.uischema.options }
  const t = useUiText()
  const [active, setActive] = useState(() => asString(options.defaultTab) ?? '0')
  if (!visible) return null

  const categories = props.uischema.elements
    .map((category, index) => ({
      category,
      value: asString(category.options?.queryId) ?? `${index}`,
      ...ctxToLayoutProps(context, { ...props, uischema: category as unknown as Layout }),
    }))
    .filter((category) => category.visible)
  if (!categories.length) return null

  const index = Math.max(
    categories.findIndex(({ value }) => value === active),
    0,
  )
  const current = categories[index]
  const panel = (
    <Children key={current.value} {...props} elements={[current.category]} enabled={enabled} />
  )

  if (options.variant !== 'stepper') {
    return (
      <Tabs
        items={categories.map(({ value, label }) => ({ value, label: label ?? '' }))}
        value={current.value}
        onChange={setActive}
      >
        {panel}
      </Tabs>
    )
  }

  return (
    <div className="space-y-4">
      <ol className="flex flex-wrap gap-x-6 gap-y-2">
        {categories.map(({ value, label }, step) => (
          <li key={value}>
            <button
              type="button"
              aria-current={step === index ? 'step' : undefined}
              className={cx(
                'cursor-pointer border-b-2 pb-1 text-sm font-medium',
                step === index
                  ? 'border-jfb-primary text-jfb-primary'
                  : 'border-transparent text-jfb-muted hover:text-jfb-text',
              )}
              onClick={() => setActive(value)}
            >
              {step + 1}. {label}
            </button>
          </li>
        ))}
      </ol>
      {panel}
      <div className="flex justify-between gap-2">
        <Button
          icon="i-lucide-arrow-left"
          disabled={index === 0}
          onClick={() => setActive(categories[index - 1].value)}
        >
          {t('jsonformsBuilder.categorization.previous')}
        </Button>
        <Button
          variant="primary"
          icon="i-lucide-arrow-right"
          disabled={index === categories.length - 1}
          onClick={() => setActive(categories[index + 1].value)}
        >
          {t('jsonformsBuilder.categorization.next')}
        </Button>
      </div>
    </div>
  )
}

const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const

export const LabelView = (props: OwnPropsOfLabel & { uischema: LabelElement }) => {
  const { visible, text, config } = ctxToLabelProps(useJsonForms(), props)
  if (!visible) return null

  const options: Options = { ...config, ...props.uischema.options }
  const Heading = HEADINGS[Number(options.level) - 1] ?? 'h3'

  return (
    <div className="space-y-2">
      <Heading
        className="text-base font-semibold"
        style={
          options.style && typeof options.style === 'object'
            ? (options.style as CSSProperties)
            : undefined
        }
      >
        {text}
      </Heading>
      {options.separator !== false && <hr className="border-jfb-border" />}
    </div>
  )
}
