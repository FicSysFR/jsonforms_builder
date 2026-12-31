import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  publicDir: false,
  build: {
    outDir: 'dist/react',
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: resolve(import.meta.dirname, 'resources/js/react/index.ts'),
      formats: ['es'],
      fileName: () => 'index.js',
    },
    rollupOptions: {
      // Provided by the host: a second copy of any of these breaks hooks, contexts or ProseMirror.
      external: [
        /^react(\/|$)/,
        /^react-dom(\/|$)/,
        '@jsonforms/core',
        '@jsonforms/react',
        /^@inertiajs\//,
        /^@tiptap\//,
        /^lucide-react(\/|$)/,
      ],
    },
  },
})
