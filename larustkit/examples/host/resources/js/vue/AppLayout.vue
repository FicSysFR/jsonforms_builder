<template>
  <UApp>
    <div class="min-h-screen">
      <header class="border-b border-default">
        <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link :href="HOME" class="font-semibold text-highlighted">
            JSON Forms Builder <span class="font-normal text-muted">Vue</span>
          </Link>
          <nav :aria-label="labels.role" class="flex gap-1 text-sm">
            <Link
              v-for="role in ROLES"
              :key="role"
              :href="roleUrl(role)"
              method="post"
              as="button"
              :aria-pressed="page.props.larustkit?.user?.id === role"
              class="cursor-pointer rounded-md px-3 py-1 text-toned hover:bg-elevated aria-pressed:bg-inverted aria-pressed:text-inverted"
            >
              {{ labels[role] }}
            </Link>
          </nav>
        </div>
      </header>
      <main class="mx-auto max-w-7xl px-4 py-6">
        <slot />
      </main>
    </div>
  </UApp>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Link, usePage } from '@inertiajs/vue3'
import UApp from '@nuxt/ui/components/App.vue'
import { demoLabels, HOME, type HostProps, ROLES, roleUrl } from '../demo'

// biome-ignore lint/correctness/useHookAtTopLevel: Vue composable called from setup.
const page = usePage<HostProps>()
const labels = computed(() => demoLabels(page.props.locale))
</script>
