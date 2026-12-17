// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createLicenseServer } from "../../server/license-server.mjs";

let base = "";
let root = "";
let close = () => {};

const PASSWORD = "haslo12345";

function device(suffix: string) {
  return { id: `win-${suffix.repeat(32)}`, name: `PC-${suffix}`, platform: "win32" };
}

async function post(route: string, body: unknown, bearer?: string) {
  const response = await fetch(`${base}${route}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

async function createAccount(email: string, seats = 2) {
  const result = await post(
    "/v1/admin/accounts",
    { email, password: PASSWORD, plan: "lifetime", seats },
    "test-admin",
  );
  expect(result.status).toBe(201);
  return result;
}

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "softbit-license-"));
  const license = createLicenseServer({
    root,
    adminToken: "test-admin",
    seed: false,
    leaseDays: 14,
  });
  const started = await license.listen(0, "127.0.0.1");
  base = `http://127.0.0.1:${started.port}/license-api`;
  close = () => (started.server as { close: (cb?: () => void) => void }).close();
});

afterAll(() => {
  close();
  fs.rmSync(root, { recursive: true, force: true });
});

describe("license server", () => {
  it("activates a purchased account and binds the lease to the device", async () => {
    await createAccount("buyer@example.com");
    const result = await post("/v1/activate", {
      email: "Buyer@Example.com ",
      password: PASSWORD,
      device: device("a"),
    });

    expect(result.status).toBe(200);
    expect(String(result.body["token"])).toMatch(/^sb_/);
    expect((result.body["session"] as Record<string, unknown>)["deviceId"]).toBe(device("a").id);
    expect((result.body["account"] as Record<string, unknown>)["seatsUsed"]).toBe(1);
  });

  it("refuses a wrong password and an unknown account with the same error", async () => {
    await createAccount("second@example.com");
    const wrongPassword = await post("/v1/activate", {
      email: "second@example.com",
      password: "zle-haslo",
      device: device("b"),
    });
    const unknown = await post("/v1/activate", {
      email: "ghost@example.com",
      password: PASSWORD,
      device: device("b"),
    });

    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body["error"]).toBe("invalid_credentials");
    expect(unknown.status).toBe(401);
    expect(unknown.body["error"]).toBe("invalid_credentials");
  });

  it("enforces the seat limit and frees a seat when a device is released", async () => {
    await createAccount("seats@example.com", 2);
    const first = await post("/v1/activate", {
      email: "seats@example.com",
      password: PASSWORD,
      device: device("c"),
    });
    await post("/v1/activate", {
      email: "seats@example.com",
      password: PASSWORD,
      device: device("d"),
    });
    const blocked = await post("/v1/activate", {
      email: "seats@example.com",
      password: PASSWORD,
      device: device("e"),
    });

    expect(first.status).toBe(200);
    expect(blocked.status).toBe(409);
    expect(blocked.body["error"]).toBe("seat_limit");
    expect((blocked.body["devices"] as unknown[]).length).toBe(2);

    const released = await post("/v1/deactivate", { token: String(first.body["token"]) });
    expect(released.status).toBe(200);

    const retry = await post("/v1/activate", {
      email: "seats@example.com",
      password: PASSWORD,
      device: device("e"),
    });
    expect(retry.status).toBe(200);
  });

  it("refreshes the lease, keeps the token stable and rejects another machine", async () => {
    await createAccount("refresh@example.com");
    const activated = await post("/v1/activate", {
      email: "refresh@example.com",
      password: PASSWORD,
      device: device("f"),
    });
    const token = String(activated.body["token"]);

    const refreshed = await post("/v1/refresh", { token, device: device("f") });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body["token"]).toBe(token);

    const hijacked = await post("/v1/refresh", { token, device: device("9") });
    expect(hijacked.status).toBe(401);
    expect(hijacked.body["error"]).toBe("device_mismatch");
  });

  it("stops honouring a lease after the device is signed out", async () => {
    await createAccount("signout@example.com");
    const activated = await post("/v1/activate", {
      email: "signout@example.com",
      password: PASSWORD,
      device: device("g"),
    });
    const token = String(activated.body["token"]);

    await post("/v1/deactivate", { token });
    const afterSignOut = await post("/v1/refresh", { token, device: device("g") });
    expect(afterSignOut.status).toBe(401);
    expect(afterSignOut.body["error"]).toBe("invalid_token");
  });

  it("lists activated devices and lets the account release a stale one", async () => {
    await createAccount("devices@example.com", 2);
    const mine = await post("/v1/activate", {
      email: "devices@example.com",
      password: PASSWORD,
      device: device("h"),
    });
    await post("/v1/activate", {
      email: "devices@example.com",
      password: PASSWORD,
      device: device("i"),
    });
    const token = String(mine.body["token"]);

    const listed = await post("/v1/sessions", { token });
    const devices = listed.body["devices"] as { id: string; current: boolean }[];
    expect(devices).toHaveLength(2);
    expect(devices.filter((row) => row.current)).toHaveLength(1);

    const stale = devices.find((row) => !row.current);
    const revoked = await post("/v1/sessions/revoke", { token, sessionId: stale?.id });
    expect(revoked.status).toBe(200);

    const after = await post("/v1/sessions", { token });
    expect((after.body["devices"] as unknown[]).length).toBe(1);
  });

  it("protects the admin endpoint that the store checkout will call", async () => {
    const denied = await post("/v1/admin/accounts", {
      email: "free@example.com",
      password: PASSWORD,
    });
    expect(denied.status).toBe(401);
  });

  it("refuses to activate an account without an active purchase", async () => {
    await post(
      "/v1/admin/accounts",
      {
        email: "expired@example.com",
        password: PASSWORD,
        plan: "subscription",
        seats: 1,
        expiresAt: "2020-01-01T00:00:00Z",
      },
      "test-admin",
    );
    const result = await post("/v1/activate", {
      email: "expired@example.com",
      password: PASSWORD,
      device: device("j"),
    });
    expect(result.status).toBe(403);
    expect(result.body["error"]).toBe("no_purchase");
  });
});
