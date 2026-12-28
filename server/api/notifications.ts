import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import { literal, nullable, object, parse, string } from "valibot";

import { Address } from "@exactly/common/validation";

import { credentials } from "../database/schema";
import notificationId from "../utils/notification-id";

import type * as schema from "../database/schema";
import type { Auth } from "../middleware/auth";
import type createIdentity from "../utils/notification-identity";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

export default function notifications({
  auth,
  database,
  identity,
}: {
  auth: Auth;
  database: NodePgDatabase<typeof schema>;
  identity: ReturnType<typeof createIdentity>;
}) {
  return new Hono().get(
    "/identity",
    auth,
    describeRoute({
      summary: "Get notification identity",
      description:
        "Return the id that receives the push notifications of the signed-in account, and a token valid for one hour that proves it to the provider. The token is `null` when the server has no identity key.",
      tags: ["Credential"],
      security: [{ credentialAuth: [] }],
      responses: {
        200: {
          description: "Notification identity",
          content: { "application/json": { schema: resolver(object({ id: string(), token: nullable(string()) })) } },
        },
        500: {
          description: "Credential not found",
          content: { "application/json": { schema: resolver(object({ code: literal("no credential") })) } },
        },
      },
    }),
    async (c) => {
      const credential = await database.query.credentials.findFirst({
        where: eq(credentials.id, c.req.valid("cookie").credentialId),
        columns: { account: true },
      });
      if (!credential) return c.json({ code: "no credential" }, 500);
      const id = notificationId(parse(Address, credential.account));
      return c.json({ id, token: identity ? await identity(id) : null }, 200);
    },
  );
}
