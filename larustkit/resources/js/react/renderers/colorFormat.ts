/** Output formats of the color control, as the Vue renderer writes them. */
export const COLOR_FORMATS = ['hex', 'rgb', 'hsl', 'cmyk', 'lab'] as const
export type ColorFormat = (typeof COLOR_FORMATS)[number]

type Triple = [number, number, number]

const round = (value: number): number => {
  const rounded = Number(value.toFixed(6))
  return rounded === 0 ? 0 : rounded
}

const hexToRgb = (hex: string): Triple => {
  const digits = hex.slice(1)
  const full = digits.length < 6 ? digits.replace(/./g, '$&$&') : digits
  return [0, 2, 4].map((start) => Number.parseInt(full.slice(start, start + 2), 16)) as Triple
}

const rgbToHex = (rgb: number[]): string =>
  `#${rgb
    .map((channel) =>
      Math.round(Math.min(Math.max(channel, 0), 255))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`.toUpperCase()

const rgbToHsl = (rgb: Triple): Triple => {
  const [r, g, b] = rgb.map((channel) => channel / 255)
  const max = Math.max(r, g, b)
  const delta = max - Math.min(r, g, b)
  const lightness = max - delta / 2
  if (!delta) return [0, 0, lightness * 100]

  const sextant =
    max === r ? ((g - b) / delta + 6) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  return [sextant * 60, (delta / (1 - Math.abs(2 * lightness - 1))) * 100, lightness * 100]
}

const hslToRgb = ([h, s, l]: number[]): number[] => {
  const chroma = (s / 100) * Math.min(l / 100, 1 - l / 100)
  return [0, 8, 4].map((offset) => {
    const k = (offset + h / 30) % 12
    return 255 * (l / 100 - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1)))
  })
}

const rgbToCmyk = (rgb: Triple): number[] => {
  const key = 1 - Math.max(...rgb) / 255
  const inks = rgb.map((channel) => (key === 1 ? 0 : (1 - channel / 255 - key) / (1 - key)))
  return [...inks, key].map((ink) => ink * 100)
}

const cmykToRgb = ([c, m, y, k]: number[]): number[] =>
  [c, m, y].map((ink) => 255 * (1 - ink / 100) * (1 - k / 100))

// CIE L*a*b* under the D50 white point of CSS `lab()`.
const WHITE = [0.3457 / 0.3585, 1, (1 - 0.3457 - 0.3585) / 0.3585]
const EPSILON = 216 / 24389
const KAPPA = 24389 / 27
const TO_XYZ = [
  [0.4360747, 0.3850649, 0.1430804],
  [0.2225045, 0.7168786, 0.0606169],
  [0.0139322, 0.0971045, 0.7141733],
]
const FROM_XYZ = [
  [3.1338561, -1.6168667, -0.4906146],
  [-0.9787684, 1.9161415, 0.033454],
  [0.0719453, -0.2289914, 1.4052427],
]
const multiply = (matrix: number[][], vector: number[]) =>
  matrix.map((row) => row.reduce((sum, factor, index) => sum + factor * vector[index], 0))

const rgbToLab = (rgb: Triple): Triple => {
  const linear = rgb.map((channel) => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  const [x, y, z] = multiply(TO_XYZ, linear).map((value, index) => {
    const ratio = value / WHITE[index]
    return ratio > EPSILON ? Math.cbrt(ratio) : (KAPPA * ratio + 16) / 116
  })
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

const labToRgb = ([l, a, b]: number[]): number[] => {
  const y = (l + 16) / 116
  const xyz = [y + a / 500, y, y - b / 200].map(
    (value, index) =>
      WHITE[index] * (value ** 3 > EPSILON ? value ** 3 : (116 * value - 16) / KAPPA),
  )
  return multiply(FROM_XYZ, xyz).map(
    (value) => 255 * (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055),
  )
}

/** Writes a `#rrggbb` color in `format`. */
export const formatColor = (hex: string, format: ColorFormat): string => {
  const rgb = hexToRgb(hex)

  switch (format) {
    case 'rgb':
      return `rgb(${rgb.join(' ')})`
    case 'hsl': {
      const [h, s, l] = rgbToHsl(rgb).map(round)
      return `hsl(${h} ${s}% ${l}%)`
    }
    case 'cmyk':
      return `cmyk(${rgbToCmyk(rgb)
        .map((ink) => `${round(ink)}%`)
        .join(' ')})`
    case 'lab': {
      // As percentages, 100% of an axis is 125.
      const [l, a, b] = rgbToLab(rgb)
      return `lab(${round(l)}% ${round(a / 1.25)}% ${round(b / 1.25)}%)`
    }
    default:
      return rgbToHex(rgb)
  }
}

/** `#rrggbb` form of a color in one of {@link COLOR_FORMATS}, `undefined` for anything else. */
export const parseColor = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined
  const text = value.trim()
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(text)) return rgbToHex(hexToRgb(text))

  const [, name, body] = /^(?:device-)?(rgb|hsl|cmyk|lab)a?\(([^)]*)\)$/i.exec(text) ?? []
  if (!name) return undefined

  const parts = body.split(/[\s,/]+/).filter(Boolean)
  const numbers = parts.map((part) => Number.parseFloat(part))
  if (numbers.length < (name.toLowerCase() === 'cmyk' ? 4 : 3) || numbers.some(Number.isNaN)) {
    return undefined
  }

  switch (name.toLowerCase()) {
    case 'rgb':
      return rgbToHex(numbers.slice(0, 3))
    case 'hsl':
      return rgbToHex(hslToRgb(numbers))
    case 'cmyk':
      return rgbToHex(cmykToRgb(numbers))
    default: {
      const scale = (index: number) => (parts[index].endsWith('%') ? 1.25 : 1)
      return rgbToHex(labToRgb([numbers[0], numbers[1] * scale(1), numbers[2] * scale(2)]))
    }
  }
}
