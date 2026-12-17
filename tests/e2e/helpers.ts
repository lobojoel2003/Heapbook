import { expect, type Page } from '@playwright/test';

export const ADMIN = { name: 'Rosa Delgado', email: 'rosa@example.org', password: 'correct-horse-battery' };

export async function login(page: Page, email = ADMIN.email, password = ADMIN.password) {
	await page.goto('/login');
	await page.getByLabel('Email', { exact: true }).fill(email);
	await page.getByLabel('Password', { exact: true }).fill(password);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(/\/dropoff$/);
}

/** The big running total on the drop-off screen, as a number. */
export async function todayTotal(page: Page): Promise<number> {
	return Number((await page.getByTestId('today-total').textContent())?.replace(/,/g, ''));
}
