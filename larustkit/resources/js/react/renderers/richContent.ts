import { Extension, generateHTML, generateJSON, getSchema, type JSONContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'

const ALIGNMENTS = ['left', 'center', 'right', 'justify']

/** Keeps the alignment written by the Vue editor; this one has no button to change it. */
const TextAlign = Extension.create({
  name: 'textAlign',
  addGlobalAttributes: () => [
    {
      types: ['heading', 'paragraph'],
      attributes: {
        textAlign: {
          default: null,
          parseHTML: ({ style }) => (ALIGNMENTS.includes(style.textAlign) ? style.textAlign : null),
          renderHTML: ({ textAlign }) =>
            ALIGNMENTS.includes(textAlign) ? { style: `text-align: ${textAlign}` } : {},
        },
      },
    },
  ],
})

export const EXTENSIONS = [StarterKit.configure({ link: { openOnClick: false } }), TextAlign]

const schema = getSchema(EXTENSIONS)

const hasUnknownAttributes = (node: JSONContent): boolean => {
  const { attrs: known } =
    (schema.nodes[node.type ?? ''] ?? schema.marks[node.type ?? ''])?.spec ?? {}

  return (
    Object.entries(node.attrs ?? {}).some(
      ([name, value]) => value !== null && value !== undefined && !(known && name in known),
    ) || [...(node.marks ?? []), ...(node.content ?? [])].some(hasUnknownAttributes)
  )
}

/** Every `name=value` of the elements, and every declaration of their `style`. */
const attributesOf = (html: string): string[] =>
  [...new DOMParser().parseFromString(html, 'text/html').body.querySelectorAll('*')].flatMap(
    (element) =>
      [...element.attributes].flatMap(({ name, value }) => {
        if (!value) return []
        if (name !== 'style') return [`${name}=${value}`]
        const { style } = element as HTMLElement
        return Array.from(style, (property) => `${property}:${style.getPropertyValue(property)}`)
      }),
  )

/**
 * Whether the editor would silently drop attributes of this content (`data-type`, a style…) on the
 * next edit. Unknown nodes and tags are reported by Tiptap's own content check.
 */
export const losesAttributes = (content: unknown): boolean => {
  try {
    if (typeof content !== 'string') return hasUnknownAttributes((content ?? {}) as JSONContent)

    const kept = attributesOf(generateHTML(generateJSON(content, EXTENSIONS), EXTENSIONS))
    return attributesOf(content).some((attribute) => {
      const index = kept.indexOf(attribute)
      if (index >= 0) kept.splice(index, 1)
      return index < 0
    })
  } catch {
    // Malformed content, such as a `content` that is not a list.
    return true
  }
}
