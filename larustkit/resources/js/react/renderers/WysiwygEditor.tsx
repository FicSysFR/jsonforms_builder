import { type Content, type Editor, EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { useEffect, useRef, useState } from 'react'
import type { UiText } from '../../../../../src/builder/neutral'
import { Button, cx } from '../ui/components'
import { extraText } from '../ui/text'
import { EXTENSIONS, losesAttributes } from './richContent'

export interface WysiwygEditorProps {
  value: unknown
  contentType: 'json' | 'html'
  editable: boolean
  label: string
  describedBy?: string
  invalid: boolean
  onChange: (value: unknown) => void
  onBlur: () => void
  t: UiText
}

/** What Tiptap can read: HTML text or a `doc` node. A new object field starts as `{}`. */
const toContent = (value: unknown): Content =>
  typeof value === 'string' || (value as { type?: string } | null)?.type === 'doc'
    ? (value as Content)
    : ''

const Toolbar = ({ editor, t }: { editor: Editor; t: UiText }) => {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
      strike: editor.isActive('strike'),
      heading2: editor.isActive('heading', { level: 2 }),
      heading3: editor.isActive('heading', { level: 3 }),
      bulletList: editor.isActive('bulletList'),
      orderedList: editor.isActive('orderedList'),
      blockquote: editor.isActive('blockquote'),
      codeBlock: editor.isActive('codeBlock'),
    }),
  })
  const chain = () => editor.chain().focus()

  const toggles = [
    ['bold', 'i-lucide-bold', t('jsonformsBuilder.wysiwyg.bold'), () => chain().toggleBold()],
    [
      'italic',
      'i-lucide-italic',
      t('jsonformsBuilder.wysiwyg.italic'),
      () => chain().toggleItalic(),
    ],
    [
      'underline',
      'i-lucide-underline',
      t('jsonformsBuilder.wysiwyg.underline'),
      () => chain().toggleUnderline(),
    ],
    [
      'strike',
      'i-lucide-strikethrough',
      t('jsonformsBuilder.wysiwyg.strike'),
      () => chain().toggleStrike(),
    ],
    [
      'heading2',
      'i-lucide-heading-2',
      t('jsonformsBuilder.wysiwyg.heading', { level: 2 }),
      () => chain().toggleHeading({ level: 2 }),
    ],
    [
      'heading3',
      'i-lucide-heading-3',
      t('jsonformsBuilder.wysiwyg.heading', { level: 3 }),
      () => chain().toggleHeading({ level: 3 }),
    ],
    [
      'bulletList',
      'i-lucide-list',
      t('jsonformsBuilder.wysiwyg.bulletList'),
      () => chain().toggleBulletList(),
    ],
    [
      'orderedList',
      'i-lucide-list-ordered',
      t('jsonformsBuilder.wysiwyg.orderedList'),
      () => chain().toggleOrderedList(),
    ],
    [
      'blockquote',
      'i-lucide-quote',
      t('jsonformsBuilder.wysiwyg.blockquote'),
      () => chain().toggleBlockquote(),
    ],
    [
      'codeBlock',
      'i-lucide-code',
      t('jsonformsBuilder.wysiwyg.codeBlock'),
      () => chain().toggleCodeBlock(),
    ],
  ] as const

  return (
    <div className="flex flex-wrap gap-0.5 border-b border-jfb-border p-1">
      <Button
        variant="ghost"
        icon="i-lucide-undo-2"
        label={t('jsonformsBuilder.wysiwyg.undo')}
        disabled={!state.canUndo}
        onClick={() => chain().undo().run()}
      />
      <Button
        variant="ghost"
        icon="i-lucide-redo-2"
        label={t('jsonformsBuilder.wysiwyg.redo')}
        disabled={!state.canRedo}
        onClick={() => chain().redo().run()}
      />
      {toggles.map(([name, icon, label, toggle]) => (
        <Button
          key={name}
          variant="ghost"
          icon={icon}
          label={label}
          aria-pressed={state[name]}
          className="aria-pressed:text-jfb-primary"
          onClick={() => toggle().run()}
        />
      ))}
    </div>
  )
}

const WysiwygEditor = ({
  value,
  contentType,
  editable,
  label,
  describedBy,
  invalid,
  onChange,
  onBlur,
  t,
}: WysiwygEditorProps) => {
  const [unreadable, setUnreadable] = useState(() => losesAttributes(value))
  // Tells the echo of our own edits from data changed elsewhere (undo, moved row, rule).
  const known = useRef(JSON.stringify(value))

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: toContent(value),
    editable,
    immediatelyRender: false,
    // Content with nodes this editor lacks would be emptied, then lost on the next edit.
    enableContentCheck: true,
    onContentError: () => setUnreadable(true),
    onUpdate: ({ editor }) => {
      const next = editor.isEmpty
        ? undefined
        : contentType === 'html'
          ? editor.getHTML()
          : editor.getJSON()
      known.current = JSON.stringify(next)
      onChange(next)
    },
    onBlur,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
        ...(describedBy && { 'aria-describedby': describedBy }),
        ...(invalid && { 'aria-invalid': 'true' }),
        class: cx(
          'min-h-40 space-y-2 p-3 text-sm focus:outline-none',
          '[&_h1]:text-xl [&_h1]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold',
          '[&_ul]:list-disc [&_ul]:ps-6 [&_ol]:list-decimal [&_ol]:ps-6',
          '[&_blockquote]:border-s-2 [&_blockquote]:border-jfb-border [&_blockquote]:ps-3',
          '[&_pre]:rounded-md [&_pre]:bg-jfb-raised [&_pre]:p-3 [&_code]:font-mono [&_a]:underline',
        ),
      },
    },
  })

  useEffect(() => {
    editor?.setEditable(editable, false)
  }, [editor, editable])

  useEffect(() => {
    const serialized = JSON.stringify(value)
    if (!editor || serialized === known.current) return
    known.current = serialized

    try {
      editor.commands.setContent(toContent(value), {
        emitUpdate: false,
        errorOnInvalidContent: true,
      })
      setUnreadable(losesAttributes(value))
    } catch {
      setUnreadable(true)
    }
  }, [editor, value])

  if (unreadable) {
    return (
      <div className="space-y-2">
        <p role="note" className="text-xs text-jfb-danger">
          {extraText(t, 'unsupportedContent')}
        </p>
        <pre className="max-h-60 overflow-auto rounded-md bg-jfb-raised p-3 text-xs whitespace-pre-wrap">
          {typeof value === 'string' ? value : JSON.stringify(value, null, 2)}
        </pre>
      </div>
    )
  }

  return (
    <div
      className={cx(
        'rounded-md border bg-jfb-surface has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-jfb-primary',
        invalid ? 'border-jfb-danger' : 'border-jfb-border',
        !editable && 'opacity-60',
      )}
    >
      {editor && editable && <Toolbar editor={editor} t={t} />}
      <EditorContent editor={editor} />
    </div>
  )
}

export default WysiwygEditor
