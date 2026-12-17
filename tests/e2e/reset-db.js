// Empties the end-to-end test database before the app starts; the app then migrates it.
// Runs as part of the Playwright web server command, because Playwright starts the web
// server before any global setup.
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url || !/test/.test(url)) {
	console.error('Refusing to reset a database whose URL does not contain "test".');
	process.exit(1);
}
const sql = postgres(url, { max: 1, onnotice: () => {} });
await sql.unsafe('drop schema if exists public cascade; create schema public;');
await sql.end();
