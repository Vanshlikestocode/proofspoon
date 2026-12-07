import { defineConfig } from "@playwright/test";
const live = process.env.BASE_URL;
export default defineConfig({
  testDir: "e2e", workers: 1, timeout: 90_000, retries: 0, outputDir: "test-results",
  use: { baseURL: live ?? "http://localhost:3112", channel: "chrome", screenshot: "only-on-failure" },
  projects: [{ name: "phone", use: { viewport: { width: 375, height: 812 }, hasTouch: true } }, { name: "desktop", use: { viewport: { width: 1440, height: 900 } } }],
  webServer: live ? undefined : { command: "npx next start -p 3112", url: "http://localhost:3112", reuseExistingServer: false },
});
