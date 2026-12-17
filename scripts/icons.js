#!/usr/bin/env node
// Renders the PWA icons in static/icons from static/favicon.svg. Run after changing the logo.
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const svg = await readFile(new URL('../static/favicon.svg', import.meta.url), 'utf8');
const out = (name) => new URL(`../static/icons/${name}`, import.meta.url).pathname;
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function render(name, size, { padding = 0, background = 'transparent', radius = true } = {}) {
	const inner = size - padding * 2;
	const body = radius ? svg : svg.replace('rx="14"', 'rx="0"');
	await page.setViewportSize({ width: size, height: size });
	await page.setContent(
		`<html><body style="margin:0;background:${background};display:grid;place-items:center;width:${size}px;height:${size}px">
			<div style="width:${inner}px;height:${inner}px">${body.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div>
		</body></html>`
	);
	await page.screenshot({ path: out(name), omitBackground: background === 'transparent' });
}

await render('icon-192.png', 192);
await render('icon-512.png', 512);
await render('apple-touch-icon.png', 180, { radius: false });
// Maskable icons keep the logo inside the 80% safe zone on a full-bleed background.
await render('icon-maskable-512.png', 512, { padding: 64, background: '#2f5529', radius: false });
await browser.close();
console.log('Icons written to static/icons/');
