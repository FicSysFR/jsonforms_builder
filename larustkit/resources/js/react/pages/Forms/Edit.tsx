import { Link, useForm } from '@inertiajs/react'
import {
  type ComponentProps,
  type SubmitEvent,
  type ReactNode,
  useId,
  useMemo,
  useState,
} from 'react'
import {
  type FormErrors,
  type FormPayload,
  type FormsEditProps,
  formUrls,
} from '../../../shared/contract'
import { parseDefinition, serializeDefinition } from '../../../shared/definition'
import { FormBuilder } from '../../builder/FormBuilder'
import { Button, buttonClass, INPUT_CLASS } from '../../ui/components'
import { Icon } from '../../ui/icons'
import { PageFrame, usePageLocale } from './PageFrame'
import { useUnsavedGuard } from './useUnsavedGuard'

const TextField = ({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: (props: ComponentProps<'input'> & ComponentProps<'textarea'>) => ReactNode
}) => {
  const id = useId()

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        className: INPUT_CLASS,
        'aria-invalid': !!error,
        'aria-describedby': error ? `${id}-error` : undefined,
      })}
      {error && (
        <p id={`${id}-error`} className="text-sm text-jfb-danger">
          {error}
        </p>
      )}
    </div>
  )
}

const FormsEdit = ({ form, can, locale }: FormsEditProps) => {
  const { t, translate } = usePageLocale(locale)
  const formId = useId()
  // Read once: afterwards the builder holds the form being edited.
  const [initial] = useState(() => parseDefinition(form?.definition))
  // Version the edits are based on. Only a successful save moves it: taking it from the props
  // that come back with a conflict would let the next save overwrite the other person's work.
  const [version, setVersion] = useState(form?.version)

  const { data, setData, setDefaults, transform, submit, processing, isDirty, ...inertia } =
    useForm({
      name: form?.name ?? '',
      description: form?.description ?? '',
      definition: serializeDefinition(initial),
    })
  const errors = inertia.errors as FormErrors

  const guard = useUnsavedGuard(isDirty && can.manage, t('edit.unsaved'))

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (processing) return

    const submitted = data
    transform(
      ({ name, description, definition }): FormPayload => ({
        name,
        description: description.trim() ? description : null,
        definition,
        ...(form && { version }),
      }),
    )
    guard.allow(() =>
      submit(form ? 'put' : 'post', form ? formUrls.update(form.id) : formUrls.store(), {
        preserveScroll: true,
        // Also for a creation: what was typed meanwhile and the undo history stay.
        preserveState: true,
        onSuccess: (page) => {
          // What was typed while saving stays unsaved.
          setDefaults(submitted)
          const saved = (page.props as Partial<FormsEditProps>).form
          if (saved) setVersion(saved.version)
        },
      }),
    )
  }

  const title = t(form ? 'edit.title' : 'edit.createTitle')
  const alerts = [errors.version, errors.definition].filter(Boolean)
  // The builder stays out of `<form>`: Enter in its fields must not save.
  const onDefinition = useMemo(
    () => (definition: Parameters<typeof serializeDefinition>[0]) =>
      setData('definition', serializeDefinition(definition)),
    [setData],
  )

  return (
    <PageFrame
      title={title}
      translate={translate}
      actions={
        <>
          <Link href={formUrls.index()} className={buttonClass('ghost')}>
            <Icon name="i-lucide-arrow-left" />
            {t('action.back')}
          </Link>
          {can.manage && (
            <Button type="submit" form={formId} variant="primary" disabled={processing}>
              {t('action.save')}
            </Button>
          )}
        </>
      }
    >
      {alerts.map((message) => (
        <p
          key={message}
          role="alert"
          className="rounded-md border border-jfb-danger p-3 text-sm text-jfb-danger"
        >
          {message}
        </p>
      ))}

      <form id={formId} onSubmit={onSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TextField label={t('edit.name')} error={errors.name}>
          {(props) => (
            <input
              {...props}
              type="text"
              aria-required="true"
              value={data.name}
              onChange={({ target }) => setData('name', target.value)}
            />
          )}
        </TextField>
        <TextField label={t('edit.description')} error={errors.description}>
          {(props) => (
            <textarea
              {...props}
              rows={2}
              value={data.description}
              onChange={({ target }) => setData('description', target.value)}
            />
          )}
        </TextField>
      </form>

      <FormBuilder value={initial} onChange={onDefinition} translate={translate} locale={locale} />
    </PageFrame>
  )
}

export default FormsEdit
