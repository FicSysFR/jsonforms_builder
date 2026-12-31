// biome-ignore-all lint/suspicious/noArrayIndexKey: rows have no identity besides their rank

import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import type { UiText } from '../../../../../src/builder/neutral'
import { Button, cx, FOCUS_RING } from '../ui/components'

const DAY = 86_400_000

const toDate = (day: string) => new Date(`${day}T00:00Z`)
const toDay = (date: Date) => date.toISOString().slice(0, 10)
const addDays = (day: string, count: number) => toDay(new Date(toDate(day).getTime() + count * DAY))
const addMonths = (month: string, count: number) => {
  const date = toDate(`${month}-01`)
  date.setUTCMonth(date.getUTCMonth() + count)
  return toDay(date).slice(0, 7)
}

/** A locale the browser accepts: authors type it freely. */
export const resolveLocale = (locale: string): string => {
  try {
    return Intl.getCanonicalLocales(locale.replace(/_/g, '-'))[0]
  } catch {
    return 'en'
  }
}

/** First day of the week, `0` for Sunday. Monday where the browser cannot tell. */
const firstWeekday = (locale: string): number => {
  const info = new Intl.Locale(locale) as Intl.Locale & {
    getWeekInfo?: () => { firstDay: number }
    weekInfo?: { firstDay: number }
  }
  return ((info.getWeekInfo?.() ?? info.weekInfo)?.firstDay ?? 1) % 7
}

/** ISO 8601 week number. */
export const isoWeek = (day: string): number => {
  const weekday = toDate(day).getUTCDay() || 7
  const thursday = addDays(day, 4 - weekday)
  const newYear = toDate(`${thursday.slice(0, 4)}-01-01`).getTime()
  return Math.floor((toDate(thursday).getTime() - newYear) / DAY / 7) + 1
}

interface Week {
  /** Thursday of the row: the day that decides its ISO week. */
  thursday: string
  /** `null` for the days of the neighbouring months. */
  days: (string | null)[]
}

const weeksOf = (month: string, first: number): Week[] => {
  const lead = (toDate(`${month}-01`).getUTCDay() - first + 7) % 7
  const start = addDays(`${month}-01`, -lead)
  const count = Number(addDays(`${addMonths(month, 1)}-01`, -1).slice(8))

  return Array.from({ length: Math.ceil((lead + count) / 7) }, (_, week) => ({
    thursday: addDays(start, week * 7 + ((4 - first + 7) % 7)),
    days: Array.from({ length: 7 }, (_, index) => {
      const day = addDays(start, week * 7 + index)
      return day.startsWith(month) ? day : null
    }),
  }))
}

export interface CalendarGridProps {
  /** Selected days, `YYYY-MM-DD` or empty. */
  start: string
  end: string
  months: number
  weekNumbers: boolean
  locale: string
  isDisabled: (day: string) => boolean
  onPick: (day: string) => void
  t: UiText
}

export const CalendarGrid = ({
  start,
  end,
  weekNumbers,
  isDisabled,
  onPick,
  t,
  ...props
}: CalendarGridProps) => {
  const months = Math.min(Math.max(Math.round(props.months), 1), 12)
  const locale = resolveLocale(props.locale)
  const first = firstWeekday(locale)
  const [cursor, setCursor] = useState(() => start || toDay(new Date()))
  const [view, setView] = useState(() => cursor.slice(0, 7))
  const root = useRef<HTMLDivElement>(null)
  const moveFocus = useRef(false)

  const isShown = (month: string) => month >= view && month <= addMonths(view, months - 1)

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    root.current?.querySelector<HTMLElement>(`[data-day="${cursor}"]`)?.focus()
  }, [cursor])

  const onKeyDown = (event: KeyboardEvent) => {
    const month = cursor.slice(0, 7)
    const sameDay = (target: string) => {
      const last = addDays(`${addMonths(target, 1)}-01`, -1)
      const day = `${target}-${cursor.slice(8)}`
      return day > last ? last : day
    }
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(cursor, -1),
      ArrowRight: () => addDays(cursor, 1),
      ArrowUp: () => addDays(cursor, -7),
      ArrowDown: () => addDays(cursor, 7),
      PageUp: () => sameDay(addMonths(month, -1)),
      PageDown: () => sameDay(addMonths(month, 1)),
    }
    const next = moves[event.key]?.()
    if (!next) return

    event.preventDefault()
    moveFocus.current = true
    setCursor(next)
    if (!isShown(next.slice(0, 7))) setView(next.slice(0, 7))
  }

  const turn = (count: number) => {
    const target = addMonths(view, count)
    setView(target)
    setCursor(`${target}-01`)
  }

  const format = (day: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(toDate(day))
  // 2023-01-01 is a Sunday.
  const weekdays = Array.from({ length: 7 }, (_, index) => addDays('2023-01-01', first + index))

  return (
    <div ref={root} className="inline-block max-w-full rounded-md border border-jfb-border p-2">
      <div className="flex justify-between">
        <Button
          variant="ghost"
          icon="i-lucide-arrow-left"
          label={t('jsonformsBuilder.categorization.previous')}
          onClick={() => turn(-1)}
        />
        <Button
          variant="ghost"
          icon="i-lucide-arrow-right"
          label={t('jsonformsBuilder.categorization.next')}
          onClick={() => turn(1)}
        />
      </div>
      <div className="flex flex-wrap gap-4">
        {Array.from({ length: months }, (_, index) => addMonths(view, index)).map((month) => (
          <table key={month} className="text-center text-sm">
            <caption className="pb-1 font-medium" aria-live="polite">
              {format(`${month}-01`, { month: 'long', year: 'numeric' })}
            </caption>
            <thead>
              <tr>
                {weekNumbers && <td />}
                {weekdays.map((day) => (
                  <th
                    key={day}
                    scope="col"
                    abbr={format(day, { weekday: 'long' })}
                    className="size-8 text-xs font-normal text-jfb-muted"
                  >
                    {format(day, { weekday: 'short' })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeksOf(month, first).map((week, row) => (
                <tr key={row}>
                  {weekNumbers && (
                    <th scope="row" className="size-8 text-xs font-normal text-jfb-muted">
                      {isoWeek(week.thursday)}
                    </th>
                  )}
                  {week.days.map((day, column) => {
                    if (!day) return <td key={column} />

                    const selected = !!start && (day === start || day === end)
                    const inside = !!start && !!end && day > start && day < end
                    return (
                      <td key={column} className={cx('p-0', inside && 'bg-jfb-raised')}>
                        <button
                          type="button"
                          data-day={day}
                          tabIndex={day === cursor ? 0 : -1}
                          aria-label={format(day, { dateStyle: 'full' })}
                          aria-pressed={selected || inside}
                          aria-disabled={isDisabled(day)}
                          className={cx(
                            'size-8 cursor-pointer rounded-md',
                            'aria-disabled:cursor-not-allowed aria-disabled:line-through aria-disabled:opacity-40',
                            selected ? 'bg-jfb-primary text-jfb-on-primary' : 'hover:bg-jfb-raised',
                            FOCUS_RING,
                          )}
                          onKeyDown={onKeyDown}
                          onClick={() => {
                            if (isDisabled(day)) return
                            setCursor(day)
                            onPick(day)
                          }}
                        >
                          {Number(day.slice(8))}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </div>
  )
}
