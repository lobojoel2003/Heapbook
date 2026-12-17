#!/usr/bin/env node
/**
 * Captures the README screenshots from a running Heapbook loaded with the demo site:
 *
 *   npm run db:seed -- --reset && npm run build && node build &
 *   BASE_URL=http://localhost:3000 npm run screenshots
 */
import { chromium, devices } from '@playwright/test';

const base = process.env.BASE_URL ?? 'http://localhost:3000';
const out = (name) => new URL(`../docs/images/${name}`, import.meta.url).pathname;
const browser = await chromium.launch();

async function session(options) {
	const context = await browser.newContext({ timezoneId: 'America/New_York', locale: 'en-US', ...options });
	const page = await context.newPage();
	await page.goto(`${base}/login`);
	await page.getByLabel('Email', { exact: true }).fill('demo@heapbook.org');
	await page.getByLabel('Password', { exact: true }).fill('compost-demo');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await page.waitForURL('**/dropoff');
	return { context, page };
}

async function settle(page) {
	await page.waitForLoadState('networkidle').catch(() => {});
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(400);
}

const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };

for (const scheme of ['light', 'dark']) {
	const { context, page } = await session({ ...desktop, colorScheme: scheme });
	await page.goto(`${base}/`);
	await settle(page);
	await page.screenshot({ path: out(`dashboard-${scheme}.png`) });

	if (scheme === 'light') {
		await page.goto(`${base}/piles?status=active`);
		await page.locator('a.pile').first().click();
		await page.waitForURL(/\/piles\/\d+$/);
		await settle(page);
		await page.screenshot({ path: out('pile.png'), fullPage: false });

		const year = new Date().getFullYear();
		await page.goto(`${base}/reports/state-ny?from=${year}-01-01&to=${year}-12-31`);
		await settle(page);
		await page.screenshot({ path: out('report-ny.png') });

		// The grant report as it prints.
		await page.setViewportSize({ width: 1000, height: 1294 });
		await page.emulateMedia({ media: 'print' });
		await page.goto(`${base}/reports/funder-grant?from=${year - 1}-01-01&to=${year - 1}-12-31`);
		await settle(page);
		// Stand in for the printed page margin.
		await page.addStyleTag({ content: 'body { padding: 40px 48px !important; }' });
		await page.screenshot({ path: out('report-grant.png') });
		await page.emulateMedia({ media: 'screen' });
	}
	await context.close();
}

{
	const { context, page } = await session({ ...devices['iPhone 14'] });
	await page.goto(`${base}/dropoff`);
	await settle(page);
	await page.screenshot({ path: out('dropoff-phone.png') });
	await context.close();
}

await browser.close();
console.log('Screenshots written to docs/images/');
