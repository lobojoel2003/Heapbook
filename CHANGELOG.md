# Changelog

All notable changes to Heapbook are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and Heapbook uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Each release also carries a build
number (the CI run that produced it), shown in the app footer and at `/api/health`.

## [Unreleased]

## [1.0.0] - 2026-12-17

The first release: Heapbook follows food scraps from the drop-off bucket to the finished batch
and writes the reports funders and the state ask for.

### Added

- **Drop-off screen** built for volunteers on a phone: pick a material, tap a bucket size (with
  ¼, ½, ¾ and count), read a Bluetooth scale, or type a weight. The day's total updates live on
  every device through server-sent events.
- **Offline drop-offs.** Each drop-off is saved on the device first and synced when the
  connection returns; client-made UUIDs mean a retried batch never double counts. A service
  worker keeps the app and the last-seen pages available offline.
- **Bluetooth scales** over Web Bluetooth: the standard Weight Scale Service (0x181D / 0x2A9D)
  and text scales on the Nordic UART Service (plain lines and `ST,GS,+ 12.34kg` indicator frames).
- **Volume to weight** using each material's bulk density; food scraps default to the U.S. EPA
  2016 factor of 463 lb/yd³. Densities are editable per site.
- **Pile cards** from build to cure: what went in by material, temperature curve with the 55 °C
  PFRP line, turns, moisture notes, days left to cure, and PFRP progress (15 days with 5 turns for
  turned systems, 3 days for aerated static piles and in-vessel systems).
- **Batches** of finished compost with volume, weight, and where each load went.
- **Records** of volunteer hours and residue sent to disposal.
- **Reports** that print, save as PDF, export to CSV and can be saved as a dated copy:
  - Grant progress report, with space for your narrative.
  - Municipal diversion summary.
  - New York annual report worksheet (6 NYCRR Part 361-3), with an automatic check of the
    exemption limits (1,000 lb or 1 yd³ of food scraps a week on a monthly average, 2,000 lb in
    any single week).
  - State annual summary for any state.
- **Dashboard** with today, week, month and year totals, a 26-week chart, piles in progress, and
  reminders for overdue temperature readings, turns and the state exemption limit.
- **Multiple sites**, each with its own materials, containers, piles and reports.
- **People and roles**: admin, coordinator and volunteer; scrypt password hashing; 30-day
  sessions in PostgreSQL.
- Drop-off log with date filters and CSV export.
- Demo data generator (`npm run db:seed`) for a fictional Brooklyn site.
- Docker image, Docker Compose file, CI (lint, types, unit and end-to-end tests, image build),
  tagged releases with a server bundle and multi-arch images on GitHub Container Registry.

[Unreleased]: https://github.com/lobojoel2003/Heapbook/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/lobojoel2003/Heapbook/releases/tag/v1.0.0
