import { describe, expect, it } from 'vitest'
import { PALETTE_CONTAINERS, PALETTE_FIELDS } from '../../../../../src/builder/neutral'
import { NODE_ICONS } from '../builder/BuilderNode'
import { ICONS } from '../ui/icons'
import { isoWeek } from './CalendarGrid'
import { formatColor, parseColor } from './colorFormat'
import { describeDataUrl, matchesAccept } from './dataUrl'
import { fromNative, isDateAllowed, resolveDateFormat, splitOffset } from './dateFormat'
import { isNumericPin, resolvePinLength } from './text'

describe('icons', () => {
  it.each([
    ...PALETTE_FIELDS.map(({ icon }) => icon),
    ...PALETTE_CONTAINERS.map(({ icon }) => icon),
    ...Object.values(NODE_ICONS),
  ])('%s is mapped', (icon) => {
    expect(ICONS[icon]).toBeDefined()
  })
})

describe('colors', () => {
  // Values written by the color picker of the Vue renderer.
  it.each([
    ['hex', '#FF8000'],
    ['rgb', 'rgb(255 128 0)'],
    ['hsl', 'hsl(30.117647 100% 50%)'],
    ['cmyk', 'cmyk(0% 49.803922% 100% 0%)'],
  ] as const)('writes %s like the Vue renderer', (format, expected) => {
    expect(formatColor('#ff8000', format)).toBe(expected)
  })

  it('writes lab like the Vue renderer', () => {
    const [l, a, b] =
      formatColor('#ff8000', 'lab')
        .match(/-?[\d.]+(?=%)/g)
        ?.map(Number) ?? []
    // Same color; the last decimals depend on the rounding of the conversion matrices.
    expect(l).toBeCloseTo(67.817463, 1)
    expect(a).toBeCloseTo(36.39467, 1)
    expect(b).toBeCloseTo(59.868766, 1)
  })

  it.each(['hex', 'rgb', 'hsl', 'cmyk', 'lab'] as const)('reads back %s', (format) => {
    for (const color of ['#FF8000', '#000000', '#FFFFFF', '#123456', '#7F7F7F', '#00FF7F']) {
      expect(parseColor(formatColor(color, format))).toBe(color)
    }
  })

  it('ignores what is not a color', () => {
    expect(parseColor('red-ish')).toBeUndefined()
    expect(parseColor('rgb(1 2)')).toBeUndefined()
    expect(parseColor('#abc')).toBe('#AABBCC')
  })
})

describe('files', () => {
  it('describes a data URL', () => {
    expect(describeDataUrl('data:text/plain;name=%C3%A9.txt;base64,aGk=')).toEqual({
      name: 'é.txt',
      mime: 'text/plain',
      size: 2,
    })
    expect(describeDataUrl('data:;name=100%;base64,').name).toBe('100%')
  })

  it('checks dropped files against accept', () => {
    const file = new File([''], 'a.PDF', { type: 'application/pdf' })
    expect(matchesAccept(file, 'image/*,.pdf')).toBe(true)
    expect(matchesAccept(file, 'image/*')).toBe(false)
    expect(matchesAccept(file, undefined)).toBe(true)
  })
})

describe('dates', () => {
  const dateTime = resolveDateFormat('date-time', undefined)

  it('writes an offset only for new values', () => {
    expect(fromNative('2026-01-02T03:04', dateTime, '2025-01-01T00:00:00-05:00')).toBe(
      '2026-01-02T03:04:00-05:00',
    )
    expect(fromNative('2026-01-02T03:04', dateTime, undefined, { dateTimeOffset: 'none' })).toBe(
      '2026-01-02T03:04:00',
    )
    expect(splitOffset('2026-01-02t03:04:05.6+0530')).toEqual({
      local: '2026-01-02T03:04:05',
      offset: '+05:30',
    })
  })

  it('waits for a full year', () => {
    expect(
      fromNative('0002-01-02', resolveDateFormat('date', undefined), undefined),
    ).toBeUndefined()
  })

  it('picks the native field from the pattern', () => {
    expect(resolveDateFormat('date', 'MM/YYYY').inputType).toBe('month')
    expect(resolveDateFormat('date', 'YYYY').inputType).toBe('number')
    expect(fromNative('2026-05', resolveDateFormat('date', 'MM/YYYY'), undefined)).toBe('05/2026')
  })

  it('excludes days', () => {
    expect(isDateAllowed('2026-01-04', { disabledWeekdays: [0] })).toBe(false)
    expect(isDateAllowed('2026-01-05', { disabledWeekdays: [0], minDate: '2026-01-05' })).toBe(true)
    expect(isDateAllowed('2026-01-06', { maxDate: '2026-01-05' })).toBe(false)
  })

  it('compares months and years with bounds of any precision', () => {
    const bounds = { minDate: '2024-05-10', maxDate: '2025.02' }
    const allowed = (text: string) => isDateAllowed(text, bounds)
    expect(['2024-04', '2024-05', '2025-02', '2025-03'].map(allowed)).toEqual([
      false,
      true,
      true,
      false,
    ])
    expect(['2023', '2024', '2025', '2026'].map(allowed)).toEqual([false, true, true, false])
    expect(['2024-05-09', '2024-05-10', '2025-02-28', '2025-03-01'].map(allowed)).toEqual([
      false,
      true,
      true,
      false,
    ])
  })

  it('excludes months and years at their own precision', () => {
    const excluded = { disabledMonths: [5], disabledYears: [2024] }
    expect(
      ['2025-05', '2024', '2024-06', '2024-05-01'].map((text) => isDateAllowed(text, excluded)),
    ).toEqual([false, false, true, true])
  })

  it('numbers ISO weeks', () => {
    expect(isoWeek('2026-12-31')).toBe(53)
    expect(isoWeek('2027-01-04')).toBe(1)
    expect(isoWeek('2024-12-30')).toBe(1)
  })
})

describe('codes', () => {
  it('derives the length and the type from the schema', () => {
    expect(resolvePinLength(undefined, { pattern: '^\\d{6}$' })).toBe(6)
    expect(resolvePinLength(4, { maxLength: 8 })).toBe(4)
    expect(resolvePinLength(undefined, {})).toBe(5)
    expect(isNumericPin(undefined, '^\\d{6}$')).toBe(true)
    expect(isNumericPin(undefined, '^[A-Z]{6}$')).toBe(false)
  })
})
