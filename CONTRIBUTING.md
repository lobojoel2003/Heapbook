# Contributing to Heapbook

Thanks for helping community composters spend less time on spreadsheets.

## Set up

You need Node.js 22.17 or later and PostgreSQL 14 or later.

```bash
npm install
cp .env.example .env            # then edit DATABASE_URL
npm run db:migrate
npm run db:seed                 # optional: a fictional demo site
npm run dev
```

Sign in to the demo site as `demo@heapbook.org` with the password `compost-demo`.

## Checks

```bash
npm run lint        # Prettier and ESLint
npm run check       # svelte-check, warnings fail
npm test            # Vitest unit tests
npm run build && npm run test:e2e   # Playwright, against heapbook_test
```

The end-to-end suite wipes the database named in `E2E_DATABASE_URL`
(default `postgres://heapbook:heapbook@localhost:5432/heapbook_test`) and refuses any URL
without "test" in it.

## Adding a report template

Templates live in `src/lib/reports/templates/`. A template is a pure function from a
`ReportDataset` (every total for one site and period) to a `ReportDocument` (highlights,
sections of tables and key/value lists, and notes), so it needs no database to test.

1. Copy `state-generic.ts`, give it an `id`, `name`, `kind` (`funder` or `state`) and, for a
   state template, the two-letter `state` code.
2. Register it in `templates/index.ts`.
3. If the state has size tiers, add a `StateRule` in `reports/state-rules.ts`.
4. Add a case to `templates/templates.test.ts`.

Cite the rule or form you are following in the template's notes, and say plainly when the
output is a worksheet rather than the agency's own form.

## Commits and pull requests

- Write commit messages in the imperative ("Add Vermont report template").
- Add a line under **Unreleased** in `CHANGELOG.md` for anything a user would notice.
- Include screenshots for visible changes.

## Releasing

Heapbook follows [Semantic Versioning](https://semver.org). Maintainers release from `main` by
bumping the version:

```bash
npm version minor --no-git-tag-version   # or patch / major
# move the Unreleased notes in CHANGELOG.md under "## [1.1.0] - <date>"
git commit -am "Release 1.1.0"
git push origin main
```

When `package.json` on `main` has a version with no matching tag, the release workflow
(`.github/workflows/release.yml`) checks that `CHANGELOG.md` has a section for it, reruns every
test, builds the server bundle and a multi-arch image (`ghcr.io/lobojoel2003/heapbook:1.1.0`,
`1.1`, `1`, `latest`), creates the `v1.1.0` tag, and publishes a GitHub release with the
changelog notes. Pushing a `v1.1.0` tag yourself does the same; the tag must match
`package.json`.

The CI run number becomes the build number shown in the app footer and at `/api/health`.
