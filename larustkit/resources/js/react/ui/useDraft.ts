import { useState } from 'react'

/**
 * Text of a field whose stored value is not its text. What was typed (`1.0`, a blank line) stays
 * on screen as long as it stands for the current value.
 */
export const useDraft = <T>(
  value: T,
  parse: (text: string) => T,
  format: (value: T) => string,
): [string, (text: string) => void] => {
  const [draft, setDraft] = useState(() => format(value))
  const isCurrent = JSON.stringify(parse(draft)) === JSON.stringify(value)

  return [isCurrent ? draft : format(value), setDraft]
}

export const parseNumber = (text: string): number | undefined =>
  text.trim() === '' || Number.isNaN(Number(text)) ? undefined : Number(text)

export const formatNumber = (value: number | undefined): string => value?.toString() ?? ''
