import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { error, redirect, type Cookies } from '@sveltejs/kit';
import { sql } from './db.ts';

export type Role = 'admin' | 'coordinator' | 'volunteer';

export interface SessionUser {
	id: number;
	email: string;
	name: string;
	role: Role;
}

export const SESSION_COOKIE = 'hb_session';
export const SITE_COOKIE = 'hb_site';
const SESSION_DAYS = 30;
const RENEW_WITHIN_DAYS = 15;
const DAY_MS = 86_400_000;

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

function scryptAsync(password: string, salt: Buffer, keylen: number, opts: object): Promise<Buffer> {
	return new Promise((resolve, reject) =>
		scrypt(password, salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key)))
	);
}

/** Hashes a password as `scrypt$N$r$p$salt$hash` (base64). */
export async function hashPassword(password: string): Promise<string> {
	const salt = randomBytes(16);
	const { N, r, p, keylen } = SCRYPT;
	const hash = await scryptAsync(password, salt, keylen, { N, r, p, maxmem: 64 * 1024 * 1024 });
	return ['scrypt', N, r, p, salt.toString('base64'), hash.toString('base64')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
	const [algo, n, r, p, saltB64, hashB64] = stored.split('$');
	if (algo !== 'scrypt' || !saltB64 || !hashB64) return false;
	const expected = Buffer.from(hashB64, 'base64');
	const actual = await scryptAsync(password, Buffer.from(saltB64, 'base64'), expected.length, {
		N: Number(n),
		r: Number(r),
		p: Number(p),
		maxmem: 64 * 1024 * 1024
	});
	return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const sessionId = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(userId: number): Promise<{ token: string; expiresAt: Date }> {
	const token = randomBytes(32).toString('base64url');
	const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);
	await sql`insert into sessions (id, user_id, expires_at) values (${sessionId(token)}, ${userId}, ${expiresAt})`;
	await sql`update users set last_login_at = now() where id = ${userId}`;
	return { token, expiresAt };
}

export async function validateSession(token: string): Promise<{ user: SessionUser; expiresAt: Date } | null> {
	const id = sessionId(token);
	const [row] = await sql<
		{ userId: number; email: string; name: string; role: Role; expiresAt: Date; active: boolean }[]
	>`
		select s.user_id, s.expires_at, u.email, u.name, u.role, u.active
		from sessions s join users u on u.id = s.user_id
		where s.id = ${id}`;
	if (!row) return null;
	if (!row.active || row.expiresAt.getTime() <= Date.now()) {
		await sql`delete from sessions where id = ${id}`;
		return null;
	}
	let expiresAt = row.expiresAt;
	if (expiresAt.getTime() - Date.now() < RENEW_WITHIN_DAYS * DAY_MS) {
		expiresAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);
		await sql`update sessions set expires_at = ${expiresAt} where id = ${id}`;
	}
	return {
		user: { id: row.userId, email: row.email, name: row.name, role: row.role },
		expiresAt
	};
}

export async function invalidateSession(token: string): Promise<void> {
	await sql`delete from sessions where id = ${sessionId(token)}`;
}

export function setSessionCookie(cookies: Cookies, token: string, expiresAt: Date, secure: boolean) {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure,
		expires: expiresAt
	});
}

const RANK: Record<Role, number> = { volunteer: 1, coordinator: 2, admin: 3 };

export function hasRole(user: SessionUser | null, role: Role): boolean {
	return !!user && RANK[user.role] >= RANK[role];
}

/** Throws a redirect to /login, or a 403, unless the user has at least `role`. */
export function requireRole(locals: App.Locals, role: Role): SessionUser {
	if (!locals.user) redirect(303, '/login');
	if (!hasRole(locals.user, role)) error(403, 'Your role cannot do that. Ask a site admin.');
	return locals.user;
}

export const ROLES: { value: Role; label: string; description: string }[] = [
	{ value: 'volunteer', label: 'Volunteer', description: 'Logs drop-offs, temperatures and turns' },
	{ value: 'coordinator', label: 'Coordinator', description: 'Also manages piles, batches, records and reports' },
	{ value: 'admin', label: 'Admin', description: 'Also manages sites, materials and people' }
];
