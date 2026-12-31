/**
 * Builds the React and Vue bundles, then their declarations. The tools may be installed here or
 * in the parent repository, hence Node's module lookup instead of `node_modules/.bin`.
 */
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const types = join(root, 'dist/types')
const require = createRequire(import.meta.url)

/** Runs the `command` binary of `packageName`; stops the build when it fails. */
const run = (packageName, command, ...args) => {
  const manifest = require.resolve(`${packageName}/package.json`)
  const { bin } = JSON.parse(readFileSync(manifest, 'utf8'))

  console.log(`\n> ${command} ${args.join(' ')}`)
  const { status, error } = spawnSync(
    process.execPath,
    [join(dirname(manifest), bin[command]), ...args],
    { cwd: root, stdio: 'inherit' },
  )
  if (error) throw error
  if (status !== 0) process.exit(status ?? 1)
}

const DECLARATIONS = ['--noEmit', 'false', '--declaration', '--emitDeclarationOnly']
const OUTPUT = ['--outDir', types]

run('vite', 'vite', 'build', '--config', 'vite.react.config.ts')
run('vite', 'vite', 'build', '--config', 'vite.vue.config.ts')

rmSync(types, { recursive: true, force: true })
run('typescript', 'tsc', '-p', 'tsconfig.react.json', ...DECLARATIONS, ...OUTPUT)
run('vue-tsc', 'vue-tsc', '-p', 'tsconfig.vue.json', ...DECLARATIONS, ...OUTPUT)

// The configurations also type-check the tests.
for (const file of readdirSync(types, { recursive: true })) {
  if (/(\.test|\/testing)\.d\.ts$/.test(file)) rmSync(join(types, file))
}
