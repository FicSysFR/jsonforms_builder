import { lazy, Suspense } from 'react'
import { cx } from '../ui/components'
import { extraText } from '../ui/text'
import { useIsHydrated } from '../ui/useIsHydrated'
import { asString, type ControlRendererProps, Field, useControl } from './useControl'

const WysiwygEditor = lazy(() => import('./WysiwygEditor'))

/** Rich text stored as Tiptap JSON or HTML. The editor is loaded with the first such field. */
export const WysiwygControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  // Suspending on the server would make React discard its HTML.
  const isHydrated = useIsHydrated()
  const { data, options, schema, inputProps, t } = control
  const contentType = asString(options.contentType) ?? (schema.type === 'string' ? 'html' : 'json')

  if (contentType === 'markdown') {
    return (
      <Field control={control}>
        <p className="text-xs text-jfb-muted">{extraText(t, 'unsupportedMarkdown')}</p>
        <textarea
          {...inputProps}
          rows={6}
          className={cx(inputProps.className, 'font-mono')}
          value={asString(data) ?? ''}
          onChange={({ target }) => control.setValue(target.value || undefined)}
        />
      </Field>
    )
  }

  // Nothing is mounted while hidden: the editor would keep its own copy of cleared data.
  if (!control.visible) return null

  const placeholder = <div aria-busy="true" className="h-40 rounded-md border border-jfb-border" />

  return (
    <Field control={control} group>
      <Suspense fallback={placeholder}>
        {isHydrated ? (
          <WysiwygEditor
            value={data}
            contentType={contentType === 'html' ? 'html' : 'json'}
            editable={!control.locked}
            label={control.label || inputProps['aria-label'] || ''}
            describedBy={control.describedBy}
            invalid={!!control.errors}
            onChange={control.setValue}
            onBlur={inputProps.onBlur}
            t={t}
          />
        ) : (
          placeholder
        )}
      </Suspense>
    </Field>
  )
}
