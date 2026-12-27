import {defineConfig} from "@playwright/test";

const PORT = 3006;

export default defineConfig({
    testDir: "tests",
    fullyParallel: true,
    workers: process.env.CI ? "100%" : undefined,

    timeout: 60_000,
    expect: {timeout: 15_000},

    // a test that only passes sometimes is a bug, so it is retried only to get a trace of it
    retries: process.env.CI ? 1 : 0,
    failOnFlakyTests: true,

    reporter: process.env.CI ? [["list"], ["github"]] : "list",
    use: {
        baseURL: `http://127.0.0.1:${PORT}`,
        viewport: {width: 1300, height: 900},
        permissions: ["clipboard-read", "clipboard-write"],
        trace: "retain-on-failure",
    },
    webServer: {
        command: `node bin/serve.mjs ${PORT}`,
        url: `http://127.0.0.1:${PORT}/privacy.html`,
        reuseExistingServer: !process.env.CI,
    },
});
