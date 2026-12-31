import { Button, cx, FOCUS_RING } from '../ui/components'
import { extraText } from '../ui/text'
import { useDraft } from '../ui/useDraft'
import { COLOR_FORMATS, type ColorFormat, formatColor, parseColor } from './colorFormat'
import { asString, type ControlRendererProps, Field, useControl } from './useControl'

const parseText = (text: string) => text.trim() || undefined

export const ColorControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { data, options, schema, locked, inputProps, t } = control
  const showInput = options.showInput !== false
  const format = COLOR_FORMATS.includes(options.colorFormat as ColorFormat)
    ? (options.colorFormat as ColorFormat)
    : 'hex'
  // Trimming the text on screen would make the spaces of `rgb(255 0 0)` impossible to type.
  const [text, setText] = useDraft(asString(data), parseText, (value) => value ?? '')
  const picked = parseColor(data) ?? parseColor(schema.default) ?? '#000000'

  return (
    <Field control={control}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          id={showInput ? undefined : inputProps.id}
          aria-label={showInput ? extraText(t, 'pickColor') : inputProps['aria-label']}
          aria-describedby={showInput ? undefined : inputProps['aria-describedby']}
          value={picked.toLowerCase()}
          disabled={locked}
          className={cx(
            'h-8 w-10 shrink-0 cursor-pointer rounded-md border border-jfb-border bg-jfb-surface p-0.5 disabled:cursor-not-allowed disabled:opacity-60',
            FOCUS_RING,
          )}
          onChange={({ target }) => control.setValue(formatColor(target.value, format))}
        />
        {showInput && (
          <input
            type="text"
            {...inputProps}
            placeholder={inputProps.placeholder ?? '#000000'}
            spellCheck={false}
            className={cx(inputProps.className, 'font-mono')}
            value={text}
            onChange={({ target }) => {
              setText(target.value)
              control.setValue(parseText(target.value))
            }}
          />
        )}
        {!!options.clearable && data !== undefined && (
          <Button
            variant="ghost"
            icon="i-lucide-x"
            label={t('jsonformsBuilder.date.clear')}
            disabled={locked}
            onClick={() => control.setValue(undefined)}
          />
        )}
      </div>
    </Field>
  )
}
