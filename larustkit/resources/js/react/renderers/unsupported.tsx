import type { UISchemaElement } from '@jsonforms/core'
import { extraText, useUiText } from '../ui/text'

export const UnsupportedNotice = ({ type }: { type: string }) => (
  <p
    role="note"
    className="rounded-md border border-dashed border-jfb-danger p-3 text-sm text-jfb-danger"
  >
    {extraText(useUiText(), 'unsupportedElement', { type })}
  </p>
)

/** Shown for an element no other renderer takes, so that a form never hides part of itself. */
export const UnsupportedElement = ({ uischema }: { uischema: UISchemaElement }) => {
  const scope = (uischema as { scope?: string }).scope

  return <UnsupportedNotice type={scope ? `${uischema.type} (${scope})` : uischema.type} />
}
