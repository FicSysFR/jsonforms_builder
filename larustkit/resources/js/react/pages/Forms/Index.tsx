import { Link, router } from '@inertiajs/react'
import { useState } from 'react'
import { type FormSummary, type FormsIndexProps, formUrls } from '../../../shared/contract'
import { resolveLocale } from '../../renderers/CalendarGrid'
import { Button, buttonClass, CARD_CLASS, ConfirmDialog, cx } from '../../ui/components'
import { Icon } from '../../ui/icons'
import { useIsHydrated } from '../../ui/useIsHydrated'
import { PageFrame, usePageLocale } from './PageFrame'

const FormsIndex = ({ forms, can, locale }: FormsIndexProps) => {
  const { t, translate } = usePageLocale(locale)
  const isHydrated = useIsHydrated()
  const [removed, setRemoved] = useState<FormSummary>()
  const [pending, setPending] = useState(false)

  const formatDate = (value: string) => {
    const date = new Date(value)
    return Number.isNaN(date.getTime())
      ? value
      : new Intl.DateTimeFormat(resolveLocale(locale), {
          dateStyle: 'medium',
          timeStyle: 'short',
          // The server does not know the time zone of the browser.
          timeZone: isHydrated ? undefined : 'UTC',
        }).format(date)
  }

  const remove = ({ id }: FormSummary) =>
    router.delete(formUrls.destroy(id), {
      preserveScroll: true,
      onStart: () => setPending(true),
      onFinish: () => {
        setPending(false)
        setRemoved(undefined)
      },
    })

  return (
    <PageFrame
      title={t('index.title')}
      translate={translate}
      actions={
        can.manage && (
          <Link href={formUrls.create()} className={buttonClass('primary')}>
            <Icon name="i-lucide-plus" />
            {t('index.create')}
          </Link>
        )
      }
    >
      {forms.length ? (
        <div className={cx(CARD_CLASS, 'overflow-x-auto')}>
          <table className="w-full text-start text-sm">
            <thead className="border-b border-jfb-border text-jfb-muted">
              <tr>
                <th scope="col" className="px-4 py-2 text-start font-medium">
                  {t('index.name')}
                </th>
                <th scope="col" className="px-4 py-2 text-start font-medium">
                  {t('index.description')}
                </th>
                <th scope="col" className="px-4 py-2 text-start font-medium">
                  {t('index.updatedAt')}
                </th>
                {can.manage && (
                  <th scope="col" className="px-4 py-2 text-end font-medium">
                    {t('index.actions')}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-jfb-border">
              {forms.map((form) => (
                <tr key={form.id}>
                  <td className="px-4 py-2 font-medium">
                    <Link
                      href={formUrls.show(form.id)}
                      className="text-jfb-primary hover:underline"
                    >
                      {form.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-jfb-muted">{form.description}</td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    <time dateTime={form.updated_at}>{formatDate(form.updated_at)}</time>
                  </td>
                  {can.manage && (
                    <td className="px-4 py-2">
                      <div className="flex justify-end gap-1">
                        <Link
                          href={formUrls.edit(form.id)}
                          className={buttonClass('ghost', true)}
                          title={t('action.edit')}
                          aria-label={`${t('action.edit')} — ${form.name}`}
                        >
                          <Icon name="i-lucide-square-pen" />
                        </Link>
                        <Button
                          variant="ghostDanger"
                          icon="i-lucide-trash-2"
                          label={`${t('action.delete')} — ${form.name}`}
                          onClick={() => setRemoved(form)}
                        />
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={cx(CARD_CLASS, 'p-8 text-center text-sm text-jfb-muted')}>
          {t('index.empty')}
        </p>
      )}

      {removed && (
        <ConfirmDialog
          title={t('delete.title')}
          description={t('delete.description', { name: removed.name })}
          confirmLabel={t('action.delete')}
          cancelLabel={t('action.cancel')}
          pending={pending}
          onCancel={() => setRemoved(undefined)}
          onConfirm={() => remove(removed)}
        />
      )}
    </PageFrame>
  )
}

export default FormsIndex
