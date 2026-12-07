import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
// Vercel и GitHub Actions сами кладут sha коммита в окружение сборки.
const commit = (process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA ?? 'local').slice(0, 7)

// https://vite.dev/config/
export default defineConfig({
  // Относительные пути: одна сборка работает и в корне домена (Vercel), и в подпапке /todo-list/ (GitHub Pages).
  base: './',
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_COMMIT__: JSON.stringify(commit),
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Браузерные тесты в e2e/ запускает Playwright (npm run test:e2e), не Vitest.
    exclude: [...configDefaults.exclude, 'e2e/**'],
    restoreMocks: true,
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/globals.d.ts'],
    },
  },
})
