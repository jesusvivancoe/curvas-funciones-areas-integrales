import { defineConfig, devices } from '@playwright/test'

/** Real browser, real backend, production build. Run `npm run build` first. */
const channel = process.env.PW_CHANNEL
export default defineConfig({
  testDir: 'e2e',
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:8123',
    trace: 'retain-on-failure',
    ...(channel ? { channel } : {}),
  },
  webServer: {
    command: `${process.env.PYTHON ?? 'python'} -m uvicorn app.main:app --port 8123`,
    cwd: '../backend',
    url: 'http://127.0.0.1:8123/api/health',
    env: { STATIC_DIR: '../frontend/dist', RATE_LIMIT_PER_MINUTE: '0' },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}) } },
    { name: 'mobile', use: { ...devices['Pixel 7'], ...(channel ? { channel } : {}) } },
  ],
})
