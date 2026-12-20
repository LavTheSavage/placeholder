import { defineConfig } from '@playwright/test'
import main from './playwright.config'
export default defineConfig({
  ...main,
  projects: main.projects?.filter((p) => p.name === 'chromium'),
  workers: 1,
  testMatch: /table\.stress\.ts$/,
  timeout: 180000,
})
