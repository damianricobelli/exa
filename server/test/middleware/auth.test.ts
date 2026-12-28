import "../mocks/sentry";

import { captureException } from "@sentry/node";
import { Hono } from "hono";
import { serializeSigned } from "hono/utils/cookie";
import { describeRoute, resolver } from "hono-openapi";
import { createHmac } from "node:crypto";
import { number, object, string } from "valibot";
import { describe, expect, it } from "vitest";

import AUTH_EXPIRY from "@exactly/common/auth-expiry";

import logout from "../../api/auth/logout";
import createAuth, { type Auth } from "../../middleware/auth";
import authSecret from "../../utils/auth-secret";
import redis from "../../utils/redis";

import type { Redis } from "ioredis";

const app = protect(createAuth(authSecret));

function protect(auth: Auth) {
  return new Hono().get(
    "/",
    auth,
    describeRoute({
      responses: {
        200: {
          description: "Credential",
          content: { "application/json": { schema: resolver(object({ credentialId: string(), expires: number() })) } },
        },
      },
    }),
    (c) => c.json(c.req.valid("cookie")),
  );
}

describe("auth middleware", () => {
  it("accepts unexpired cookie", async () => {
    const expires = Date.now() + 60_000;
    const response = await request(`credential.${expires}`);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({ credentialId: "credential", expires });
  });

  it("rejects expired cookie", async () => {
    const response = await request(`credential.${Date.now() - 1}`);
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toStrictEqual({ code: "unauthorized" });
  });

  it("accepts expiry issued by a server with a skewed clock", async () => {
    const response = await request(`credential.${Date.now() + AUTH_EXPIRY + 5000}`);
    expect(response.status).toBe(200);
  });

  it("rejects expiry beyond session lifetime", async () => {
    const response = await request(`credential.${Date.now() + 2 * AUTH_EXPIRY}`);
    expect(response.status).toBe(401);
  });

  it("rejects unbounded expiry", async () => {
    const response = await request(`credential.${"9".repeat(400)}`);
    expect(response.status).toBe(401);
  });

  it("rejects cookie without expiry", async () => {
    const response = await request("credential");
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toStrictEqual({ code: "unauthorized" });
  });

  it("rejects cookie with tampered expiry", async () => {
    const expires = Date.now() + 60_000;
    const cookie = await serializeSigned("credential_id", `credential.${expires}`, authSecret);
    const tampered = cookie.replace(`.${expires}.`, `.${expires + 60_000}.`);
    expect(tampered).not.toBe(cookie);
    const response = await app.request("/", { headers: { cookie: tampered } });
    expect(response.status).toBe(401);
  });

  it("accepts cookie signed without its name", async () => {
    const expires = Date.now() + 60_000;
    const response = await unnamed(`credential.${expires}`, authSecret);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({ credentialId: "credential", expires });
  });

  it("rejects cookie signed without its name by another secret", async () => {
    const response = await unnamed(`credential.${Date.now() + 60_000}`, "another");
    expect(response.status).toBe(401);
  });

  it("rejects tampered cookie signed without its name", async () => {
    const expires = Date.now() + 60_000;
    const signature = createHmac("sha256", authSecret).update(`credential.${expires}`).digest("base64");
    const cookie = `credential_id=${encodeURIComponent(`another.${expires}.${signature}`)}`;
    const response = await app.request("/", { headers: { cookie } });
    expect(response.status).toBe(401);
  });

  it("rejects expired cookie signed without its name", async () => {
    const response = await unnamed(`credential.${Date.now() - 1}`, authSecret);
    expect(response.status).toBe(401);
  });

  it("takes credential up to last separator", async () => {
    const expires = Date.now() + 60_000;
    const response = await request(`a.1.${expires}`);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({ credentialId: "a.1", expires });
  });

  it("rejects non-numeric expiry", async () => {
    const response = await request(`credential.${Date.now() + 60_000}ms`);
    expect(response.status).toBe(401);
  });

  it("ends only the session that logs out", async () => {
    const auth = createAuth(authSecret, redis);
    const sessions = protect(auth).route("/logout", logout({ auth, redis }));
    const expires = Date.now() + 60_000;
    const [ended, other] = await Promise.all(
      [expires, expires + 1].map(async (time) => ({
        headers: { cookie: await serializeSigned("credential_id", `logout-test.${time}`, authSecret) },
      })),
    );

    const response = await sessions.request("/logout", { method: "POST", ...ended });

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/^credential_id=; Max-Age=0;/);
    const replies = await Promise.all([ended, other].map(async (session) => sessions.request("/", session)));
    expect(replies.map(({ status }) => status)).toStrictEqual([401, 200]);
  });

  it("accepts a session when ended sessions can't be read", async () => {
    const error = new Error("redis down");
    const auth = createAuth(authSecret, { exists: () => Promise.reject(error) } as unknown as Redis);
    const sessions = protect(auth);

    const response = await sessions.request("/", {
      headers: { cookie: await serializeSigned("credential_id", `logout-test.${Date.now() + 60_000}`, authSecret) },
    });

    expect(response.status).toBe(200);
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error, { level: "error" });
  });

  it("rejects missing cookie", async () => {
    const response = await app.request("/");
    expect(response.status).toBe(401);
  });
});

async function request(value: string) {
  return app.request("/", { headers: { cookie: await serializeSigned("credential_id", value, authSecret) } });
}

async function unnamed(value: string, secret: string) {
  const signature = createHmac("sha256", secret).update(value).digest("base64");
  return app.request("/", { headers: { cookie: `credential_id=${encodeURIComponent(`${value}.${signature}`)}` } });
}
