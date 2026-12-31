import { createEmptyDefinition, type FormDefinition } from '../../../../src/builder/definition'

/** Reads the `definition` text of a form; an empty definition when it is absent. */
export const parseDefinition = (text: string | null | undefined): FormDefinition =>
  text ? (JSON.parse(text) as FormDefinition) : createEmptyDefinition()

/** Writes a definition as the text the server stores verbatim. */
export const serializeDefinition = ({ schema, uischema }: FormDefinition): string =>
  JSON.stringify({ schema, uischema })
