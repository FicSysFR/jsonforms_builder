import { type ChangeEvent, useId, useRef, useState } from 'react'
import {
  FormImportError,
  type FormImportResult,
  parseFormImport,
  type UiText,
} from '../../../../../src/builder/neutral'
import { Button, cx, Dialog, INPUT_CLASS } from '../ui/components'

const PLACEHOLDER = `{
  "schema": { "type": "object", "properties": { … } },
  "uischema": { "type": "VerticalLayout", "elements": [ … ] },
  "data": { … }
}`

export interface ImportDialogProps {
  onClose: () => void
  onImport: (result: FormImportResult) => void
  t: UiText
}

/** Replaces the form with a pasted or loaded JSON document. */
export const ImportDialog = ({ onClose, onImport, t }: ImportDialogProps) => {
  const id = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  const submit = () => {
    try {
      onImport(parseFormImport(text, t))
    } catch (cause) {
      setError(
        cause instanceof FormImportError
          ? cause.message
          : t('jsonformsBuilder.builder.import.failed'),
      )
    }
  }

  const onFile = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0]
    // Lets the same file be loaded again once fixed.
    target.value = ''
    if (!file) return

    try {
      setText(await file.text())
      setError('')
    } catch {
      setError(t('jsonformsBuilder.builder.import.readFailed'))
    }
  }

  return (
    <Dialog
      title={t('jsonformsBuilder.builder.import.title')}
      description={t('jsonformsBuilder.builder.import.description')}
      className="max-w-2xl"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('jsonformsBuilder.builder.import.cancel')}
          </Button>
          <Button variant="primary" disabled={!text.trim()} onClick={submit}>
            {t('jsonformsBuilder.builder.import.submit')}
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button icon="i-lucide-file-up" onClick={() => fileInput.current?.click()}>
          {t('jsonformsBuilder.builder.import.loadFile')}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          aria-label={t('jsonformsBuilder.builder.import.loadFile')}
          className="hidden"
          onChange={onFile}
        />
        <p className="text-xs text-jfb-muted">{t('jsonformsBuilder.builder.import.fileHint')}</p>
      </div>
      <div className="space-y-1">
        <label htmlFor={id} className="block text-sm font-medium">
          JSON
        </label>
        <textarea
          id={id}
          rows={14}
          spellCheck={false}
          placeholder={PLACEHOLDER}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cx(INPUT_CLASS, 'font-mono')}
          value={text}
          onChange={({ target }) => {
            setText(target.value)
            setError('')
          }}
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="text-xs text-jfb-danger">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  )
}
