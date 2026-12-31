import { Link } from '@inertiajs/react'
import { clearAllIds } from '@jsonforms/core'
import { JsonForms } from '@jsonforms/react'
import { useMemo, useState } from 'react'
import { type FormsShowProps, formUrls } from '../../../shared/contract'
import { parseDefinition } from '../../../shared/definition'
import { reactRenderers } from '../../renderers'
import { buttonClass, CARD_CLASS, cx } from '../../ui/components'
import { Icon } from '../../ui/icons'
import { PageFrame, usePageLocale } from './PageFrame'

// JSON Forms holds the entered data. Its change event is delayed: giving the result back could undo
// an edit made in the meantime.
const INITIAL_DATA = {}

const FormsShow = ({ form, can, locale }: FormsShowProps) => {
  const { t, translate } = usePageLocale(locale)
  const { schema, uischema } = useMemo(() => parseDefinition(form.definition), [form.definition])
  const i18n = useMemo(() => ({ locale, translate }), [locale, translate])
  const [data, setData] = useState<unknown>(INITIAL_DATA)

  // JSON Forms frees its ids on unmount, which never comes on the server.
  if (typeof window === 'undefined') clearAllIds()

  return (
    <PageFrame
      title={form.name}
      description={form.description}
      translate={translate}
      actions={
        <>
          <Link href={formUrls.index()} className={buttonClass('ghost')}>
            <Icon name="i-lucide-arrow-left" />
            {t('action.back')}
          </Link>
          {can.manage && (
            <Link href={formUrls.edit(form.id)} className={buttonClass()}>
              <Icon name="i-lucide-square-pen" />
              {t('action.edit')}
            </Link>
          )}
        </>
      }
    >
      <div className={cx(CARD_CLASS, 'p-4')}>
        <JsonForms
          schema={schema}
          uischema={uischema}
          data={INITIAL_DATA}
          renderers={reactRenderers}
          i18n={i18n}
          onChange={(state) => setData(state.data)}
        />
      </div>
      <section aria-label={t('show.data')} className={CARD_CLASS}>
        <h2 className="border-b border-jfb-border px-4 py-3 text-sm font-semibold">
          {t('show.data')}
        </h2>
        <pre className="overflow-x-auto p-4 text-xs">{JSON.stringify(data, null, 2)}</pre>
      </section>
    </PageFrame>
  )
}

export default FormsShow
