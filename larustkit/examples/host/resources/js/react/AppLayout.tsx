import { Link, usePage } from '@inertiajs/react'
import type { ReactNode } from 'react'
import { demoLabels, HOME, type HostProps, ROLES, roleUrl } from '../demo'

export const AppLayout = ({ children }: { children: ReactNode }) => {
  const { larustkit, locale } = usePage<HostProps>().props
  const labels = demoLabels(locale)

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href={HOME} className="font-semibold">
            JSON Forms Builder <span className="font-normal text-slate-500">React</span>
          </Link>
          <nav aria-label={labels.role} className="flex gap-1 text-sm">
            {ROLES.map((role) => (
              <Link
                key={role}
                href={roleUrl(role)}
                method="post"
                as="button"
                aria-pressed={larustkit?.user?.id === role}
                className="cursor-pointer rounded-md px-3 py-1 text-slate-600 hover:bg-slate-100 aria-pressed:bg-slate-900 aria-pressed:text-white"
              >
                {labels[role]}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl py-2">{children}</main>
    </div>
  )
}
