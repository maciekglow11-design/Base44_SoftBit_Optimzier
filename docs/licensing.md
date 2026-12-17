# Licensing — one account, a fixed number of PCs

SoftBit Optimizer is sold as an **account license**, not as a file. The installer is
worthless without a lease issued by the license server, so a buyer cannot hand the
app to a friend: the friend would need the buyer's store password, and every extra
machine consumes a seat.

## What the model protects

| Attack | What happens |
| --- | --- |
| Copying the `.exe` / the whole install folder | The app opens the activation screen and asks for the buyer's account. |
| Copying `%APPDATA%\SoftBit Optimizer\license.json` to another PC | The lease is encrypted with Windows DPAPI and bound to a hardware fingerprint that is recomputed on every launch. The app shows "Bound to another PC" and the server rejects the refresh (`device_mismatch`). |
| Sharing the account password | Works only up to the seat count (default 2). The buyer sees the extra devices in the account panel and can release them. |
| Staying offline forever to avoid the check | The lease is 14 days; after it expires the app keeps working for a 3-day grace window, then requires a connection. |
| Refund / chargeback / subscription lapse | Remove the purchase on the server; the next refresh returns `no_purchase` and the lease is cleared. |

It does **not** stop someone who patches the shipped JavaScript. That is true of
every Electron app that is not server-rendered; the real control is the online
seat check plus code signing, not client-side obfuscation. Do not present it as
DRM.

## Flow

1. The buyer pays in the store (the site that will be built later).
2. The store's checkout calls `POST /license-api/v1/admin/accounts` with the
   buyer's e-mail, a password (or a generated one mailed to the buyer) and the
   number of seats included in the purchase.
3. The buyer opens the app and signs in on the activation screen.
4. The app sends `{ email, password, device: { id, name, platform } }` to
   `POST /license-api/v1/activate`. The server checks the password and the
   purchase, counts the seats and returns a lease token.
5. The token is stored in `userData/license.json` (DPAPI-encrypted). On every
   launch the app calls `POST /v1/refresh`; the server re-checks the purchase and
   the device binding and extends the lease.
6. "Sign out this PC" calls `POST /v1/deactivate` and frees the seat immediately.

The device id is a SHA-256 of the Windows `MachineGuid`, the CPU `ProcessorId` and
the system volume serial number. Replacing a mainboard or reinstalling Windows can
change it — the buyer then releases the old entry from the account panel and signs
in again.

## Components

| Path | Role |
| --- | --- |
| `server/license-server.mjs` | Reference license API (no dependencies: `node:http`, `node:crypto`). Accounts, purchases, seats, sessions, rate limiting. |
| `server/vite-license-plugin.mjs` | Mounts that server on `/license-api` in the Vite dev server, so the web preview can exercise real activation. |
| `src/lib/license/*` | Client: API calls, device identity, local storage, status rules. |
| `src/hooks/use-license.tsx` | Provider: launch check, 6-hour re-check, activation, sign-out, device list. |
| `src/components/license/*` | Activation screen and the sidebar license card. |
| `electron/license.cjs` | Machine fingerprint + DPAPI-encrypted lease file + IPC handlers. |

## API

All endpoints are under `/license-api`, accept JSON and are CORS-open (auth is a
bearer-style token in the body, never a cookie).

| Endpoint | Body | Result |
| --- | --- | --- |
| `POST /v1/activate` | `email`, `password`, `device{id,name,platform}` | `200 {token, leaseDays, session, account}` |
| `POST /v1/refresh` | `token`, `device{id}` | `200` with the same shape (token is stable) |
| `POST /v1/deactivate` | `token` | `200 {ok:true}` — releases the seat |
| `POST /v1/sessions` | `token` | `200 {seats, devices[]}` |
| `POST /v1/sessions/revoke` | `token`, `sessionId` | `200 {ok:true}` |
| `POST /v1/admin/accounts` | `Bearer <admin token>`, `email`, `password`, `plan`, `seats`, `expiresAt?` | `201 {account}` |
| `GET /v1/health` | — | `200 {ok, leaseDays, accounts, activeSessions}` |

Error codes the client understands: `invalid_credentials`, `no_purchase`,
`seat_limit` (includes the current `devices` so the UI can release one),
`invalid_token`, `device_mismatch`, `too_many_attempts`, `bad_request`.

State is a single JSON file (`SOFTBIT_LICENSE_DIR`, default `./.license-dev`) with
atomic writes. Passwords are stored as `scrypt` hashes; tokens are stored as
SHA-256 hashes, never in clear text.

## Deploying it (before the store goes live)

```bash
SOFTBIT_LICENSE_ADMIN_TOKEN="<long random secret>" \
SOFTBIT_LICENSE_DIR=/var/lib/softbit-license \
node server/license-server.mjs          # listens on :8787
```

Put it behind HTTPS (Caddy/nginx) on e.g. `licenses.softbit.pl`, keep
`SOFTBIT_LICENSE_ADMIN_TOKEN` in the server environment only, and back up the data
file — it is the record of who owns which license. The store backend creates
accounts with the admin token; never ship that token to a browser.

## Building an enforcing desktop installer

```bash
VITE_LICENSE_API_URL="https://licenses.softbit.pl/license-api" bun run build:desktop
```

Enforcement is on when a packaged build has a license server configured:
without a valid lease the app renders the activation screen instead of the
optimizer. `VITE_LICENSE_ENFORCE=0` produces an internal build that never locks
(the app still shows the license card). A build with no `VITE_LICENSE_API_URL`
also stays unlocked — that is the safe default while the store does not exist yet.

The existing unsigned 1.2.0 beta installer predates this screen and stays
unlocked; publish a new installer after the license server is live.

## Local development

- `bun run dev` mounts the reference server on `/license-api`; its state lives in
  `.license-dev/` (gitignored). A demo account is seeded: `demo@softbit.pl` /
  `Softbit-Demo-2026` with 2 seats. The activation screen offers a button that
  fills it in dev builds.
- `bun run license:server` runs the same server standalone on `:8787`.
- Tests: `src/test/license-status.test.ts` (lease rules) and
  `src/test/license-server.test.ts` (activation, seats, refresh, sign-out,
  device revocation) run against a temporary server on a random port.
