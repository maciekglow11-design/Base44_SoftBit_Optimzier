// SoftBit license server — reference implementation.
//
// Zero dependencies (node:http + node:crypto). It is the authority for "who bought
// the app and how many machines may run it": the desktop client only stores the
// lease the server issues, so a copied installer or a copied %APPDATA% folder does
// not grant access.
//
// Deploy behind HTTPS (reverse proxy) and set SOFTBIT_LICENSE_ADMIN_TOKEN. The
// website's checkout calls POST /license-api/v1/admin/accounts after a successful
// payment. See docs/licensing.md.
//
// Run locally: node server/license-server.mjs  (listens on 8787)
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { pathToFileURL } from "node:url";

export const API_PREFIX = "/license-api";
const DAY = 24 * 60 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DEVICE_ID_RE = /^[a-z0-9][a-z0-9-]{7,127}$/i;

const MESSAGES = {
  invalid_credentials: "Wrong e-mail or password.",
  no_purchase: "This account has no active SoftBit Optimizer purchase.",
  seat_limit: "This license has reached its device limit.",
  invalid_token: "The session expired. Sign in again.",
  device_mismatch: "This license is active on another device.",
  bad_request: "The request is invalid.",
  too_many_attempts: "Too many sign-in attempts. Try again later.",
};

class LicenseError extends Error {
  constructor(status, code, extra = {}) {
    super(MESSAGES[code] || code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

const tokenHash = (token) => createHash("sha256").update(token).digest("hex");
const newToken = () => `sb_${randomBytes(32).toString("base64url")}`;
const newId = (prefix) => `${prefix}_${randomBytes(9).toString("base64url")}`;
const iso = (ms) => new Date(ms).toISOString();

function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  return { salt, hash: scryptSync(password, salt, 64).toString("hex") };
}

function passwordMatches(password, record) {
  if (!record?.salt || !record?.hash) return false;
  const attempt = scryptSync(password, record.salt, 64);
  const expected = Buffer.from(record.hash, "hex");
  return attempt.length === expected.length && timingSafeEqual(attempt, expected);
}

function createStore(file) {
  let data = { version: 1, accounts: [], sessions: [] };
  if (fs.existsSync(file)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.sessions)) data = parsed;
    } catch {
      // A corrupt development store must not brick the server: keep the bytes aside.
      try {
        fs.renameSync(file, `${file}.corrupt-${Date.now()}`);
      } catch {}
    }
  }
  const save = () => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, file);
  };
  return { data, save };
}

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function readBody(req, limit = 16 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new LicenseError(413, "bad_request"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        resolve(parsed && typeof parsed === "object" ? parsed : {});
      } catch {
        reject(new LicenseError(400, "bad_request"));
      }
    });
    req.on("error", reject);
  });
}

function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "content-type, authorization",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-max-age": "600",
  });
  res.end(body);
}

/**
 * @param {{
 *   root?: string,
 *   leaseDays?: number,
 *   adminToken?: string,
 *   seed?: boolean,
 *   log?: (message: string) => void,
 * }} [options]
 */
export function createLicenseServer(options = {}) {
  const root = options.root || process.env.SOFTBIT_LICENSE_DIR || ".license-dev";
  const store = createStore(path.join(root, "store.json"));
  const leaseDays = Number(options.leaseDays || process.env.SOFTBIT_LICENSE_LEASE_DAYS || 14);
  const adminToken =
    options.adminToken ?? process.env.SOFTBIT_LICENSE_ADMIN_TOKEN ?? "dev-admin-token";
  const seed = options.seed ?? true;
  const log = options.log || (() => {});
  const failures = new Map();

  const findAccount = (email) => store.data.accounts.find((a) => a.email === email);
  const findSession = (token) =>
    typeof token === "string" && token.startsWith("sb_")
      ? store.data.sessions.find((s) => s.tokenHash === tokenHash(token))
      : undefined;
  const activePurchase = (account, now = Date.now()) =>
    account.purchases.find((p) => !p.expiresAt || p.expiresAt > now);
  // A session holds a seat while its rolling lease is alive; reconnecting extends it.
  const liveSessions = (accountId, now = Date.now()) =>
    store.data.sessions.filter(
      (s) => s.accountId === accountId && !s.revokedAt && s.expiresAt > now,
    );
  const seatSessions = liveSessions;

  function accountSummary(account, purchase, now = Date.now()) {
    return {
      email: account.email,
      plan: purchase.plan,
      seats: purchase.seats,
      seatsUsed: seatSessions(account.id, now).length,
      expiresAt: purchase.expiresAt ?? null,
    };
  }

  function sessionSummary(session, currentTokenHash) {
    return {
      id: session.id,
      deviceId: session.deviceId,
      deviceName: session.deviceName,
      platform: session.platform,
      lastSeenAt: session.lastSeenAt,
      current: session.tokenHash === currentTokenHash,
    };
  }

  function throttle(key) {
    const now = Date.now();
    const entry = failures.get(key);
    if (entry && entry.resetAt > now && entry.count >= 8) {
      throw new LicenseError(429, "too_many_attempts");
    }
    if (!entry || entry.resetAt <= now)
      failures.set(key, { count: 0, resetAt: now + 15 * 60 * 1000 });
  }

  function recordFailure(key) {
    const entry = failures.get(key) || { count: 0, resetAt: Date.now() + 15 * 60 * 1000 };
    entry.count += 1;
    failures.set(key, entry);
  }

  function parseDevice(input) {
    const id = typeof input?.id === "string" ? input.id.trim() : "";
    if (!DEVICE_ID_RE.test(id)) throw new LicenseError(400, "bad_request");
    return {
      id,
      name: typeof input.name === "string" ? input.name.slice(0, 64) : "Windows PC",
      platform: typeof input.platform === "string" ? input.platform.slice(0, 32) : "win32",
    };
  }

  function issue(account, purchase, session, token, now) {
    session.tokenHash = tokenHash(token);
    session.expiresAt = now + leaseDays * DAY;
    session.lastSeenAt = now;
    session.leaseDays = leaseDays;
    store.save();
    return {
      token,
      leaseDays,
      session: {
        id: session.id,
        deviceId: session.deviceId,
        expiresAt: iso(session.expiresAt),
      },
      account: accountSummary(account, purchase, now),
    };
  }

  function activate(body, clientKey) {
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    const device = parseDevice(body.device);
    if (!EMAIL_RE.test(email) || password.length < 6) throw new LicenseError(400, "bad_request");

    const key = `${clientKey}|${email}`;
    throttle(key);
    const account = findAccount(email);
    if (!account || !passwordMatches(password, account.password)) {
      recordFailure(key);
      throw new LicenseError(401, "invalid_credentials");
    }
    failures.delete(key);

    const now = Date.now();
    const purchase = activePurchase(account, now);
    if (!purchase) throw new LicenseError(403, "no_purchase");

    const existing = liveSessions(account.id, now).find((s) => s.deviceId === device.id);
    if (existing) {
      existing.deviceName = device.name;
      existing.platform = device.platform;
      existing.purchaseId = purchase.id;
      return issue(account, purchase, existing, newToken(), now);
    }

    const used = seatSessions(account.id, now);
    if (used.length >= purchase.seats) {
      throw new LicenseError(409, "seat_limit", {
        seats: purchase.seats,
        devices: used.map((s) => sessionSummary(s, "")),
      });
    }

    const session = {
      id: newId("sess"),
      tokenHash: "",
      accountId: account.id,
      purchaseId: purchase.id,
      deviceId: device.id,
      deviceName: device.name,
      platform: device.platform,
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + leaseDays * DAY,
      revokedAt: null,
    };
    store.data.sessions.push(session);
    return issue(account, purchase, session, newToken(), now);
  }

  function refresh(body) {
    const session = findSession(body.token);
    if (!session) throw new LicenseError(401, "invalid_token");
    if (session.revokedAt) throw new LicenseError(401, "invalid_token");
    if (typeof body.device?.id === "string" && body.device.id !== session.deviceId) {
      throw new LicenseError(401, "device_mismatch");
    }
    const account = store.data.accounts.find((a) => a.id === session.accountId);
    if (!account) throw new LicenseError(401, "invalid_token");
    const now = Date.now();
    // Beyond the offline grace window the seat is gone: sign in again so seats are
    // re-checked instead of silently reactivating an evicted machine.
    if (session.expiresAt + 3 * DAY < now) throw new LicenseError(401, "invalid_token");
    const purchase = activePurchase(account, now);
    if (!purchase) throw new LicenseError(403, "no_purchase");
    session.purchaseId = purchase.id;
    // Keep the same token: two concurrent refreshes must not invalidate each other.
    return issue(account, purchase, session, body.token, now);
  }

  function deactivate(body) {
    const session = findSession(body.token);
    if (session && !session.revokedAt) {
      session.revokedAt = Date.now();
      store.save();
    }
    return { ok: true };
  }

  function listSessions(body) {
    const session = findSession(body.token);
    if (!session || session.revokedAt) throw new LicenseError(401, "invalid_token");
    const now = Date.now();
    return {
      seats:
        store.data.accounts.find((a) => a.id === session.accountId)?.purchases.at(-1)?.seats ?? 1,
      devices: liveSessions(session.accountId, now).map((s) =>
        sessionSummary(s, session.tokenHash),
      ),
    };
  }

  function revokeSession(body) {
    const session = findSession(body.token);
    if (!session || session.revokedAt) throw new LicenseError(401, "invalid_token");
    const target = store.data.sessions.find(
      (s) => s.id === body.sessionId && s.accountId === session.accountId,
    );
    if (!target) throw new LicenseError(404, "bad_request");
    target.revokedAt = Date.now();
    store.save();
    return { ok: true };
  }

  function adminCreateAccount(body) {
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    if (!EMAIL_RE.test(email) || password.length < 6) throw new LicenseError(400, "bad_request");
    const plan = ["lifetime", "subscription", "trial"].includes(body.plan) ? body.plan : "lifetime";
    const seats = Math.min(Math.max(Number(body.seats) || 2, 1), 10);
    const expiresAt = body.expiresAt ? Date.parse(body.expiresAt) : null;
    if (body.expiresAt && !Number.isFinite(expiresAt)) throw new LicenseError(400, "bad_request");

    let account = findAccount(email);
    if (!account) {
      account = {
        id: newId("acc"),
        email,
        password: hashPassword(password),
        purchases: [],
        createdAt: Date.now(),
      };
      store.data.accounts.push(account);
    } else {
      account.password = hashPassword(password);
    }
    account.purchases.push({
      id: newId("buy"),
      plan,
      seats,
      createdAt: Date.now(),
      expiresAt: plan === "lifetime" ? null : (expiresAt ?? Date.now() + 365 * DAY),
    });
    store.save();
    return { account: { id: account.id, email: account.email, plan, seats } };
  }

  function seedDemo() {
    if (!seed || findAccount("demo@softbit.pl")) return;
    adminCreateAccount({
      email: "demo@softbit.pl",
      password: "Softbit-Demo-2026",
      plan: "lifetime",
      seats: 2,
    });
    log("dev license server: demo@softbit.pl / Softbit-Demo-2026 (2 seats)");
  }
  seedDemo();

  async function handler(req, res, next) {
    try {
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "content-type, authorization",
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-max-age": "600",
        });
        res.end();
        return;
      }
      const url = new URL(req.url || "/", "http://localhost");
      if (!url.pathname.startsWith(API_PREFIX)) {
        if (next) return next();
        return send(res, 404, { error: "not_found" });
      }
      const route = `${req.method} ${url.pathname.slice(API_PREFIX.length)}`;
      const body = req.method === "POST" ? await readBody(req) : {};
      const clientKey = req.socket?.remoteAddress || "local";

      switch (route) {
        case "GET /v1/health":
          return send(res, 200, {
            ok: true,
            leaseDays,
            accounts: store.data.accounts.length,
            activeSessions: store.data.sessions.filter((s) => !s.revokedAt).length,
          });
        case "POST /v1/activate":
          return send(res, 200, activate(body, clientKey));
        case "POST /v1/refresh":
          return send(res, 200, refresh(body));
        case "POST /v1/deactivate":
          return send(res, 200, deactivate(body));
        case "POST /v1/sessions":
          return send(res, 200, listSessions(body));
        case "POST /v1/sessions/revoke":
          return send(res, 200, revokeSession(body));
        case "POST /v1/admin/accounts": {
          const auth = String(req.headers.authorization || "");
          if (auth !== `Bearer ${adminToken}`) {
            return send(res, 401, { error: "unauthorized", message: "Invalid admin token." });
          }
          return send(res, 201, adminCreateAccount(body));
        }
        default:
          return send(res, 404, { error: "not_found" });
      }
    } catch (error) {
      if (error instanceof LicenseError) {
        return send(res, error.status, {
          error: error.code,
          message: error.message,
          ...error.extra,
        });
      }
      log(String(error?.stack || error));
      return send(res, 500, { error: "server_error", message: "License server error." });
    }
  }

  return {
    handler,
    store: store.data,
    listen(port = 8787, host = "0.0.0.0") {
      const server = http.createServer((req, res) => handler(req, res));
      return new Promise((resolve) => {
        server.listen(port, host, () => resolve({ server, port: server.address().port }));
      });
    },
  };
}

// Direct CLI run: node server/license-server.mjs
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const license = createLicenseServer({ log: (m) => console.log(`[license] ${m}`) });
  const port = Number(process.env.PORT || 8787);
  license.listen(port).then(({ port: actual }) => {
    console.log(`SoftBit license server on http://127.0.0.1:${actual}${API_PREFIX}/v1/health`);
  });
}
