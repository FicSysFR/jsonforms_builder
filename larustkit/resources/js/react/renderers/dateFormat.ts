import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import type { Options } from './useControl'

dayjs.extend(customParseFormat)

const DATE = 'YYYY-MM-DD'
const DATE_TIME = 'YYYY-MM-DDTHH:mm:ss'
const TIME = 'HH:mm:ss'

export interface DateFormat {
  inputType: 'date' | 'month' | 'number' | 'time' | 'datetime-local'
  /** Format of the native field. */
  native: string
  /** Format of the stored value. */
  pattern: string
  /** RFC 3339 offsets are read and written. A custom pattern is the sole contract instead. */
  offset: boolean
}

/** Native field and stored format of a `date`, `time` or `date-time`. */
export const resolveDateFormat = (format: string | undefined, option: unknown): DateFormat => {
  const custom = typeof option === 'string' && option ? option : undefined

  if (format === 'time') {
    return { inputType: 'time', native: TIME, pattern: custom ?? TIME, offset: false }
  }
  if (format === 'date-time') {
    const pattern = custom ?? DATE_TIME
    return {
      inputType: 'datetime-local',
      native: DATE_TIME,
      pattern,
      offset: pattern === DATE_TIME,
    }
  }

  const pattern = custom ?? DATE
  if (/D/.test(pattern) || !/[MY]/.test(pattern)) {
    return { inputType: 'date', native: DATE, pattern, offset: false }
  }
  return /M/.test(pattern)
    ? { inputType: 'month', native: 'YYYY-MM', pattern, offset: false }
    : { inputType: 'number', native: 'YYYY', pattern, offset: false }
}

const RFC3339 = /^(\d{4}-\d{2}-\d{2})[Tt ](\d{2}:\d{2})(:\d{2})?(?:\.\d+)?([Zz]|[+-]\d{2}:?\d{2})?$/

/** Splits a stored `date-time` into its wall time and its offset (`Z`, `±HH:mm`). */
export const splitOffset = (value: string): { local: string; offset?: string } => {
  const match = RFC3339.exec(value)
  if (!match) return { local: value }

  const [, date, time, seconds = ':00', raw] = match
  const local = `${date}T${time}${seconds}`
  if (!raw) return { local }
  return { local, offset: /z/i.test(raw) ? 'Z' : `${raw.slice(0, 3)}:${raw.slice(-2)}` }
}

/** Offset of the browser at this wall time, daylight saving included. */
const localOffset = (wallTime: string): string => {
  const minutes = -new Date(wallTime).getTimezoneOffset()
  const pad = (value: number) => String(value).padStart(2, '0')
  const absolute = Math.abs(minutes)
  return `${minutes < 0 ? '-' : '+'}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`
}

/** Stored value as the native field reads it; empty when missing or unreadable. */
export const toNative = (data: unknown, { native, pattern, offset }: DateFormat): string => {
  if (typeof data !== 'string' || !data) return ''
  const parsed = dayjs(offset ? splitOffset(data).local : data, pattern, true)
  return parsed.isValid() ? parsed.format(native) : ''
}

/** Text of the native field as it is stored; `undefined` for an empty or partial one. */
export const fromNative = (
  text: string,
  { native, pattern, offset }: DateFormat,
  stored: unknown,
  options: Options = {},
): string | undefined => {
  // Browsers leave out `:00` seconds.
  const complete =
    native.endsWith('ss') && text.length === native.length - 3
      ? `${text}:00`
      : text.slice(0, native.length)
  // `0002` is a year still being typed.
  if (native.startsWith('Y') && !/^[1-9]\d{3}/.test(complete)) return undefined

  const parsed = dayjs(complete, native, true)
  if (!parsed.isValid()) return undefined

  const value = parsed.format(pattern)
  if (!offset) return value
  if (typeof stored === 'string' && stored) return value + (splitOffset(stored).offset ?? '')
  return options.dateTimeOffset === 'none' ? value : value + localOffset(complete)
}

/**
 * Whether `options` allow a day (`YYYY-MM-DD…`), a month (`YYYY-MM`) or a year (`YYYY`): bounds,
 * and the exclusions of that precision. A month or a year holding a bound is allowed.
 */
export const isDateAllowed = (text: string, options: Options): boolean => {
  const bound = (name: string) =>
    typeof options[name] === 'string' ? (options[name] as string).replace(/\./g, '-') : ''
  const list = (name: string) => (Array.isArray(options[name]) ? (options[name] as unknown[]) : [])
  const [min, max] = [bound('minDate'), bound('maxDate')]
  const date = text.slice(0, 10)
  // Compared with the precision both have: `2024-05` is not before `2024-05-01`.
  const isBefore = (a: string, b: string) => a.slice(0, b.length) < b.slice(0, a.length)

  return (
    !(min && isBefore(date, min)) &&
    !(max && isBefore(max, date)) &&
    !list('disabledDates').includes(date) &&
    !(date.length === 4 && list('disabledYears').includes(Number(date))) &&
    !(date.length === 7 && list('disabledMonths').includes(Number(date.slice(5)))) &&
    !(
      date.length === 10 &&
      list('disabledWeekdays').includes(new Date(`${date}T00:00Z`).getUTCDay())
    )
  )
}
