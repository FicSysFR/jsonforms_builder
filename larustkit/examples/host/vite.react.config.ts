import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

const MODULE = '@ficsysfr/jsonforms_builder-larustkit'

export default defineConfig({
  root: path('.'),
  // `src/ui.rs` links the assets from this directory.
  base: '/build/react/',
  publicDir: false,
  plugins: [react(), tailwindcss()],
  resolve: {
    // The built module, as an installed package would provide it.
    alias: [
      { find: `${MODULE}/react`, replacement: path('../../dist/react/index.js') },
      { find: `${MODULE}/styles`, replacement: path('../../styles') },
    ],
    dedupe: ['react', 'react-dom', '@inertiajs/react'],
  },
  build: {
    outDir: 'public/build/react',
    emptyOutDir: true,
    manifest: true,
    rollupOptions: { input: 'resources/js/react/app.tsx' },
  },
})
