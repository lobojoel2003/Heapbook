# Security policy

## Supported versions

Security fixes go into the latest minor release.

| Version | Supported |
| ------- | --------- |
| 1.0.x   | Yes       |

## Reporting a vulnerability

Please report security problems privately through
[GitHub security advisories](https://github.com/lobojoel2003/Heapbook/security/advisories/new)
rather than a public issue. Include the version and build number from the app footer, what you
found, and how to reproduce it. You should hear back within a week.

## How Heapbook protects data

- Passwords are hashed with scrypt (N=16384, r=8, p=1) and a random salt.
- Session tokens are random 256-bit values; only their SHA-256 hash is stored.
- Session cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` over HTTPS.
- Every query is parameterized.
- Form posts are checked against `ORIGIN` by SvelteKit's CSRF protection.
- Responses carry `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` and
  `Permissions-Policy` headers.
- Signing out clears pages the service worker cached on that device.
