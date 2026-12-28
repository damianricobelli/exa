import "../mocks/sentry";

import { eq } from "drizzle-orm";
import { testClient } from "hono/testing";
import { serializeSigned } from "hono/utils/cookie";
import { decodeProtectedHeader, jwtVerify } from "jose";
import { generateKeyPairSync } from "node:crypto";
import { padHex, zeroHash } from "viem";
import { privateKeyToAddress } from "viem/accounts";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import deriveAddress from "@exactly/common/derive-address";
import { exaAccountFactoryAddress as factory } from "@exactly/common/generated/chain";
import appId from "@exactly/common/onesignal-app-id.web";

import createNotifications from "../../api/notifications";
import database, { credentials } from "../../database";
import createAuth from "../../middleware/auth";
import authSecret from "../../utils/auth-secret";
import notificationId from "../../utils/notification-id";
import createIdentity from "../../utils/notification-identity";

describe("notification identity", () => {
  const owner = privateKeyToAddress(padHex("0x2f1"));
  const account = deriveAddress(factory, { x: padHex(owner), y: zeroHash });
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const pem = privateKey.export({ format: "pem", type: "sec1" });

  beforeAll(async () => {
    await database
      .insert(credentials)
      .values([{ id: owner, publicKey: new Uint8Array(), account, factory, pandaId: null }]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["pem", pem],
    ["base64", Buffer.from(pem).toString("base64")],
  ])("signs the account of the session with a %s key", async (_, key) => {
    const response = await request(key, owner);
    const { token } = (await response.json()) as { token: string };
    const { payload } = await jwtVerify(token, publicKey, { issuer: appId });

    expect(response.status).toBe(200);
    expect(decodeProtectedHeader(token).alg).toBe("ES256");
    expect(payload.identity).toStrictEqual({ external_id: account });
    expect((payload.exp ?? 0) - (payload.iat ?? 0)).toBe(3600);
  });

  it("returns the account and no token without settings", async () => {
    const response = await request(undefined, owner);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({ id: account, token: null });
  });

  it("returns and signs a private id when it has a secret", async () => {
    vi.stubEnv("ONESIGNAL_ID_SECRET", "secret");
    const response = await request(pem, owner);
    const { id, token } = (await response.json()) as { id: string; token: string };
    const { payload } = await jwtVerify(token, publicKey);

    expect(id).toMatch(/^[\w-]{43}$/);
    expect(id).toBe(notificationId(account.toLowerCase()));
    expect(payload.identity).toStrictEqual({ external_id: id });
  });

  it("rejects requests without a session", async () => {
    const response = await request(pem);

    expect(response.status).toBe(401);
  });

  it("rejects a session without an account", async () => {
    const response = await request(pem, "missing");

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toStrictEqual({ code: "no credential" });
  });
});

describe("notification preferences", { concurrent: false }, () => {
  const id = "notification-preferences";
  const app = testClient(createNotifications({ auth: createAuth(authSecret), database, identity: createIdentity() }));
  const on = { deposits: true, maturities: true, transfers: true };

  beforeAll(async () => {
    await database
      .insert(credentials)
      .values([{ id, publicKey: new Uint8Array(), account: padHex("0x907e", { size: 20 }), factory }]);
  });

  it("starts with everything on", async () => {
    const response = await app.preferences.$get({}, await session(id));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual(on);
  });

  it("changes only what is sent", async () => {
    await app.preferences.$patch({ json: { deposits: false } }, await session(id));
    await app.preferences.$patch({ json: { deposits: false, transfers: false } }, await session(id));
    const response = await app.preferences.$patch({ json: { transfers: true } }, await session(id));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({ ...on, deposits: false });
    await expect(
      database.query.credentials.findFirst({
        columns: { mutedNotifications: true },
        where: eq(credentials.id, id),
      }),
    ).resolves.toStrictEqual({ mutedNotifications: ["deposits"] });
    const saved = await app.preferences.$get({}, await session(id));
    await expect(saved.json()).resolves.toStrictEqual({ ...on, deposits: false });
  });

  it("rejects a value that isn't a boolean", async () => {
    const response = await app.preferences.$patch({ json: { deposits: "no" as never } }, await session(id));

    expect(response.status).toBe(400);
  });

  it("rejects requests without a session", async () => {
    const responses = await Promise.all([app.preferences.$get({}), app.preferences.$patch({ json: {} })]);

    expect(responses.map(({ status }) => status)).toStrictEqual([401, 401]);
  });

  it("rejects a session without an account", async () => {
    const missing = await session("missing");
    const responses = await Promise.all([
      app.preferences.$get({}, missing),
      app.preferences.$patch({ json: { deposits: false } }, missing),
    ]);

    expect(responses.map(({ status }) => status)).toStrictEqual([500, 500]);
  });
});

async function session(credentialId: string) {
  return {
    headers: { cookie: await serializeSigned("credential_id", `${credentialId}.${Date.now() + 60_000}`, authSecret) },
  };
}

async function request(key?: string, credentialId?: string) {
  const app = createNotifications({ auth: createAuth(authSecret), database, identity: createIdentity(key) });
  return testClient(app).identity.$get({}, credentialId ? await session(credentialId) : undefined);
}
