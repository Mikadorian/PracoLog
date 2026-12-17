import { defineConfig, type Plugin } from 'vite'
import preact from '@preact/preset-vite'
import { readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** Writes precache.json with every built file, used by the service worker for full offline use. */
function precacheManifest(): Plugin {
  return {
    name: 'precache-manifest',
    apply: 'build',
    writeBundle(options) {
      const dir = options.dir!
      const files: string[] = []
      const walk = (d: string, prefix = '') => {
        for (const f of readdirSync(d)) {
          const p = join(d, f)
          if (statSync(p).isDirectory()) walk(p, prefix + f + '/')
          else if (f !== 'sw.js' && f !== 'precache.json') files.push(prefix + f)
        }
      }
      walk(dir)
      const version = Date.now().toString(36)
      writeFileSync(join(dir, 'precache.json'), JSON.stringify({ version, files: ['./', ...files] }))
    },
  }
}

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(process.env.GITHUB_RUN_NUMBER ? `1.0.${process.env.GITHUB_RUN_NUMBER}` : '1.0.0') },
  plugins: [preact(), precacheManifest()],
  // jsPDF optional dependencies (HTML rendering) are not used – keep the app small
  resolve: { alias: { html2canvas: '/src/stub.ts', dompurify: '/src/stub.ts', canvg: '/src/stub.ts' } },
  build: { target: 'es2020', chunkSizeWarningLimit: 1200 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
} as any)
