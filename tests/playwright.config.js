import { defineConfig } from '@playwright/test';

export default defineConfig({
	testMatch: '*.spec.js',
	fullyParallel: true,
	workers: 3,
	timeout: 45_000,
	reporter: 'list',
	use: { baseURL: 'http://localhost:3495' },
	// serves client/dist together with the game server
	webServer: {
		command: 'wrangler dev',
		cwd: '../cloudflare',
		url: 'http://localhost:3495',
		reuseExistingServer: true,
		env: { CI: '1', WRANGLER_SEND_METRICS: 'false' },
		gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 }
	}
});
