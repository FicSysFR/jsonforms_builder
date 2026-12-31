// biome-ignore-all lint/suspicious/noArrayIndexKey: elements have no identity besides their rank

import type { ControlElement, JsonSchema, UISchemaElement } from '@jsonforms/core'
import { type DragEvent, useState } from 'react'
import {
  type DropEvent,
  type ElementPath,
  getSchemaPropertyAtPath,
  isSamePath,
  propertyPathFromScope,
  readDragPayload,
  type UiText,
  writeDragPayload,
} from '../../../../../src/builder/neutral'
import { Button, cx, FOCUS_RING } from '../ui/components'
import { Icon } from '../ui/icons'

export const NODE_ICONS: Record<string, string> = {
  Control: 'i-lucide-square-pen',
  VerticalLayout: 'i-lucide-rows-2',
  HorizontalLayout: 'i-lucide-columns-2',
  Group: 'i-lucide-square-dashed',
  Categorization: 'i-lucide-panels-top-left',
  Category: 'i-lucide-panel-top',
  Label: 'i-lucide-heading',
  ListWithDetail: 'i-lucide-panel-left',
}

export const childrenOf = (element: UISchemaElement | undefined): UISchemaElement[] | undefined =>
  (element as { elements?: UISchemaElement[] } | undefined)?.elements

/** Label of a tree node; that of a `Control` is the `title` of its property. */
export const nodeLabel = (element: UISchemaElement, schema: JsonSchema): string => {
  const { label, text, scope } = element as ControlElement & { text?: string }
  const path = propertyPathFromScope(scope)

  return (
    (typeof label === 'string' ? label : undefined) ??
    text ??
    (path && getSchemaPropertyAtPath(schema, path)?.title) ??
    path?.at(-1) ??
    element.type
  )
}

export interface DropZoneProps {
  parentPath: ElementPath
  index: number
  onDrop: (event: DropEvent) => void
  className: string
  idleClass: string
  activeClass: string
  children?: string
}

/** Area accepting a palette entry or a moved element. */
export const DropZone = ({
  parentPath,
  index,
  onDrop,
  className,
  idleClass,
  activeClass,
  children,
}: DropZoneProps) => {
  const [isOver, setIsOver] = useState(false)

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: pointer shortcut of the buttons
    <div
      data-drop={[...parentPath, index].join('.')}
      className={cx('rounded transition-colors', className, isOver ? activeClass : idleClass)}
      onDragOver={(event) => {
        event.preventDefault()
        setIsOver(true)
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(event: DragEvent) => {
        event.preventDefault()
        setIsOver(false)
        const payload = readDragPayload(event.nativeEvent)
        if (payload) onDrop({ payload, parentPath, index })
      }}
    >
      {children}
    </div>
  )
}

const INSIDE_ZONE = {
  idleClass: 'border-jfb-border text-jfb-muted',
  activeClass: 'border-jfb-primary text-jfb-primary',
}

/** Dashed zone filling a container, or the end of the form. */
export const InsideDropZone = ({
  className = 'py-2',
  ...props
}: Omit<DropZoneProps, 'className' | 'idleClass' | 'activeClass'> & { className?: string }) => (
  <DropZone
    {...props}
    {...INSIDE_ZONE}
    className={cx('border border-dashed text-center text-xs', className)}
  />
)

export interface BuilderNodeProps {
  element: UISchemaElement
  path: ElementPath
  isLast: boolean
  schema: JsonSchema
  selectedPath: ElementPath | null
  onSelect: (path: ElementPath | null) => void
  onRemove: (path: ElementPath) => void
  onShift: (path: ElementPath, delta: number) => void
  onDrop: (event: DropEvent) => void
  t: UiText
}

/** Element of the edited form, with its children. */
export const BuilderNode = ({ element, path, isLast, ...context }: BuilderNodeProps) => {
  const { schema, selectedPath, onSelect, onRemove, onShift, onDrop, t } = context
  const index = path[path.length - 1]
  const children = childrenOf(element)
  const isHorizontal = element.type === 'HorizontalLayout'
  const isSelected = !!selectedPath && isSamePath(selectedPath, path)
  const label = nodeLabel(element, schema)

  const siblingZone = {
    parentPath: path.slice(0, -1),
    onDrop,
    className: 'h-2',
    idleClass: 'bg-transparent',
    activeClass: 'bg-jfb-primary',
  }

  return (
    <li className="min-w-0">
      <DropZone {...siblingZone} index={index} />
      {/* biome-ignore lint/a11y/noStaticElementInteractions: pointer shortcut of the buttons */}
      <div
        draggable
        data-node={path.join('.')}
        className={cx(
          'rounded-md border bg-jfb-surface transition-colors',
          isSelected ? 'border-jfb-primary' : 'border-jfb-border',
        )}
        onDragStart={(event) => {
          event.stopPropagation()
          writeDragPayload(event.nativeEvent, { kind: 'move', path })
        }}
      >
        <div className="flex items-center gap-1 p-1">
          <button
            type="button"
            aria-pressed={isSelected}
            className={cx(
              'flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md p-1 text-start text-sm',
              FOCUS_RING,
            )}
            onClick={() => onSelect(isSelected ? null : path)}
          >
            <Icon
              name="i-lucide-grip-vertical"
              className="size-4 shrink-0 cursor-grab text-jfb-muted"
            />
            <Icon
              name={NODE_ICONS[element.type] ?? 'i-lucide-box'}
              className={cx('size-4 shrink-0', isSelected ? 'text-jfb-primary' : 'text-jfb-muted')}
            />
            <span className="truncate">{label}</span>
            {element.type !== 'Control' && (
              <span className="shrink-0 rounded bg-jfb-raised px-1.5 text-xs text-jfb-muted">
                {element.type}
              </span>
            )}
          </button>
          <Button
            variant="ghost"
            icon="i-lucide-chevron-up"
            label={`${t('jsonformsBuilder.builder.node.moveUp')} — ${label}`}
            disabled={index === 0}
            onClick={() => onShift(path, -1)}
          />
          <Button
            variant="ghost"
            icon="i-lucide-chevron-down"
            label={`${t('jsonformsBuilder.builder.node.moveDown')} — ${label}`}
            disabled={isLast}
            onClick={() => onShift(path, 1)}
          />
          <Button
            variant="ghostDanger"
            icon="i-lucide-trash-2"
            label={`${t('jsonformsBuilder.builder.node.remove')} — ${label}`}
            onClick={() => onRemove(path)}
          />
        </div>

        {children && (
          <div className="px-2 pb-2">
            {children.length > 0 && (
              <ul className={isHorizontal ? 'flex flex-wrap gap-2' : undefined}>
                {children.map((child, childIndex) => (
                  <BuilderNode
                    key={childIndex}
                    {...context}
                    element={child}
                    path={[...path, childIndex]}
                    isLast={childIndex === children.length - 1}
                  />
                ))}
              </ul>
            )}
            <InsideDropZone parentPath={path} index={children.length} onDrop={onDrop}>
              {t('jsonformsBuilder.builder.node.dropInside')}
            </InsideDropZone>
          </div>
        )}
      </div>
      {isLast && <DropZone {...siblingZone} index={index + 1} />}
    </li>
  )
}
