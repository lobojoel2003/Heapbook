import { expect, test } from '@playwright/test';
import { ADMIN, login, todayTotal } from './helpers.ts';

test.describe.configure({ mode: 'serial' });

test('health check reports the build', async ({ request }) => {
	const res = await request.get('/api/health');
	expect(res.ok()).toBe(true);
	const body = await res.json();
	expect(body).toMatchObject({ status: 'ok', database: 'ok' });
	expect(body.version).toMatch(/^\d+\.\d+\.\d+/);
});

test('first run walks through setup and lands on the drop-off screen', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveURL(/\/setup$/);
	await page.getByLabel('Site name', { exact: true }).fill('Elm Street Garden Compost');
	await page.getByLabel('City', { exact: true }).fill('Albany');
	await page.getByRole('combobox', { name: /^State/ }).selectOption('NY');
	await page.getByRole('combobox', { name: /^Timezone/ }).selectOption('America/New_York');
	await page.getByLabel('Name', { exact: true }).fill(ADMIN.name);
	await page.getByLabel('Email', { exact: true }).fill(ADMIN.email);
	await page.getByLabel(/^Password/).fill(ADMIN.password);
	await page.getByRole('button', { name: 'Create site' }).click();
	await expect(page).toHaveURL(/\/dropoff$/);
	await expect(page.locator('.site-name')).toHaveText('Elm Street Garden Compost');
	await expect(page.getByRole('button', { name: /5 gal bucket/ })).toBeVisible();
});

test('setup cannot run twice', async ({ page }) => {
	await page.goto('/setup');
	await expect(page).toHaveURL(/\/login$/);
});

test('wrong passwords are refused', async ({ page }) => {
	await page.goto('/login');
	await page.getByLabel('Email', { exact: true }).fill(ADMIN.email);
	await page.getByLabel('Password', { exact: true }).fill('not-the-password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByRole('alert')).toContainText('do not match');
});

test('a pile is started so drop-offs have somewhere to go', async ({ page }) => {
	await login(page);
	await page.goto('/piles');
	await page.getByRole('button', { name: 'Start a pile' }).click();
	await page.getByLabel('Location', { exact: true }).fill('Bay 1');
	await page.getByRole('button', { name: 'Start pile' }).click();
	await expect(page).toHaveURL(/\/piles\/\d+$/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^P-\d{4}-01$/);
	await expect(page.getByText('Building', { exact: true })).toBeVisible();
});

test('one tap logs a bucket, typed weights add up, and undo takes it back', async ({ page }) => {
	await login(page);
	await expect.poll(() => todayTotal(page)).toBe(0);

	await page.getByRole('button', { name: /5 gal bucket/ }).click();
	await expect(page.getByRole('status')).toContainText('Food scraps: 5 gal bucket');
	// A full 5 gallon bucket at 463 lb/yd³ is 11.5 lb.
	await expect.poll(() => todayTotal(page)).toBe(11.5);
	await expect(page.getByText(/going into P-\d{4}-01/)).toBeVisible();

	await page.getByRole('tab', { name: 'Typed' }).click();
	await page.getByLabel('Weight in lb').fill('20');
	await page.getByRole('button', { name: 'Record' }).click();
	await expect.poll(() => todayTotal(page)).toBe(31.5);

	await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
	await expect.poll(() => todayTotal(page)).toBe(11.5);

	await page.reload();
	await expect.poll(() => todayTotal(page)).toBe(11.5);
	await expect(page.getByText('1 drop-off', { exact: true })).toBeVisible();
});

test('half buckets and counts change the estimate', async ({ page }) => {
	await login(page);
	await page.getByRole('radio', { name: '½' }).click();
	await page.getByRole('button', { name: 'More' }).click();
	// 2 × ½ of a 2 gallon pail = 2 gallons = 4.58 lb, on top of 11.46 lb.
	await page.getByRole('button', { name: /2 gal pail/ }).click();
	await expect.poll(() => todayTotal(page)).toBe(16);
	await expect(page.locator('.entries')).toContainText('1 × 2 gal pail');
});

test('the dashboard total updates live when another device logs a drop-off', async ({ page, context }) => {
	await login(page);
	await page.goto('/');
	const tile = page.locator('.tile', { hasText: 'Today' });
	await expect(tile).toContainText('16');

	const kiosk = await context.newPage();
	await kiosk.goto('/dropoff');
	await kiosk.getByRole('tab', { name: 'Typed' }).click();
	await kiosk.getByLabel('Weight in lb').fill('84');
	await kiosk.getByRole('button', { name: 'Record' }).click();
	await expect.poll(() => todayTotal(kiosk)).toBe(100);

	await expect(tile).toContainText('100', { timeout: 10_000 });
	await kiosk.close();
});

test('drop-offs made offline are kept and sent when the network returns', async ({ page, context }) => {
	await login(page);
	await expect.poll(() => todayTotal(page)).toBe(100);

	await context.setOffline(true);
	await expect(page.getByText('Offline · saved on this device')).toBeVisible();
	await page.getByRole('button', { name: /1 gal pail/ }).click();
	await page.getByRole('button', { name: /1 gal pail/ }).click();
	await expect(page.getByText('2 waiting to sync')).toBeVisible();
	await expect.poll(() => todayTotal(page)).toBe(105);

	await context.setOffline(false);
	await expect(page.getByText('2 waiting to sync')).toBeHidden({ timeout: 15_000 });
	await page.reload();
	await expect.poll(() => todayTotal(page)).toBe(105);
	await expect(page.getByText('5 drop-offs', { exact: true })).toBeVisible();
});

test('the drop-off API refuses bad input and is idempotent', async ({ page }) => {
	await login(page);
	const api = page.request;
	const bad = await api.post('/api/dropoffs', { data: { id: 'nope', materialId: 1, method: 'manual', weightKg: 1 } });
	expect(bad.status()).toBe(422);

	const id = '0b9a4c1e-7d2f-4f6a-9a51-2f1c3b5d7e90';
	const body = { dropoffs: [{ id, materialId: 1, method: 'manual', weightKg: 2, source: 'business' }] };
	const first = await api.post('/api/dropoffs', { data: body });
	const again = await api.post('/api/dropoffs', { data: body });
	expect((await first.json()).accepted).toEqual([id]);
	const second = await again.json();
	expect(second.accepted).toEqual([id]);
	expect(second.totals.count).toBe(6);
});

test('a pile goes from building to finished compost with readings and turns', async ({ page }) => {
	await login(page);
	await page.goto('/piles');
	await page.getByRole('link', { name: /P-\d{4}-01/ }).click();

	await page.getByLabel('Temperature (°F)').fill('140');
	await page.getByLabel('Where', { exact: true }).fill('Core');
	await page.getByRole('button', { name: 'Save reading' }).click();
	await expect(page.locator('.timeline')).toContainText('140°F');
	await expect(page.getByText('Latest temperature').locator('..')).toContainText('140°F');

	await page.getByRole('combobox', { name: /^Moisture/ }).selectOption('ok');
	await page.getByRole('button', { name: 'Save turn' }).click();
	await expect(page.locator('.timeline')).toContainText('Turned');

	await page.getByRole('button', { name: 'Close pile' }).click();
	await expect(page.getByText('Active', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Start curing' }).click();
	await expect(page.getByText('Curing', { exact: true })).toBeVisible();

	await page.getByText('Finish the pile and record the batch').click();
	await page.getByLabel('Finished volume (yd³)').fill('0.5');
	await page.getByLabel('Finished weight (lb)').fill('40');
	await page.getByRole('button', { name: 'Finish and make batch' }).click();
	await expect(page).toHaveURL(/\/batches$/);
	await expect(page.getByRole('heading', { name: /B-\d{4}-01/ })).toBeVisible();

	await page.getByRole('button', { name: 'Record a give-out' }).click();
	await page.getByLabel('Recipient', { exact: true }).fill('Elm St community garden');
	await page.getByLabel('Volume (yd³)').fill('0.5');
	await page.getByLabel('Weight (lb)').fill('40');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('heading', { name: 'Given out' })).toBeVisible();
});

test('reports render, export CSV and save a copy', async ({ page }) => {
	await login(page);
	await page.goto('/reports');
	await page.getByRole('button', { name: /to date/ }).click();
	await page.getByRole('link', { name: /New York annual report worksheet/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Composting facility annual report worksheet');
	await expect(page.getByText('Exempt', { exact: true }).first()).toBeVisible();
	await expect(page.locator('.report')).toContainText('Food scraps');

	const [download] = await Promise.all([
		page.waitForEvent('download'),
		page.getByRole('link', { name: 'CSV' }).click()
	]);
	expect(download.suggestedFilename()).toMatch(/^heapbook-state-ny-.*\.csv$/);

	await page.getByRole('button', { name: 'Save a copy' }).click();
	await expect(page).toHaveURL(/\/reports\/saved\/\d+$/);
	await expect(page.getByText('Saved copy')).toBeVisible();

	await page.goto('/reports');
	await page.getByRole('link', { name: /Grant progress report/ }).click();
	await expect(page.getByText('Food scraps diverted', { exact: true })).toBeVisible();
	await expect(page.getByRole('textbox', { name: 'Outcomes this period' })).toBeVisible();
});

test('volunteers can log but cannot open reports or settings for the site', async ({ page, browser }) => {
	await login(page);
	await page.goto('/settings#people');
	const add = page.locator('form.add-user');
	await add.getByLabel('Name', { exact: true }).fill('Ana Reyes');
	await add.getByLabel('Email', { exact: true }).fill('ana@example.org');
	await add.getByRole('combobox', { name: /^Role/ }).selectOption('volunteer');
	await add.getByLabel('Starting password', { exact: true }).fill('volunteer-pass-1');
	await add.getByRole('button', { name: 'Add person' }).click();
	await expect(page.locator('.users')).toContainText('ana@example.org');

	const volunteer = await (await browser.newContext({ timezoneId: 'America/New_York' })).newPage();
	await login(volunteer, 'ana@example.org', 'volunteer-pass-1');
	await expect(volunteer.getByRole('link', { name: 'Reports' })).toHaveCount(0);
	const res = await volunteer.goto('/reports');
	expect(res?.status()).toBe(403);
	await volunteer.goto('/settings');
	await expect(volunteer.getByRole('heading', { name: 'Site', exact: true })).toHaveCount(0);
	await expect(volunteer.getByRole('heading', { name: 'Your account' })).toBeVisible();
	await volunteer.context().close();
});

test('the drop-off log exports CSV and signing out ends the session', async ({ page }) => {
	await login(page);
	await page.goto('/dropoffs');
	await expect(page.locator('tbody tr')).not.toHaveCount(0);
	const csv = await page.request.get('/dropoffs/export.csv');
	expect(csv.headers()['content-type']).toContain('text/csv');
	const text = await csv.text();
	expect(text.split('\r\n')[0]).toContain('received_at,material');

	await page.getByRole('button', { name: /Sign out/ }).click();
	await expect(page).toHaveURL(/\/login$/);
	await page.goto('/piles');
	await expect(page).toHaveURL(/\/login\?next=%2Fpiles$/);
	const api = await page.request.get('/api/dropoffs');
	expect(api.status()).toBe(401);
});
