import { type ReactNode, useId } from 'react'
import { cx, FOCUS_RING, INPUT_CLASS } from '../ui/components'
import { formatNumber, parseNumber, useDraft } from '../ui/useDraft'

interface FieldProps<T> {
  label: string
  help?: string
  placeholder?: string
  value: T
  onChange: (value: T) => void
}

const Labelled = ({
  label,
  help,
  children,
}: {
  label: string
  help?: string
  children: (props: { id: string; 'aria-describedby'?: string; className: string }) => ReactNode
}) => {
  const id = useId()

  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children({ id, 'aria-describedby': help && `${id}-help`, className: INPUT_CLASS })}
      {help && (
        <p id={`${id}-help`} className="text-xs text-jfb-muted">
          {help}
        </p>
      )}
    </div>
  )
}

export const TextField = ({ value, onChange, placeholder, ...label }: FieldProps<string>) => (
  <Labelled {...label}>
    {(props) => (
      <input
        type="text"
        {...props}
        placeholder={placeholder}
        value={value}
        onChange={({ target }) => onChange(target.value)}
      />
    )}
  </Labelled>
)

export const NumberField = ({
  value,
  onChange,
  min,
  max,
  ...label
}: FieldProps<number | undefined> & { min?: number; max?: number }) => {
  const [draft, setDraft] = useDraft(value, parseNumber, formatNumber)

  return (
    <Labelled {...label}>
      {(props) => (
        <input
          type="number"
          step="any"
          {...props}
          min={min}
          max={max}
          value={draft}
          onChange={({ target }) => {
            setDraft(target.value)
            onChange(parseNumber(target.value))
          }}
        />
      )}
    </Labelled>
  )
}

const parseLines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
const formatLines = (lines: string[]) => lines.join('\n')

/**
 * One value per line. With `keepLast`, an emptied field leaves the values as they are, and shows
 * them again when it loses focus.
 */
export const LinesField = ({
  value,
  onChange,
  rows,
  keepLast,
  ...label
}: FieldProps<string[]> & { rows: number; keepLast?: boolean }) => {
  const parse = (text: string) => {
    const lines = parseLines(text)
    return keepLast && !lines.length ? value : lines
  }
  const [draft, setDraft] = useDraft(value, parse, formatLines)

  return (
    <Labelled {...label}>
      {(props) => (
        <textarea
          {...props}
          rows={rows}
          value={draft}
          onChange={({ target }) => {
            setDraft(target.value)
            const next = parse(target.value)
            if (next !== value) onChange(next)
          }}
          onBlur={() => setDraft(formatLines(value))}
        />
      )}
    </Labelled>
  )
}

export const SelectField = ({
  value,
  onChange,
  items,
  ...label
}: FieldProps<string> & { items: { value: string; label: string }[] }) => (
  <Labelled {...label}>
    {(props) => (
      <select {...props} value={value} onChange={({ target }) => onChange(target.value)}>
        {items.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    )}
  </Labelled>
)

export const CheckField = ({ label, value, onChange }: FieldProps<boolean>) => (
  <label className="flex items-center gap-2 text-sm">
    <input
      type="checkbox"
      checked={value}
      className={cx('size-4 shrink-0 cursor-pointer accent-jfb-primary', FOCUS_RING)}
      onChange={({ target }) => onChange(target.checked)}
    />
    {label}
  </label>
)
