import type { Role } from './auth.ts';
import { hashPassword } from './auth.ts';
import { sql } from './db.ts';

export interface UserRow {
	id: number;
	email: string;
	name: string;
	role: Role;
	active: boolean;
	createdAt: Date;
	lastLoginAt: Date | null;
}

export async function userCount(): Promise<number> {
	const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from users`;
	return n;
}

export async function listUsers(): Promise<UserRow[]> {
	return sql<UserRow[]>`select id, email, name, role, active, created_at, last_login_at
		from users order by active desc, name`;
}

export async function findUserByEmail(email: string) {
	const [row] = await sql<(UserRow & { passwordHash: string })[]>`
		select * from users where lower(email) = lower(${email})`;
	return row;
}

export async function createUser(
	input: { email: string; name: string; role: Role; password: string },
	tx: typeof sql = sql
): Promise<number> {
	const passwordHash = await hashPassword(input.password);
	const [row] = await tx<{ id: number }[]>`
		insert into users ${tx({ email: input.email.trim(), name: input.name.trim(), role: input.role, passwordHash })}
		returning id`;
	return row.id;
}

export async function updateUser(
	id: number,
	input: { name: string; role: Role; active: boolean; password?: string }
): Promise<void> {
	const fields: Record<string, unknown> = { name: input.name.trim(), role: input.role, active: input.active };
	if (input.password) fields.passwordHash = await hashPassword(input.password);
	await sql`update users set ${sql(fields)} where id = ${id}`;
	if (!input.active) await sql`delete from sessions where user_id = ${id}`;
}

export async function activeAdminCount(): Promise<number> {
	const [{ n }] = await sql<{ n: number }[]>`
		select count(*)::int as n from users where role = 'admin' and active`;
	return n;
}
