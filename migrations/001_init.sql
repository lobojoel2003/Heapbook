-- Heapbook schema, version 1.
-- Quantities are stored in SI units (kg, litres, °C, kg/m³) and converted for display.

create table sites (
	id serial primary key,
	name text not null,
	address text,
	city text,
	state char(2) not null default 'NY',
	postal_code text,
	timezone text not null default 'America/New_York',
	unit_system text not null default 'imperial' check (unit_system in ('imperial', 'metric')),
	registration_number text,
	default_active_days integer not null default 30 check (default_active_days > 0),
	default_cure_days integer not null default 60 check (default_cure_days > 0),
	created_at timestamptz not null default now()
);

create table users (
	id serial primary key,
	email text not null,
	name text not null,
	password_hash text not null,
	role text not null default 'volunteer' check (role in ('admin', 'coordinator', 'volunteer')),
	active boolean not null default true,
	created_at timestamptz not null default now(),
	last_login_at timestamptz
);
create unique index users_email_key on users (lower(email));

create table sessions (
	id text primary key,
	user_id integer not null references users (id) on delete cascade,
	expires_at timestamptz not null,
	created_at timestamptz not null default now()
);
create index sessions_user_idx on sessions (user_id);

create table materials (
	id serial primary key,
	site_id integer not null references sites (id) on delete cascade,
	name text not null,
	kind text not null check (kind in ('food_scraps', 'carbon', 'yard_trim', 'other')),
	density_kg_m3 numeric(8, 2) not null check (density_kg_m3 > 0),
	density_source text,
	color_slot smallint not null default 1 check (color_slot between 1 and 6),
	active boolean not null default true,
	sort integer not null default 0
);
create index materials_site_idx on materials (site_id);

create table containers (
	id serial primary key,
	site_id integer not null references sites (id) on delete cascade,
	name text not null,
	volume_l numeric(10, 3) not null check (volume_l > 0),
	active boolean not null default true,
	sort integer not null default 0
);
create index containers_site_idx on containers (site_id);

create table piles (
	id serial primary key,
	site_id integer not null references sites (id) on delete cascade,
	code text not null,
	method text not null default 'turned_bin'
		check (method in ('windrow', 'turned_bin', 'aerated_static', 'in_vessel', 'passive')),
	status text not null default 'building' check (status in ('building', 'active', 'curing', 'finished')),
	location text,
	built_on date not null default current_date,
	closed_on date,
	curing_started_on date,
	finished_on date,
	active_days integer not null check (active_days > 0),
	cure_days integer not null check (cure_days > 0),
	notes text,
	created_at timestamptz not null default now(),
	unique (site_id, code)
);
create index piles_site_status_idx on piles (site_id, status);

create table dropoffs (
	id uuid primary key,
	site_id integer not null references sites (id) on delete cascade,
	material_id integer not null references materials (id),
	pile_id integer references piles (id) on delete set null,
	received_at timestamptz not null default now(),
	method text not null check (method in ('container', 'scale', 'manual')),
	container_id integer references containers (id),
	container_count numeric(8, 2),
	volume_l numeric(12, 3),
	weight_kg numeric(12, 3) not null check (weight_kg >= 0),
	estimated boolean not null default false,
	source text not null default 'resident'
		check (source in ('resident', 'business', 'school', 'institution', 'hauler', 'event', 'other')),
	contamination text not null default 'none' check (contamination in ('none', 'low', 'high')),
	note text,
	recorded_by integer references users (id) on delete set null,
	created_at timestamptz not null default now(),
	voided_at timestamptz,
	voided_by integer references users (id) on delete set null
);
create index dropoffs_site_received_idx on dropoffs (site_id, received_at) where voided_at is null;
create index dropoffs_pile_idx on dropoffs (pile_id) where voided_at is null;

create table temperature_readings (
	id serial primary key,
	pile_id integer not null references piles (id) on delete cascade,
	taken_at timestamptz not null default now(),
	temp_c numeric(5, 2) not null check (temp_c between -40 and 100),
	probe_depth_cm numeric(6, 1),
	position text,
	note text,
	recorded_by integer references users (id) on delete set null
);
create index temperature_pile_idx on temperature_readings (pile_id, taken_at);

create table turns (
	id serial primary key,
	pile_id integer not null references piles (id) on delete cascade,
	turned_at timestamptz not null default now(),
	moisture text check (moisture in ('dry', 'ok', 'wet')),
	note text,
	recorded_by integer references users (id) on delete set null
);
create index turns_pile_idx on turns (pile_id, turned_at);

create table batches (
	id serial primary key,
	site_id integer not null references sites (id) on delete cascade,
	pile_id integer unique references piles (id) on delete set null,
	code text not null,
	finished_on date not null default current_date,
	volume_l numeric(12, 3) not null check (volume_l >= 0),
	weight_kg numeric(12, 3) not null check (weight_kg >= 0),
	screened boolean not null default true,
	notes text,
	created_at timestamptz not null default now()
);
create index batches_site_idx on batches (site_id, finished_on);

create table distributions (
	id serial primary key,
	batch_id integer not null references batches (id) on delete cascade,
	distributed_on date not null default current_date,
	recipient text not null,
	use text not null default 'garden'
		check (use in ('garden', 'giveaway', 'sale', 'on_site', 'landscaping', 'other')),
	volume_l numeric(12, 3) not null check (volume_l >= 0),
	weight_kg numeric(12, 3) not null check (weight_kg >= 0),
	note text
);
create index distributions_batch_idx on distributions (batch_id);

create table residues (
	id serial primary key,
	site_id integer not null references sites (id) on delete cascade,
	recorded_on date not null default current_date,
	weight_kg numeric(12, 3) not null check (weight_kg >= 0),
	destination text not null,
	note text
);
create index residues_site_idx on residues (site_id, recorded_on);

create table volunteer_hours (
	id serial primary key,
	site_id integer not null references sites (id) on delete cascade,
	worked_on date not null default current_date,
	people integer not null check (people > 0),
	hours numeric(8, 2) not null check (hours > 0),
	note text
);
create index volunteer_hours_site_idx on volunteer_hours (site_id, worked_on);

create table report_runs (
	id serial primary key,
	site_id integer not null references sites (id) on delete cascade,
	template text not null,
	period_start date not null,
	period_end date not null,
	generated_at timestamptz not null default now(),
	generated_by integer references users (id) on delete set null,
	document jsonb not null
);
create index report_runs_site_idx on report_runs (site_id, generated_at desc);

-- Live totals: tell listening app servers when a site's drop-offs change.
create function notify_dropoff_change() returns trigger as $$
begin
	perform pg_notify('heapbook_dropoffs', coalesce(new.site_id, old.site_id)::text);
	return null;
end;
$$ language plpgsql;

create trigger dropoffs_notify
	after insert or update or delete on dropoffs
	for each row execute function notify_dropoff_change();
