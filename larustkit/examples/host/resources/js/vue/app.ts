import { createInertiaApp } from '@inertiajs/vue3'
import ui from '@nuxt/ui/vue-plugin'
import { pages } from '@ficsysfr/jsonforms_builder-larustkit/vue'
import { createResolver } from '../pages'
import AppLayout from './AppLayout.vue'
import './app.css'

void createInertiaApp({
  resolve: createResolver(pages, 'vue'),
  layout: () => AppLayout,
  withApp: (app) => {
    app.use(ui)
  },
})
