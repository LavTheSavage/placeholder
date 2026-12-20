import { defineConfig } from '@playwright/test'

const engines = ['chromium', 'firefox', 'webkit'] as const
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  workers: 3,
  reporter: 'list',
  use: {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    contextOptions: { reducedMotion: 'reduce' },
    actionTimeout: 6000,
    screenshot: 'only-on-failure',
  },
  projects: engines.map((browserName) => ({
    name: browserName,
    testIgnore: browserName === 'chromium' ? [] : [/cross\.spec\.ts/],
    use: {
      browserName,
      launchOptions: {
        args:
          browserName === 'chromium'
            ? ['--allow-loopback-in-peer-connection', '--disable-features=WebRtcHideLocalIpsWithMdns']
            : [],
        firefoxUserPrefs:
          browserName === 'firefox'
            ? {
                'media.peerconnection.ice.loopback': true,
                'media.peerconnection.ice.obfuscate_host_addresses': false,
              }
            : undefined,
        executablePath: process.env['DAREPOP_' + browserName.toUpperCase()],
      },
    },
  })),
})
