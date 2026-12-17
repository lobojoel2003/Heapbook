#!/usr/bin/env node
// Applies pending migrations from ./migrations. The app also does this on start unless
// MIGRATE_ON_START=false.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { migrate } from '../src/lib/server/migrate.js';

const dir = new URL('../migrations/', import.meta.url).pathname;
const url = process.env.DATABASE_URL ?? 'postgres://heapbook:heapbook@localhost:5432/heapbook';
const sql = postgres(url, { max: 1, onnotice: () => {} });

try {
	const names = (await readdir(dir)).filter((f) => f.endsWith('.sql'));
	const migrations = await Promise.all(
		names.map(async (name) => ({ name, sql: await readFile(join(dir, name), 'utf8') }))
	);
	const applied = await migrate(sql, migrations, (m) => console.log(m));
	console.log(applied.length ? `Applied ${applied.length} migration(s).` : 'Database is up to date.');
} catch (err) {
	console.error(err);
	process.exitCode = 1;
} finally {
	await sql.end();
}
