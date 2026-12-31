import {
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
} from 'react'
import { useUiText } from './text'
import { Icon } from './icons'

/** Joins class names, skipping falsy ones. */
export const cx = (...names: (string | false | null | undefined)[]): string =>
  names.filter(Boolean).join(' ')

export const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jfb-primary'

export const INPUT_CLASS = cx(
  'w-full min-w-0 rounded-md border border-jfb-border bg-jfb-surface px-3 py-1.5 text-sm text-jfb-text',
  'placeholder:text-jfb-muted [&:read-only:not(select)]:bg-jfb-raised disabled:cursor-not-allowed disabled:opacity-60',
  'aria-invalid:border-jfb-danger',
  FOCUS_RING,
)

export const CARD_CLASS = 'rounded-lg border border-jfb-border bg-jfb-surface text-jfb-text'

/** Root of every page and of the builder: text color and native widgets of the active scheme. */
export const ROOT_CLASS = 'text-jfb-text [color-scheme:var(--jfb-color-scheme)]'

const BUTTON_VARIANTS = {
  primary: 'border-jfb-primary bg-jfb-primary text-jfb-on-primary hover:opacity-90',
  danger: 'border-jfb-danger bg-jfb-danger text-jfb-on-danger hover:opacity-90',
  outline: 'border-jfb-border bg-jfb-surface text-jfb-text hover:bg-jfb-raised',
  ghost: 'border-transparent text-jfb-text hover:bg-jfb-raised',
  ghostDanger: 'border-transparent text-jfb-danger hover:bg-jfb-raised',
} as const

export type ButtonVariant = keyof typeof BUTTON_VARIANTS

export const buttonClass = (variant: ButtonVariant = 'outline', iconOnly = false): string =>
  cx(
    'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border text-sm font-medium',
    'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
    iconOnly ? 'p-1.5' : 'px-3 py-1.5',
    BUTTON_VARIANTS[variant],
    FOCUS_RING,
  )

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant
  icon?: string
  /** Accessible name of an icon-only button. */
  label?: string
}

export const Button = ({ variant, icon, label, className, children, ...props }: ButtonProps) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    {...props}
    className={cx(buttonClass(variant, !children), className)}
  >
    {icon && <Icon name={icon} />}
    {children}
  </button>
)

export interface DialogProps {
  title: string
  description?: string
  onClose: () => void
  children?: ReactNode
  footer: ReactNode
  className?: string
}

/**
 * Modal dialog, open while mounted. The native `<dialog>` traps focus and closes on Escape; focus
 * then returns to the element that had it.
 */
export const Dialog = ({
  title,
  description,
  onClose,
  children,
  footer,
  className = 'max-w-md',
}: DialogProps) => {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()

  useEffect(() => {
    const dialog = ref.current
    const previous = document.activeElement
    dialog?.showModal()

    return () => {
      dialog?.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      onCancel={(event) => {
        // A cancelled file picker inside the dialog fires the same event, which bubbles.
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        onClose()
      }}
      className={cx(
        CARD_CLASS,
        ROOT_CLASS,
        'm-auto w-full space-y-4 p-5 shadow-xl backdrop:bg-black/50',
        className,
      )}
    >
      <div className="space-y-1">
        <h2 id={`${id}-title`} className="text-base font-semibold">
          {title}
        </h2>
        {description && (
          <p id={`${id}-description`} className="text-sm text-jfb-muted">
            {description}
          </p>
        )}
      </div>
      {children}
      <div className="flex justify-end gap-2">{footer}</div>
    </dialog>
  )
}

export interface ConfirmDialogProps {
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  pending?: boolean
  onCancel: () => void
  onConfirm: () => void
}

export const ConfirmDialog = ({
  title,
  description,
  confirmLabel,
  cancelLabel,
  pending,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) => {
  const t = useUiText()

  return (
    <Dialog
      title={title}
      description={description}
      onClose={onCancel}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            {cancelLabel ?? t('jsonformsBuilder.confirm.cancel')}
          </Button>
          <Button variant="danger" disabled={pending} onClick={onConfirm}>
            {confirmLabel ?? t('jsonformsBuilder.confirm.confirm')}
          </Button>
        </>
      }
    />
  )
}

export interface TabItem {
  value: string
  label: string
  icon?: string
}

export interface TabsProps {
  items: TabItem[]
  value: string
  onChange: (value: string) => void
  children: ReactNode
  /** Rendered on the row of the tab list. */
  toolbar?: ReactNode
}

/** Tab list and the panel of the active tab, given as children. */
export const Tabs = ({ items, value, onChange, children, toolbar }: TabsProps) => {
  const id = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const active = Math.max(
    items.findIndex((item) => item.value === value),
    0,
  )

  const onKeyDown = (event: KeyboardEvent) => {
    const target = {
      ArrowRight: (active + 1) % items.length,
      ArrowLeft: (active - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[event.key]
    if (target === undefined) return

    event.preventDefault()
    onChange(items[target].value)
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[target]?.focus()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {toolbar}
        <div
          ref={listRef}
          role="tablist"
          className="flex min-w-0 flex-wrap gap-1 rounded-lg bg-jfb-raised p-1"
        >
          {items.map((item, index) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              id={`${id}-tab-${index}`}
              aria-selected={index === active}
              aria-controls={`${id}-panel`}
              tabIndex={index === active ? 0 : -1}
              onClick={() => onChange(item.value)}
              onKeyDown={onKeyDown}
              className={cx(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium',
                index === active
                  ? 'bg-jfb-surface text-jfb-text shadow-sm'
                  : 'text-jfb-muted hover:text-jfb-text',
                FOCUS_RING,
              )}
            >
              {item.icon && <Icon name={item.icon} />}
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${active}`}>
        {children}
      </div>
    </div>
  )
}
