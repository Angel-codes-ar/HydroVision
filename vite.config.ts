import { defineConfig, loadEnv } from 'vite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => {
  const plugins = [react(), tailwindcss()]
  try {
    // @ts-expect-error Optional editor integration is supplied without TypeScript declarations.
    const m = await import('./.vite-source-tags.js')
    plugins.push(m.sourceTags())
  } catch {
    // Standalone builds do not need the editor integration.
  }

  const env = loadEnv(mode, process.cwd(), ['VITE_', 'NEXT_PUBLIC_'])
  const processEnvDefines: Record<string, string> = {}
  for (const [key, value] of Object.entries(env)) {
    processEnvDefines[`process.env.${key}`] = JSON.stringify(value)
  }

  return {
    // A Python backend can serve the same contract during development.
    server: {
      proxy: mode === 'fastapi' ? { '/api/predict': 'http://127.0.0.1:8000' } : undefined,
    },
    plugins: [
      ...plugins,
      {
        name: 'raincheck-deep-links',
        apply: 'build' as const,
        closeBundle() {
          const innerPage = readFileSync('dist/index.html', 'utf8').replace(
            /<link rel="preload" href="\/india.webp"[^>]*>/,
            '',
          )
          const appPaths = [
            'overview',
            'water',
            'optimisation',
            'risk',
            'map',
            'buildings',
            'reports',
            'settings',
          ]
          for (const path of ['map', 'login', 'signup', 'app', ...appPaths.map((p) => 'app/' + p)]) {
            mkdirSync(`dist/${path}`, { recursive: true })
            writeFileSync(`dist/${path}/index.html`, innerPage)
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('/node_modules/three/build/three.core')) return 'terrain-core'
          },
        },
      },
    },
    server: { host: true, allowedHosts: true as const },
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: processEnvDefines,
  }
})
