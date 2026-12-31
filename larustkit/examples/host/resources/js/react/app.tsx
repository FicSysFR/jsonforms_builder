import { createInertiaApp } from '@inertiajs/react'
import { pages } from '@ficsysfr/jsonforms_builder-larustkit/react'
import { createResolver } from '../pages'
import { AppLayout } from './AppLayout'
import './app.css'

void createInertiaApp({
  resolve: createResolver(pages, 'tsx'),
  layout: () => AppLayout,
})
