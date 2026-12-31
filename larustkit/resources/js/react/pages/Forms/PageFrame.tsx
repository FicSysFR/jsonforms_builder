import { Head } from '@inertiajs/react'
import { type ReactNode, useMemo } from 'react'
import { createJsonFormsTranslator } from '../../../../../../src/builder/neutral'
import { createPageText, type PageText } from '../../../shared/messages'
import { cx, ROOT_CLASS } from '../../ui/components'
import { UiTranslatorContext } from '../../ui/text'

/** Texts of a page, and the translator its forms use. */
export const usePageLocale = (locale: string) =>
  useMemo(
    (): { t: PageText; translate: ReturnType<typeof createJsonFormsTranslator> } => ({
      t: createPageText(locale),
      translate: createJsonFormsTranslator({ locale }),
    }),
    [locale],
  )

export interface PageFrameProps {
  title: string
  description?: string | null
  actions?: ReactNode
  translate: ReturnType<typeof createJsonFormsTranslator>
  children: ReactNode
}

/** Title and actions of a page. The host adds its own layout around it. */
export const PageFrame = ({ title, description, actions, translate, children }: PageFrameProps) => (
  <UiTranslatorContext.Provider value={translate}>
    <Head title={title} />
    <div className={cx(ROOT_CLASS, 'space-y-6 p-4')}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl font-semibold break-words">{title}</h1>
          {description && <p className="text-sm text-jfb-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  </UiTranslatorContext.Provider>
)
