<div align="center">

<img src="docs/images/logo.svg" alt="" width="88" height="88" />

# Heapbook

**Drop-offs, piles and reports for community composters.**

Heapbook follows food scraps from the drop-off bucket to the finished batch, and writes the
funder and state reports at the end of the year.

[![CI](https://github.com/lobojoel2003/Heapbook/actions/workflows/ci.yml/badge.svg)](https://github.com/lobojoel2003/Heapbook/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/lobojoel2003/Heapbook?sort=semver&color=3d6b35)](https://github.com/lobojoel2003/Heapbook/releases/latest)
[![Container](https://img.shields.io/badge/ghcr.io-heapbook-2f7ea6?logo=docker&logoColor=white)](https://github.com/lobojoel2003/Heapbook/pkgs/container/heapbook)
[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-c8582b)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A522.17-5f5448?logo=node.js&logoColor=white)](package.json)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dashboard-dark.png" />
  <img alt="The Heapbook dashboard: today's live total, a weekly chart of food scraps, reminders, and cards for each pile in progress." src="docs/images/dashboard-light.png" />
</picture>

## Why

Community composters, from garden sites to small food-scrap haulers, turn neighborhood food
scraps into compost. Funders and cities want pounds diverted, and larger sites must report to
state regulators.

- The latest ILSR census found community composters diverted **69.7 million pounds** of food
  scraps in 2024. **76%** are scaling up, and grants now fund **41.8%** of them, up from 26.2%
  in 2022 ([BioCycle](https://www.biocycle.net/community-composting-growth-2026-census-ilsr/)).
- In New York, a site taking more than 1,000 pounds or one cubic yard of food scraps a week must
  register with the state
  ([NY DEC](https://dec.ny.gov/environmental-protection/recycling-composting/organic-materials-management/facilities-regulations/regulations)).
- WeRadiate built a separate New York City data portal because community compost data is
  scattered ([WeRadiate](https://sites.google.com/weradiate.com/compost-data-map/faq)).

Existing tools collect pounds per site or log activity. Heapbook also tracks each pile from build
to cure, converts bucket volumes to weight, and writes a state annual report.

## What it does

|                          |                                                                                                                                                                                        |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **One-tap drop-offs**    | A volunteer picks a material and taps a bucket size (¼ to full, any count), reads a Bluetooth scale, or types a weight. The day's total updates live on every screen at the site.      |
| **Works offline**        | Drop-offs are saved on the phone first and synced when the signal comes back. Each carries its own ID, so a retry never counts twice.                                                  |
| **Bluetooth scales**     | Standard Bluetooth weight scales and DIY or indicator scales that stream text, through Web Bluetooth. No app to install.                                                               |
| **Volume → weight**      | Bucket taps become pounds using each material's bulk density. Food scraps default to the U.S. EPA factor of 463 lb/yd³; weigh one full bucket to calibrate your own.                   |
| **Pile cards**           | What went in, the temperature curve against the 55 °C (131 °F) PFRP line, every turn, days left to cure, and progress toward pathogen reduction.                                       |
| **Batches**              | Finished compost by volume and weight, and every load given to gardens, residents or parks.                                                                                            |
| **Year-end reports**     | Grant progress report, municipal diversion summary, a New York Part 361-3 worksheet with the exemption check done for you, and a summary for any state. Print, PDF, CSV, saved copies. |
| **Reminders**            | Piles that need a temperature reading or a turn, and weeks getting close to your state's exemption limit.                                                                              |
| **Sites, people, roles** | Several sites under one install. Admins, coordinators and volunteers each see what they need.                                                                                          |

<table>
  <tr>
    <td width="34%" valign="top"><img alt="The drop-off screen on a phone: a large running total, material chips, and big bucket buttons." src="docs/images/dropoff-phone.png" /></td>
    <td valign="top"><img alt="A pile card: days to cure, pounds in, latest temperature, PFRP progress, the temperature curve with turn markers, and inputs by material." src="docs/images/pile.png" /><br /><br /><img alt="The New York annual report worksheet with highlights and the Part 361-3 exemption check." src="docs/images/report-ny.png" /></td>
  </tr>
</table>

<details>
<summary><b>A printed grant report</b></summary>
<br />
<img alt="The grant progress report as printed: highlights, food scraps by month as a chart and a table." src="docs/images/report-grant.png" width="640" />
</details>

## Quick start

With Docker:

```bash
curl -O https://raw.githubusercontent.com/lobojoel2003/Heapbook/main/docker-compose.yml
docker compose up -d
```

Open <http://localhost:3000> and create your site and admin account. To look around with a
year of fictional data instead (this wipes the database):

```bash
docker compose run --rm app node scripts/seed-demo.js --reset
```

Then sign in as `demo@heapbook.org` with the password `compost-demo`.

Pin a version with `HEAPBOOK_VERSION=1.0.0 docker compose up -d`. Images are published for
`linux/amd64` and `linux/arm64`.

## Run it from source

You need Node.js 22.17+ and PostgreSQL 14+.

```bash
git clone https://github.com/lobojoel2003/Heapbook.git
cd Heapbook
npm install
cp .env.example .env
```

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

For production, `npm run build` and then `node build`. Migrations run when the server starts.

### Configuration

| Variable             | Default                                                | What it does                                                                                 |
| -------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `DATABASE_URL`       | `postgres://heapbook:heapbook@localhost:5432/heapbook` | PostgreSQL connection string.                                                                |
| `ORIGIN`             | none                                                   | The public URL, e.g. `https://compost.example.org`. Required by `node build` for form posts. |
| `PORT`               | `3000`                                                 | HTTP port.                                                                                   |
| `MIGRATE_ON_START`   | `true`                                                 | Apply pending migrations at startup.                                                         |
| `DATABASE_POOL_SIZE` | `10`                                                   | Connections in the pool.                                                                     |

Serve Heapbook over **HTTPS** in production: browsers only offer Web Bluetooth, service workers
and "Add to Home Screen" on secure origins (or `localhost`). Any reverse proxy works; keep
response buffering off for `/api/stream` so live totals arrive straight away.

## How it works

```mermaid
flowchart LR
  A[Drop-off<br/>bucket · scale · typed] -->|IndexedDB queue<br/>when offline| B[(PostgreSQL)]
  B -->|NOTIFY| C[Live totals<br/>server-sent events]
  B --> D[Pile<br/>temps · turns · inputs]
  D -->|finish| E[Batch<br/>volume · weight]
  E --> F[Give-outs]
  B --> G[Report dataset]
  G --> H[Funder templates]
  G --> I[State templates<br/>+ tier check]
```

### Drop-offs, live totals and offline mode

The drop-off screen writes each entry to an IndexedDB queue with a client-made UUID, then
posts the queue to `/api/dropoffs`. The server inserts with `ON CONFLICT DO NOTHING`, so a
batch sent twice is stored once. A PostgreSQL trigger runs `NOTIFY` on every change, and each
app server pushes the new total to open screens over server-sent events. That works with one
server or several behind a load balancer.

The service worker caches the app's files on install and pages as they are visited, so the
drop-off screen opens with no signal. Signing out clears the cached pages on that device.

New drop-offs land in the newest pile that is still **building**. Closing a pile stops that.

### Bluetooth scales

Heapbook uses Web Bluetooth, available in Chrome and Edge on Android, Windows, macOS, ChromeOS
and Linux. Safari and Firefox do not support it; buckets and typed weights still work there.

| Scale type                                                                               | Protocol                                                                                   |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Scales with the Bluetooth SIG **Weight Scale Service**                                   | Service `0x181D`, Weight Measurement `0x2A9D` (kg at 0.005 kg or lb at 0.01 lb)            |
| Text scales on the **Nordic UART Service**: ESP32 + HX711 builds, BLE indicator adapters | Lines like `12.4 lb`, `3.20kg`, `850 g`, or `ST,GS,+  12.34kg` (stable/unstable flag read) |

Parsers live in `src/lib/ble/scale-parsers.ts`, with tests, if your scale needs another format.

### Piles and pathogen reduction

Each pile moves through **building → active → curing → finished**. Days to cure count from the
close date (active days + curing days, set per site and per pile).

The PFRP card follows the time-and-temperature rule in
[40 CFR Part 503, Appendix B](https://www.ecfr.gov/current/title-40/chapter-I/subchapter-O/part-503):
turned piles and windrows hold **55 °C (131 °F) or more for 15 days with at least 5 turns**;
aerated static piles and in-vessel systems hold it for **3 days**. Heapbook counts consecutive
calendar days on which every reading was at or above 55 °C. A day with no reading breaks the
run, because only measured days count.

### Reports

Every report is built from one dataset for a site and period, so the numbers agree across
templates.

| Template                                      | For                                   | Highlights                                                                                           |
| --------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Grant progress report                         | Foundations and other grant makers    | Pounds diverted, drop-offs, sources, compost made and given out, volunteer hours, narrative boxes    |
| Municipal diversion summary                   | City or county sustainability offices | Material by type and month, contamination rate, residue, diversion rate                              |
| New York annual report worksheet (Part 361-3) | NYS DEC                               | Tons and cubic yards received, produced, distributed and on hand; residue; PFRP; **exemption check** |
| State annual summary                          | Any state                             | Tons and cubic yards in, out and on hand                                                             |

The New York check applies the
[Part 361-3](https://dec.ny.gov/environmental-protection/recycling-composting/organic-materials-management/facilities-regulations/regulations)
food-scrap limits: a site stays exempt while its **monthly average** is at or under
**1,000 lb or 1 yd³ a week, whichever is greater**, and **no single week exceeds 2,000 lb**.
Partial months at the edge of a period are averaged over the days they cover. The worksheet
collects the figures; it is not DEC's form. Confirm your duties with your DEC regional office.

Adding your state or funder is one file; see [CONTRIBUTING.md](CONTRIBUTING.md#adding-a-report-template).

### Units

Heapbook stores kilograms, litres, °C and kg/m³, and shows each site in pounds, gallons, cubic
yards and °F, or in metric. State reports use tons (2,000 lb) and cubic yards.

## Project layout

```text
src/
  lib/
    ble/            Bluetooth scale connection and parsers
    offline/        IndexedDB drop-off queue
    reports/        Dataset types, state rules, report templates, CSV
    server/         Database, auth, sessions, queries, live events
    components/     Charts, pile card, report view
    units.ts        Conversions and formatting
    piles.ts        Pile lifecycle, cure countdown, PFRP
  routes/           Pages and API (SvelteKit)
  service-worker/   Offline cache
migrations/         SQL schema, applied in order
scripts/            migrate, demo seed, icons, screenshots
tests/e2e/          Playwright end-to-end tests
```

Built with [SvelteKit](https://svelte.dev/docs/kit) and Svelte 5,
[postgres.js](https://github.com/porsager/postgres), and no other runtime dependencies.

## Tests

```bash
npm run lint          # Prettier + ESLint
npm run check         # svelte-check (warnings fail)
npm test              # 53 unit tests: units, PFRP, schedules, scale parsers, state tiers, templates, CSV
npm run build && npm run test:e2e
```

The end-to-end suite (14 tests) runs the production build against a real PostgreSQL database.
It covers first-run setup, one-tap drop-offs and undo, live totals across two devices, offline
capture and sync, idempotent retries, the full pile lifecycle, reports and CSV, roles, and
sign-out.

## Versions, builds and releases

Heapbook uses [Semantic Versioning](https://semver.org) with tags like `v1.0.0`. Every build also
carries a **build number** (the CI run that made it) and the commit, shown in the app footer
and at `GET /api/health`:

```json
{ "status": "ok", "version": "1.0.0", "build": "42", "commit": "a1b2c3d", "database": "ok" }
```

- **CI** runs lint, type checks, unit tests, the build and the end-to-end suite on every push and
  pull request, and builds the Docker image. Pushes to `main` publish
  `ghcr.io/lobojoel2003/heapbook:edge`.
- **Releases** start when the version in `package.json` changes on `main` (or when a matching
  `vX.Y.Z` tag is pushed). The release workflow reruns the tests, publishes multi-arch images
  tagged `X.Y.Z`, `X.Y`, `X` and `latest`, tags the commit, and attaches a server bundle with
  its SHA-256 checksum to a GitHub release, with notes from [CHANGELOG.md](CHANGELOG.md).

## Contributing

Bug reports, report templates for more states and funders, and scale formats are all welcome.
Start with [CONTRIBUTING.md](CONTRIBUTING.md). Report security issues privately as described in
[SECURITY.md](SECURITY.md).

## License

[GNU Affero General Public License v3.0](LICENSE) or later. If you run a modified Heapbook for
others over a network, you must offer them its source. The footer of every page links to it.
