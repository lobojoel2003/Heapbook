import { sql } from './db.ts';
import { migrate } from './migrate.js';

const files = import.meta.glob('/migrations/*.sql', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

/** Migrations bundled into the server build, so the image needs no SQL files at runtime. */
export const MIGRATIONS = Object.entries(files).map(([path, text]) => ({
	name: path.split('/').pop() ?? path,
	sql: text
}));

export function runMigrations() {
	return migrate(sql, MIGRATIONS, (m) => console.log(`[heapbook] ${m}`));
}
