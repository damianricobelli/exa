import { eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import { boolean, literal, nullable, object, optional, parse, string, type InferOutput } from "valibot";

import { Address } from "@exactly/common/validation";

import { credentials } from "../database/schema";
import notificationId from "../utils/notification-id";
import { topics } from "../utils/onesignal";
import validator from "../utils/validator";
import validatorHook from "../utils/validator-hook";

import type * as schema from "../database/schema";
import type { Auth } from "../middleware/auth";
import type createIdentity from "../utils/notification-identity";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

const Preferences = object({ deposits: boolean(), maturities: boolean(), transfers: boolean() });

const UpdatePreferences = object({
  deposits: optional(boolean()),
  maturities: optional(boolean()),
  transfers: optional(boolean()),
});

export default function notifications({
  auth,
  database,
  identity,
}: {
  auth: Auth;
  database: NodePgDatabase<typeof schema>;
  identity: ReturnType<typeof createIdentity>;
}) {
  return new Hono()
    .get(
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
    )
    .get(
      "/preferences",
      auth,
      describeRoute({
        summary: "Get notification preferences",
        description:
          "Return which optional push notifications the account receives. Notices about failures, security or pending actions are always sent.",
        tags: ["Credential"],
        security: [{ credentialAuth: [] }],
        responses: {
          200: {
            description: "Notification preferences",
            content: { "application/json": { schema: resolver(Preferences) } },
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
          columns: { mutedNotifications: true },
        });
        if (!credential) return c.json({ code: "no credential" }, 500);
        return c.json(preferences(credential.mutedNotifications), 200);
      },
    )
    .patch(
      "/preferences",
      auth,
      describeRoute({
        summary: "Update notification preferences",
        description: "Turn optional push notifications on or off. Omitted ones keep their value.",
        tags: ["Credential"],
        security: [{ credentialAuth: [] }],
        responses: {
          200: {
            description: "Notification preferences",
            content: { "application/json": { schema: resolver(Preferences) } },
          },
          400: {
            description: "Bad request",
            content: { "application/json": { schema: resolver(object({ code: literal("bad request") })) } },
          },
          500: {
            description: "Credential not found",
            content: { "application/json": { schema: resolver(object({ code: literal("no credential") })) } },
          },
        },
      }),
      validator("json", UpdatePreferences, validatorHook()),
      async (c) => {
        const changes = c.req.valid("json");
        const [credential] = await database
          .update(credentials)
          .set({
            mutedNotifications: topics.reduce(
              (muted, topic) => {
                if (changes[topic] === undefined) return muted;
                const rest = sql`array_remove(${muted}, ${topic})`;
                return changes[topic] ? rest : sql`array_append(${rest}, ${topic})`;
              },
              sql`${credentials.mutedNotifications}`,
            ),
          })
          .where(eq(credentials.id, c.req.valid("cookie").credentialId))
          .returning({ mutedNotifications: credentials.mutedNotifications });
        if (!credential) return c.json({ code: "no credential" }, 500);
        return c.json(preferences(credential.mutedNotifications), 200);
      },
    );
}

function preferences(muted: string[]): InferOutput<typeof Preferences> {
  return {
    deposits: !muted.includes("deposits"),
    maturities: !muted.includes("maturities"),
    transfers: !muted.includes("transfers"),
  };
}
