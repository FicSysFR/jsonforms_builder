import type { ControlElement, JsonSchema, UISchemaElement } from '@jsonforms/core'
import { type ReactNode, useId, useState } from 'react'
import {
  type BuilderControlKind,
  formatPropertyPathInput,
  getElementAt,
  getSchemaPropertyAtPath,
  isDateLikeKind,
  isEnumLikeKind,
  isSchemaPropertyRequiredAtPath,
  propertyPathFromScope,
  resolveControlKind,
  type UiMessageKey,
  type UiText,
} from '../../../../../src/builder/neutral'
import { COLOR_FORMATS } from '../renderers/colorFormat'
import { asNumber } from '../renderers/useControl'
import { INPUT_CLASS } from '../ui/components'
import { CheckField, LinesField, NumberField, SelectField, TextField } from './fields'
import type { FormBuilderState } from './useFormBuilder'

const PREFIX = 'jsonformsBuilder.builder.inspector.'
type InspectorKey = UiMessageKey extends infer K
  ? K extends `${typeof PREFIX}${infer Name}`
    ? Name
    : never
  : never

const SELF_LABELLED = ['Group', 'Category']
const SCOPED = ['Control', 'ListWithDetail']
const WITH_MAX_LENGTH: BuilderControlKind[] = ['string', 'textarea', 'password', 'pin']
const WITHOUT_PLACEHOLDER: BuilderControlKind[] = [
  'boolean',
  'slider',
  'rating',
  'wysiwyg',
  'array',
  'object',
  'calendar',
]

const Badge = ({ children }: { children: string }) => (
  <span className="rounded bg-jfb-raised px-1.5 py-0.5 text-xs text-jfb-muted">{children}</span>
)

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-3 border-t border-jfb-border pt-3">
    <h3 className="text-xs font-semibold tracking-wide text-jfb-muted uppercase">{title}</h3>
    {children}
  </section>
)

/** Path of the property, applied on Enter or when leaving: each keystroke would move it. */
const ScopeField = ({
  scope,
  onChange,
  t,
}: {
  scope: string
  onChange: (path: string) => void
  t: UiText
}) => {
  const id = useId()
  const path = propertyPathFromScope(scope)
  const current = path ? formatPropertyPathInput(path) : scope.replace(/^#\//, '')
  const [draft, setDraft] = useState(current)

  const apply = () => {
    if (draft !== current) onChange(draft)
    // A refused path goes back; an accepted one renders this field again under its new key.
    setDraft(current)
  }

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {t(`${PREFIX}path`)}
      </label>
      <input
        id={id}
        type="text"
        aria-describedby={`${id}-help`}
        className={INPUT_CLASS}
        placeholder={t(`${PREFIX}pathPlaceholder`)}
        value={draft}
        onChange={({ target }) => setDraft(target.value)}
        onBlur={apply}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          apply()
        }}
      />
      <p id={`${id}-help`} className="text-xs text-jfb-muted">
        {t(`${PREFIX}pathHelp`)}
      </p>
    </div>
  )
}

export interface BuilderInspectorProps {
  builder: FormBuilderState
  t: UiText
}

/** Properties of the selected element, with the same options as the Vue builder. */
export const BuilderInspector = ({ builder, t }: BuilderInspectorProps) => {
  const text = (key: InspectorKey) => t(`${PREFIX}${key}` as UiMessageKey)
  const { schema, uischema } = builder.definition
  const element = builder.selectedPath && getElementAt(uischema, builder.selectedPath)

  if (!element) return <p className="text-sm text-jfb-muted">{text('empty')}</p>

  const { type } = element
  const { scope } = element as ControlElement
  const { label, text: ownText } = element as UISchemaElement & { label?: string; text?: string }
  const options: Record<string, unknown> = element.options ?? {}
  const path = propertyPathFromScope(scope)
  const property = path && getSchemaPropertyAtPath(schema, path)
  const kind = resolveControlKind(property, options, type)
  const items =
    property?.items && !Array.isArray(property.items) ? (property.items as JsonSchema) : undefined

  /** `undefined` and empty texts remove the option; `false` is kept. */
  const withOption = (changes: Record<string, unknown>) =>
    Object.fromEntries(
      Object.entries({ ...options, ...changes }).filter(
        ([, value]) => value !== undefined && value !== '',
      ),
    )
  const setOption = (name: string, value: unknown) =>
    builder.updateElement({ options: withOption({ [name]: value }) })
  const setProperty = (patch: Record<string, unknown>) =>
    path && builder.updateProperty(path, patch)

  const textOption = (name: string, key: InspectorKey, extra?: object) => (
    <TextField
      label={text(key)}
      value={String(options[name] ?? '')}
      onChange={(value) => setOption(name, value)}
      {...extra}
    />
  )
  const numberOption = (name: string, key: InspectorKey) => (
    <NumberField
      label={text(key)}
      value={asNumber(options[name])}
      onChange={(value) => setOption(name, value)}
    />
  )
  const flag = (name: string, key: InspectorKey) => (
    <CheckField
      label={text(key)}
      value={!!options[name]}
      onChange={(checked) => setOption(name, checked || undefined)}
    />
  )
  const numberProperty = (
    name: 'minimum' | 'maximum' | 'multipleOf' | 'maxLength',
    key: InspectorKey,
  ) => (
    <NumberField
      label={text(key)}
      value={property?.[name]}
      onChange={(value) => setProperty({ [name]: value })}
    />
  )
  const list = (name: string) =>
    Array.isArray(options[name]) ? (options[name] as unknown[]).map(String) : []

  const choices = (property?.enum ?? items?.enum ?? []).map(String)
  // Without any value left, the field would turn into another kind and lose this editor.
  const setChoices = (values: string[]) => {
    if (kind !== 'multi-enum') setProperty({ enum: values })
    else setProperty({ items: { ...(items ?? { type: 'string' }), enum: values } })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{type}</Badge>
        {kind !== 'unknown' && <Badge>{kind}</Badge>}
      </div>

      {SCOPED.includes(type) && (
        <ScopeField key={scope} scope={scope ?? ''} onChange={builder.updateScope} t={t} />
      )}

      {type === 'Label' && (
        <>
          <TextField
            label={text('text')}
            value={ownText ?? ''}
            onChange={(value) => builder.updateElement({ text: value })}
          />
          <NumberField
            label={text('headingLevel')}
            help="h1 … h6"
            min={1}
            max={6}
            value={asNumber(options.level) ?? 3}
            onChange={(level) => {
              if (level !== undefined) {
                setOption('level', Math.min(Math.max(Math.round(level), 1), 6))
              }
            }}
          />
          <CheckField
            label={text('labelSeparator')}
            value={options.separator !== false}
            onChange={(separator) => setOption('separator', separator)}
          />
        </>
      )}

      {SELF_LABELLED.includes(type) && (
        <TextField
          label={text('label')}
          value={label ?? ''}
          onChange={(value) => builder.updateElement({ label: value })}
        />
      )}
      {type === 'Category' && textOption('queryId', 'categoryId', { help: text('categoryIdHelp') })}

      {type === 'Categorization' && (
        <Section title={text('section.categorization')}>
          <CheckField
            label={text('stepper')}
            value={options.variant === 'stepper'}
            onChange={(stepper) => setOption('variant', stepper ? 'stepper' : undefined)}
          />
          {textOption('queryKey', 'queryKey', { help: 'options.queryKey', placeholder: 'tab' })}
          {textOption('defaultTab', 'defaultTab', {
            help: 'options.defaultTab',
            placeholder: '0',
          })}
        </Section>
      )}

      {path && property && (
        <>
          <TextField
            label={text('label')}
            value={property.title ?? ''}
            onChange={(title) => setProperty({ title })}
          />
          <TextField
            label={text('description')}
            help={text('descriptionHelp')}
            value={property.description ?? ''}
            onChange={(description) => setProperty({ description })}
          />
          <CheckField
            label={text('required')}
            value={isSchemaPropertyRequiredAtPath(schema, path)}
            onChange={(required) => builder.setRequired(path, required)}
          />
          {(property.type === 'number' || property.type === 'integer') && (
            <>
              <div className="grid grid-cols-2 gap-2">
                {numberProperty('minimum', 'minimum')}
                {numberProperty('maximum', 'maximum')}
              </div>
              {kind === 'slider' && numberProperty('multipleOf', 'multipleOf')}
            </>
          )}
          {WITH_MAX_LENGTH.includes(kind) && numberProperty('maxLength', 'maxLength')}
          {(property.enum || isEnumLikeKind(kind)) && (
            <LinesField
              label={text('enumOptions')}
              help={text('enumOptionsHelp')}
              rows={4}
              keepLast
              value={choices}
              onChange={setChoices}
            />
          )}

          <Section title={text('section.common')}>
            {!WITHOUT_PLACEHOLDER.includes(kind) && textOption('placeholder', 'placeholder')}
            {textOption('leadingIcon', 'leadingIcon', {
              help: text('leadingIconHelp'),
              placeholder: 'i-lucide-mail',
            })}
            {textOption('trailingIcon', 'trailingIcon', {
              help: text('trailingIconHelp'),
              placeholder: 'i-lucide-check',
            })}
            <CheckField
              label={text('iconsInside')}
              value={options.iconPlacement === 'inside'}
              onChange={(inside) => setOption('iconPlacement', inside ? 'inside' : undefined)}
            />
            {flag('focus', 'autofocus')}
            {flag('readonly', 'readonly')}
            {flag('hideRequiredAsterisk', 'hideRequiredAsterisk')}
            {flag('showUnfocusedDescription', 'showUnfocusedDescription')}
            {flag('hideDescription', 'hideDescription')}
            <CheckField
              label={text('keepValueWhenHidden')}
              value={options.clearOnHide === false}
              onChange={(keep) => setOption('clearOnHide', keep ? false : undefined)}
            />
            {flag('enableFilterErrorsBeforeTouch', 'hideErrorsBeforeTouch')}
            {(kind === 'rating' || kind === 'color') && flag('clearable', 'clearable')}
          </Section>

          {(kind === 'string' || kind === 'password') && (
            <Section title={text('section.text')}>{flag('restrict', 'restrict')}</Section>
          )}

          {kind === 'textarea' && (
            <Section title={text('section.textarea')}>
              <div className="grid grid-cols-2 gap-2">
                {numberOption('minRows', 'minRows')}
                {numberOption('rows', 'maxRows')}
              </div>
            </Section>
          )}

          {kind === 'number' && (
            <Section title={text('section.number')}>{numberOption('step', 'step')}</Section>
          )}

          {kind === 'boolean' && (
            <Section title={text('section.boolean')}>{flag('toggle', 'toggle')}</Section>
          )}

          {isEnumLikeKind(kind) && (
            <Section title={text('section.choice')}>
              {kind !== 'multi-enum' && (
                <SelectField
                  label={text('presentation')}
                  value={kind === 'enum' ? 'menu' : kind}
                  items={[
                    { value: 'menu', label: text('presentationMenu') },
                    { value: 'select', label: text('presentationSelect') },
                    { value: 'radio', label: text('presentationRadio') },
                  ]}
                  onChange={(value) => setOption('format', value === 'menu' ? undefined : value)}
                />
              )}
              {(kind === 'radio' || kind === 'multi-enum') && (
                <SelectField
                  label={text('orientation')}
                  value={
                    options.orientation === 'horizontal' || options.vertical === false
                      ? 'horizontal'
                      : 'vertical'
                  }
                  items={[
                    { value: 'vertical', label: text('orientationVertical') },
                    { value: 'horizontal', label: text('orientationHorizontal') },
                  ]}
                  onChange={(value) =>
                    builder.updateElement({
                      options: withOption({
                        vertical: undefined,
                        orientation: value === 'horizontal' ? value : undefined,
                      }),
                    })
                  }
                />
              )}
            </Section>
          )}

          {kind === 'pin' && (
            <Section title={text('section.pin')}>
              {numberOption('length', 'pinLength')}
              <SelectField
                label={text('pinType')}
                value={options.type === 'number' ? 'number' : 'text'}
                items={[
                  { value: 'text', label: text('pinTypeText') },
                  { value: 'number', label: text('pinTypeNumber') },
                ]}
                onChange={(value) => setOption('type', value === 'text' ? undefined : value)}
              />
              {flag('mask', 'mask')}
              {flag('otp', 'otp')}
            </Section>
          )}

          {kind === 'color' && (
            <Section title={text('section.color')}>
              <SelectField
                label={text('colorFormat')}
                value={String(options.colorFormat ?? 'hex')}
                items={COLOR_FORMATS.map((value) => ({ value, label: value }))}
                onChange={(value) => setOption('colorFormat', value === 'hex' ? undefined : value)}
              />
              <CheckField
                label={text('showInput')}
                value={options.showInput !== false}
                onChange={(shown) => setOption('showInput', shown ? undefined : false)}
              />
            </Section>
          )}

          {kind === 'file' && (
            <Section title={text('section.file')}>
              {textOption('accept', 'accept', { placeholder: 'image/*,.pdf' })}
              {textOption('dropLabel', 'dropLabel')}
              {textOption('dropDescription', 'dropDescription')}
              {textOption('layout', 'fileLayout', { placeholder: 'list' })}
            </Section>
          )}

          {kind === 'rating' && (
            <Section title={text('section.rating')}>
              {numberOption('length', 'ratingLength')}
              {textOption('icon', 'ratingIcon', { placeholder: 'i-lucide-star' })}
              {textOption('emptyIcon', 'ratingEmptyIcon')}
              {flag('hideValue', 'hideValue')}
            </Section>
          )}

          {kind === 'tags' && (
            <Section title={text('section.tags')}>
              {textOption('delimiter', 'tagsDelimiter', {
                help: text('tagsDelimiterHelp'),
                placeholder: ',',
              })}
            </Section>
          )}

          {isDateLikeKind(kind) && (
            <Section title={text('section.date')}>
              {kind === 'calendar' && flag('range', 'range')}
              {textOption('pattern', 'datePattern', { placeholder: 'YYYY-MM-DD' })}
              {textOption('locale', 'dateLocale', { placeholder: t('jsonformsBuilder.locale') })}
              {numberOption('months', 'months')}
              {flag('weekNumbers', 'weekNumbers')}
              <div className="grid grid-cols-2 gap-2">
                {textOption('minDate', 'minDate', { placeholder: 'YYYY-MM-DD' })}
                {textOption('maxDate', 'maxDate', { placeholder: 'YYYY-MM-DD' })}
              </div>
              <LinesField
                label={text('disabledDates')}
                help={text('disabledDatesHelp')}
                rows={3}
                value={list('disabledDates')}
                onChange={(days) => setOption('disabledDates', days.length ? days : undefined)}
              />
              <LinesField
                label={text('disabledWeekdays')}
                help={text('disabledWeekdaysHelp')}
                rows={2}
                value={list('disabledWeekdays')}
                onChange={(lines) => {
                  const days = lines.map(Number).filter((day) => !Number.isNaN(day))
                  setOption('disabledWeekdays', days.length ? days : undefined)
                }}
              />
            </Section>
          )}

          {kind === 'wysiwyg' && (
            <Section title={text('section.wysiwyg')}>
              <SelectField
                label={text('contentType')}
                help={text('contentTypeHelp')}
                value={
                  ['html', 'markdown'].includes(String(options.contentType))
                    ? String(options.contentType)
                    : 'json'
                }
                items={[
                  { value: 'json', label: 'JSON (ProseMirror)' },
                  { value: 'html', label: 'HTML' },
                  { value: 'markdown', label: 'Markdown' },
                ]}
                onChange={(contentType) =>
                  builder.updateControl(
                    path,
                    { options: { ...options, contentType } },
                    { type: contentType === 'json' ? 'object' : 'string' },
                  )
                }
              />
            </Section>
          )}

          {kind === 'array' && (
            <Section title={text('section.array')}>
              {flag('showSortButtons', 'sortButtons')}
              {textOption('elementLabelProp', 'elementLabelProp', {
                help: 'elementLabelProp',
                placeholder: 'label',
              })}
            </Section>
          )}
        </>
      )}
    </div>
  )
}
