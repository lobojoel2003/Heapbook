import postgres from 'postgres';

const url = process.env.DATABASE_URL ?? 'postgres://heapbook:heapbook@localhost:5432/heapbook';

/**
 * The shared connection pool. Columns come back camelCased; numerics come back as numbers;
 * dates (not timestamps) come back as YYYY-MM-DD strings.
 */
export const sql = postgres(url, {
	max: Number(process.env.DATABASE_POOL_SIZE ?? 10),
	idle_timeout: 30,
	onnotice: () => {},
	transform: postgres.camel,
	types: {
		numeric: {
			to: 1700,
			from: [1700],
			serialize: (v: number) => String(v),
			parse: (v: string) => Number(v)
		},
		date: {
			to: 1082,
			from: [1082],
			serialize: (v: string) => v,
			parse: (v: string) => v
		}
	}
});

export type Sql = typeof sql;
