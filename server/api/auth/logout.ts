import { Hono } from "hono";
import { deleteCookie } from "hono/cookie";
import { describeRoute, resolver } from "hono-openapi";
import { literal, object } from "valibot";

import { revoke, type Auth } from "../../middleware/auth";
import cookie from "../../utils/session-cookie";

import type { Redis } from "ioredis";

export default function logout({ auth, redis }: { auth: Auth; redis: Redis }) {
  return new Hono().post(
    "/",
    auth,
    describeRoute({
      summary: "Log out",
      description: "End the session of the request, so its cookie is no longer accepted.",
      tags: ["Credential"],
      security: [{ credentialAuth: [] }],
      responses: {
        200: {
          description: "Session ended",
          content: { "application/json": { schema: resolver(object({ code: literal("ok") })) } },
        },
      },
    }),
    async (c) => {
      const { credentialId, expires } = c.req.valid("cookie");
      await revoke(redis, credentialId, expires);
      deleteCookie(c, "credential_id", cookie);
      return c.json({ code: "ok" }, 200);
    },
  );
}
