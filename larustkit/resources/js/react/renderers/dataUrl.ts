export interface StoredFile {
  name?: string
  mime?: string
  /** Bytes, when the stored value is a base64 data URL. */
  size?: number
}

/** Reads what a stored `data:<mime>[;name=…];base64,…` says about its file. */
export const describeDataUrl = (value: string): StoredFile => {
  const match = /^data:([^;,]*)((?:;[^;,]*)*),/.exec(value)
  if (!match) return { name: value }

  const params = match[2].split(';')
  const rawName = params.find((param) => param.startsWith('name='))?.slice(5)
  let name = rawName
  try {
    name = rawName && decodeURIComponent(rawName)
  } catch {
    // A lone `%`: shown as it is.
  }

  const payload = value.length - match[0].length
  const padding = /=*$/.exec(value.slice(-2))?.[0].length ?? 0
  return {
    name,
    mime: match[1],
    size: params.includes('base64') ? Math.floor((payload * 3) / 4) - padding : undefined,
  }
}

/** Data URL of a file. Its name goes to the `name` parameter: a string has no other place for it. */
export const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => {
      const payload = String(reader.result).split(',')[1] ?? ''
      const mime = file.type || 'application/octet-stream'
      resolve(`data:${mime};name=${encodeURIComponent(file.name)};base64,${payload}`)
    }
    reader.readAsDataURL(file)
  })

/** Browsers only apply `accept` to the file picker, not to dropped files. */
export const matchesAccept = (file: File, accept: string | undefined): boolean =>
  !accept ||
  accept.split(',').some((entry) => {
    const rule = entry.trim().toLowerCase()
    if (rule === '*' || rule === '*/*') return true
    if (rule.startsWith('.')) return file.name.toLowerCase().endsWith(rule)
    return rule.endsWith('/*') ? file.type.startsWith(rule.slice(0, -1)) : file.type === rule
  })
