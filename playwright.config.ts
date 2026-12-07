import { defineConfig, devices } from '@playwright/test'

const PORT = 4174
const isCI = Boolean(process.env.CI)

// Браузерные тесты гоняют продакшен-сборку: свежий `vite build` и `vite preview` на отдельном порту.
export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  forbidOnly: isCI,
  retries: 0,
  reporter: isCI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx vite build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    // Всегда своя свежая сборка: иначе тест может проверить старый CSS с уже запущенного сервера.
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
