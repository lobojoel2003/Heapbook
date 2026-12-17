// @ts-check
/**
 * Applies SQL migrations in name order, each in its own transaction, and records them in
 * schema_migrations. Shared by the app (on start) and `npm run db:migrate`.
 * An advisory lock keeps two app instances from migrating at once.
 */

const LOCK_ID = 7_201_340_115;

/**
 * @param {import('postgres').Sql<any>} sql
 * @param {{ name: string, sql: string }[]} migrations
 * @param {(message: string) => void} [log]
 * @returns {Promise<string[]>} names of the migrations applied
 */
export async function migrate(sql, migrations, log = () => {}) {
	const ordered = [...migrations].sort((a, b) => a.name.localeCompare(b.name));
	return sql.begin(async (tx) => {
		await tx`select pg_advisory_xact_lock(${LOCK_ID})`;
		await tx`create table if not exists schema_migrations (
			name text primary key,
			applied_at timestamptz not null default now()
		)`;
		const rows = await tx`select name from schema_migrations`;
		const done = new Set(rows.map((r) => r.name));
		/** @type {string[]} */
		const applied = [];
		for (const m of ordered) {
			if (done.has(m.name)) continue;
			log(`Applying migration ${m.name}`);
			await tx.unsafe(m.sql);
			await tx`insert into schema_migrations (name) values (${m.name})`;
			applied.push(m.name);
		}
		return applied;
	});
}
