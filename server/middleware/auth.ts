import { captureException } from "@sentry/node";
import { getCookie, getSignedCookie } from "hono/cookie";
import { describeRoute, resolver } from "hono-openapi";
import { createHmac, timingSafeEqual } from "node:crypto";
import { literal, object } from "valibot";

import AUTH_EXPIRY from "@exactly/common/auth-expiry";

import type { Context, Next } from "hono";
import type { BlankInput, Env, Input, MiddlewareHandler } from "hono/types";
import type { Redis } from "ioredis";

export default function auth(secret: string, redis?: Redis): Auth {
  return Object.assign(
    async <E extends Env = Env, P extends string = string, I extends Input = BlankInput>(
      c: Context<E, P, AuthInput & I>,
      next: Next,
    ) => {
      await documentation(c, async () => {
        const signed = await getSignedCookie(c, secret, "credential_id");
        const cookie = signed === false ? unnamed(getCookie(c, "credential_id"), secret) : signed; // TODO remove once sessions signed by hono 4 expire
        const [, credentialId, expires] = (cookie ? /^(.+)\.(\d+)$/.exec(cookie) : null) ?? [];
        const remaining = Number(expires) - Date.now();
        if (!credentialId || !(remaining > 0 && remaining <= AUTH_EXPIRY + 60_000)) {
          c.res = c.json({ code: "unauthorized" }, 401);
          return;
        }
        if (
          await redis?.exists(revocation(credentialId, Number(expires))).catch((error: unknown) => {
            captureException(error, { level: "error" });
          })
        ) {
          c.res = c.json({ code: "unauthorized" }, 401);
          return;
        }
        c.req.addValidatedData("cookie", { credentialId, expires: Number(expires) });
        await next();
      });
      return c.res;
    },
    documentation,
  );
}

export async function revoke(redis: Redis, credentialId: string, expires: number) {
  await redis.set(revocation(credentialId, expires), "1", "PX", Math.max(expires - Date.now(), 1));
}

function revocation(credentialId: string, expires: number) {
  return `revoked:${credentialId}.${expires}`;
}

function unnamed(cookie: string | undefined, secret: string) {
  const [, value, signature] = (cookie ? /^(.+)\.([\d+/a-z]{43}=)$/i.exec(cookie) : null) ?? [];
  if (!value || !signature) return;
  const expected = createHmac("sha256", secret).update(value).digest();
  return timingSafeEqual(Buffer.from(signature, "base64"), expected) ? value : undefined;
}

const documentation = describeRoute({
  responses: {
    401: {
      description: "Missing or expired credential",
      content: {
        "application/json": {
          schema: resolver(object({ code: literal("unauthorized") })),
        },
      },
    },
  },
});

export type Auth = (<E extends Env = Env, P extends string = string, I extends Input = BlankInput>(
  c: Context<E, P, AuthInput & I>,
  next: Next,
) => Promise<Response | undefined>) &
  MiddlewareHandler<Env, string, AuthInput>;

type AuthInput = { out: { cookie: { credentialId: string; expires: number } } };
