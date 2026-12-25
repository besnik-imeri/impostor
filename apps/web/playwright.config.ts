import { defineConfig, devices } from "@playwright/test";

const browserChannel = process.env.PLAYWRIGHT_CHANNEL;
const reuseExistingServer = !process.env.CI;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 2,
  use: {
    baseURL: "https://impostor.localhost",
    ignoreHTTPSErrors: true,
    trace: "retain-on-failure"
  },
  webServer: [
    {
      name: "Worker",
      command:
        "corepack pnpm --dir ../.. --filter @impostor/domain build && corepack pnpm --dir ../.. --filter @impostor/worker exec wrangler dev --config wrangler.e2e.jsonc --local --ip 127.0.0.1 --port 3401 --local-upstream impostor.localhost --upstream-protocol https",
      url: "http://127.0.0.1:3401/api/health",
      reuseExistingServer,
      timeout: 120_000
    },
    {
      name: "Web",
      // Exercise the same build label as a packaged release.
      env: { VITE_RELEASE_ID: "0123456789-abcdef012345" },
      command: "corepack pnpm --dir ../.. --filter @impostor/web dev",
      url: "http://127.0.0.1:3400",
      reuseExistingServer,
      timeout: 120_000
    }
  ],
  projects: [
    {
      name: "Mobile Chromium",
      use: {
        ...devices["Pixel 7"],
        ...(browserChannel ? { channel: browserChannel } : {}),
        launchOptions: { args: ["--host-resolver-rules=MAP impostor.localhost 127.0.0.1"] }
      }
    },
    {
      name: "Desktop Chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(browserChannel ? { channel: browserChannel } : {}),
        launchOptions: { args: ["--host-resolver-rules=MAP impostor.localhost 127.0.0.1"] }
      }
    },
    { name: "Firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "WebKit", use: { ...devices["Desktop Safari"] } }
  ]
});
