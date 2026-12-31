// biome-ignore-all lint/suspicious/noArrayIndexKey: rows have no identity besides their rank

import type { JsonSchema } from '@jsonforms/core'
import { useEffect, useRef, useState } from 'react'
import type { UiText } from '../../../../../src/builder/neutral'
import { Button, cx } from '../ui/components'
import { Icon } from '../ui/icons'
import { describeDataUrl, fileToDataUrl, matchesAccept } from './dataUrl'
import { asString, type ControlRendererProps, Field, useControl } from './useControl'

type FileSchema = JsonSchema & { contentMediaType?: string }

const formatSize = (bytes: number, t: UiText): string => {
  const units = t('jsonformsBuilder.file.units').split(',')
  const unit = Math.min(bytes ? Math.floor(Math.log2(bytes) / 10) : 0, units.length - 1)
  const value = bytes / 1024 ** unit
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`
}

/** File kept in the data as a data URL; an `array` schema takes several. */
export const FileControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { data, options, locked, inputProps, t } = control
  const schema = control.schema as FileSchema
  const [failed, setFailed] = useState(false)
  const [isOver, setIsOver] = useState(false)

  const multiple = schema.type === 'array'
  const urls = (Array.isArray(data) ? data : [data]).filter(
    (entry): entry is string => typeof entry === 'string' && !!entry,
  )
  const accept =
    asString(options.accept) ??
    schema.contentMediaType ??
    (schema.items as FileSchema | undefined)?.contentMediaType
  const total = urls.reduce((sum, url) => sum + (describeDataUrl(url).size ?? 0), 0)

  // Files are read asynchronously: append to the list as it is once they are.
  const latest = useRef(urls)
  useEffect(() => {
    latest.current = urls
  })

  const store = (next: string[]) => {
    control.setValue(next.length ? (multiple ? next : next[0]) : undefined)
  }

  const addFiles = async (files: File[]) => {
    const accepted = files.filter((file) => matchesAccept(file, accept))
    if (locked || !accepted.length) return

    setFailed(false)
    try {
      const added = await Promise.all(
        (multiple ? accepted : accepted.slice(0, 1)).map(fileToDataUrl),
      )
      store(multiple ? [...latest.current, ...added] : added)
    } catch {
      setFailed(true)
    }
  }

  return (
    <Field control={control}>
      <label
        className={cx(
          'flex flex-col items-center gap-1 rounded-md border border-dashed p-4 text-center text-sm',
          'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-jfb-primary',
          locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-jfb-raised',
          isOver
            ? 'border-jfb-primary'
            : control.errors
              ? 'border-jfb-danger'
              : 'border-jfb-border',
        )}
        onDragOver={(event) => {
          event.preventDefault()
          setIsOver(true)
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(event) => {
          event.preventDefault()
          setIsOver(false)
          void addFiles([...event.dataTransfer.files])
        }}
      >
        <Icon name="i-lucide-upload" className="size-5 text-jfb-muted" />
        <span className="font-medium">
          {asString(options.dropLabel) ?? t('jsonformsBuilder.file.drop')}
        </span>
        <span className="text-xs text-jfb-muted">
          {asString(options.dropDescription) ?? accept ?? t('jsonformsBuilder.file.browse')}
        </span>
        <input
          type="file"
          id={inputProps.id}
          aria-label={inputProps['aria-label']}
          aria-invalid={inputProps['aria-invalid']}
          aria-describedby={inputProps['aria-describedby']}
          onBlur={inputProps.onBlur}
          accept={accept}
          multiple={multiple}
          disabled={locked}
          className="sr-only"
          onChange={({ target }) => {
            const files = [...(target.files ?? [])]
            // Lets the same file be picked again after its removal.
            target.value = ''
            void addFiles(files)
          }}
        />
      </label>
      {urls.length > 0 && (
        <ul className={cx('grid gap-1', options.layout === 'grid' && 'sm:grid-cols-2')}>
          {urls.map((url, index) => (
            <li
              key={`${index}-${url.length}`}
              className="flex items-center gap-2 rounded-md bg-jfb-raised ps-3 text-sm"
            >
              <span className="min-w-0 flex-1 truncate">
                {describeDataUrl(url).name ?? t('jsonformsBuilder.file.defaultName')}
              </span>
              <Button
                variant="ghostDanger"
                icon="i-lucide-trash-2"
                label={t('jsonformsBuilder.array.remove')}
                disabled={locked}
                onClick={() => store(urls.filter((_, i) => i !== index))}
              />
            </li>
          ))}
        </ul>
      )}
      {total > 0 && (
        <p className="text-xs text-jfb-muted tabular-nums">
          {t(
            urls.length > 1
              ? 'jsonformsBuilder.file.count.other'
              : 'jsonformsBuilder.file.count.one',
            { count: urls.length, size: formatSize(total, t) },
          )}
        </p>
      )}
      {failed && (
        <p role="alert" className="text-xs text-jfb-danger">
          {t('jsonformsBuilder.file.readError')}
        </p>
      )}
    </Field>
  )
}
