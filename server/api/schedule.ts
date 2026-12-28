import { captureException } from "@sentry/node";
import { and, count, eq } from "drizzle-orm";
import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import {
  array,
  check,
  decimal,
  isoTimestamp,
  literal,
  maxEntries,
  maxLength,
  nonEmpty,
  nullable,
  object,
  picklist,
  pipe,
  record,
  string,
  transform,
  uuid,
  type InferOutput,
} from "valibot";

import { credentials, schedules } from "../database/schema";
import validator from "../utils/validator";
import validatorHook from "../utils/validator-hook";

import type * as schema from "../database/schema";
import type { Auth } from "../middleware/auth";
import type createQueue from "../workers/schedule/queue";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

export default function route({
  auth,
  database,
  schedule,
}: {
  auth: Auth;
  database: NodePgDatabase<typeof schema>;
  schedule: Pick<ReturnType<typeof createQueue>, "enqueue" | "remove">;
}) {
  return new Hono()
    .get(
      "/",
      auth,
      describeRoute({
        summary: "List scheduled sends",
        description: "Lists the sends the user scheduled, ordered by date.",
        tags: ["Schedule"],
        security: [{ credentialAuth: [] }],
        responses: {
          200: {
            description: "Scheduled sends",
            content: { "application/json": { schema: resolver(array(Schedule)) } },
          },
        },
      }),
      async (c) => {
        const rows = await database.query.schedules.findMany({
          where: eq(schedules.credentialId, c.req.valid("cookie").credentialId),
          orderBy: schedules.nextAt,
        });
        return c.json(rows.map((row) => serialize(row)) satisfies InferOutput<typeof Schedule>[], 200);
      },
    )
    .post(
      "/",
      auth,
      describeRoute({
        summary: "Schedule a send",
        description: "Reminds the user to confirm a send on the given date. Nothing moves without their passkey.",
        tags: ["Schedule"],
        security: [{ credentialAuth: [] }],
        responses: {
          201: {
            description: "Send scheduled",
            content: { "application/json": { schema: resolver(Schedule) } },
          },
          400: { description: "Bad request", content: { "application/json": { schema: malformed } } },
          409: {
            description: "Too many scheduled sends",
            content: { "application/json": { schema: resolver(object({ code: literal("schedule limit") })) } },
          },
        },
      }),
      validator("json", Send, validatorHook()),
      async (c) => {
        const { credentialId } = c.req.valid("cookie");
        const { nextAt, ...send } = c.req.valid("json");
        const created = await database.transaction(async (tx) => {
          await tx
            .select({ id: credentials.id })
            .from(credentials)
            .where(eq(credentials.id, credentialId))
            .for("no key update");
          const [used] = await tx
            .select({ total: count() })
            .from(schedules)
            .where(eq(schedules.credentialId, credentialId));
          if (used && used.total >= limit) return;
          const row = await tx
            .insert(schedules)
            .values({ ...send, credentialId, nextAt, startAt: nextAt })
            .returning()
            .then(([inserted]) => inserted!); // eslint-disable-line @typescript-eslint/no-non-null-assertion -- one row in, one row out
          await schedule.enqueue(row.id, nextAt);
          return row;
        });
        if (!created) return c.json({ code: "schedule limit" as const }, 409);
        return c.json(serialize(created) satisfies InferOutput<typeof Schedule>, 201);
      },
    )
    .put(
      "/:id",
      auth,
      describeRoute({
        summary: "Change a scheduled send",
        description: "Replaces the send and its date. The previous reminder no longer fires.",
        tags: ["Schedule"],
        security: [{ credentialAuth: [] }],
        responses: {
          200: {
            description: "Scheduled send changed",
            content: { "application/json": { schema: resolver(Schedule) } },
          },
          400: { description: "Bad request", content: { "application/json": { schema: malformed } } },
          404: { description: "Scheduled send not found", content: { "application/json": { schema: missing } } },
        },
      }),
      validator("param", Parameter, validatorHook()),
      validator("json", Send, validatorHook()),
      async (c) => {
        const { nextAt, ...send } = c.req.valid("json");
        const where = owned(c.req.valid("param").id, c.req.valid("cookie").credentialId);
        const changed = await database.transaction(async (tx) => {
          const [previous] = await tx.select({ nextAt: schedules.nextAt }).from(schedules).where(where).for("update");
          const [row] = await tx
            .update(schedules)
            .set({ ...send, dueAt: null, nextAt, startAt: nextAt })
            .where(where)
            .returning();
          if (!previous || !row) return;
          await schedule.enqueue(row.id, nextAt);
          return { previous: previous.nextAt, row };
        });
        if (!changed) return c.json({ code: "not found" as const }, 404);
        const { previous, row: updated } = changed;
        if (previous.getTime() !== nextAt.getTime()) await forget(updated.id, previous);
        return c.json(serialize(updated) satisfies InferOutput<typeof Schedule>, 200);
      },
    )
    .post(
      "/:id/done",
      auth,
      describeRoute({
        summary: "Complete a scheduled send",
        description: "Marks the pending occurrence as sent. A send that doesn't repeat is removed.",
        tags: ["Schedule"],
        security: [{ credentialAuth: [] }],
        responses: {
          200: {
            description: "Occurrence completed",
            content: { "application/json": { schema: resolver(object({ code: literal("ok") })) } },
          },
          400: { description: "Bad request", content: { "application/json": { schema: malformed } } },
          404: { description: "Scheduled send not found", content: { "application/json": { schema: missing } } },
        },
      }),
      validator("param", Parameter, validatorHook()),
      async (c) => {
        const where = owned(c.req.valid("param").id, c.req.valid("cookie").credentialId);
        const found = await database.query.schedules.findFirst({ where, columns: { frequency: true } });
        if (!found) return c.json({ code: "not found" as const }, 404);
        await (found.frequency
          ? database.update(schedules).set({ dueAt: null }).where(where)
          : database.delete(schedules).where(where));
        return c.json({ code: "ok" as const }, 200);
      },
    )
    .delete(
      "/:id",
      auth,
      describeRoute({
        summary: "Cancel a scheduled send",
        description: "Removes the scheduled send and its reminders.",
        tags: ["Schedule"],
        security: [{ credentialAuth: [] }],
        responses: {
          200: {
            description: "Scheduled send canceled",
            content: { "application/json": { schema: resolver(object({ code: literal("ok") })) } },
          },
          400: { description: "Bad request", content: { "application/json": { schema: malformed } } },
          404: { description: "Scheduled send not found", content: { "application/json": { schema: missing } } },
        },
      }),
      validator("param", Parameter, validatorHook()),
      async (c) => {
        const deleted = await database
          .delete(schedules)
          .where(owned(c.req.valid("param").id, c.req.valid("cookie").credentialId))
          .returning({ id: schedules.id, nextAt: schedules.nextAt });
        if (deleted.length === 0) return c.json({ code: "not found" as const }, 404);
        for (const { id, nextAt } of deleted) await forget(id, nextAt);
        return c.json({ code: "ok" as const }, 200);
      },
    );

  function forget(id: string, at: Date) {
    return schedule.remove(id, at).catch((error: unknown) => captureException(error, { level: "error" }));
  }
}

const limit = 50;
const Parameter = object({ id: pipe(string(), uuid()) });
const malformed = resolver(object({ code: literal("bad request") }));
const missing = resolver(object({ code: literal("not found") }));
const fields = {
  kind: picklist(["bank", "crypto"]),
  amount: pipe(
    string(),
    maxLength(40),
    decimal(),
    check((amount) => Number(amount) > 0, "bad amount"),
  ),
  currency: pipe(string(), nonEmpty(), maxLength(16)),
  recipient: pipe(string(), nonEmpty(), maxLength(100)),
  params: pipe(record(pipe(string(), maxLength(40)), pipe(string(), maxLength(200))), maxEntries(20)),
  frequency: nullable(picklist(["weekly", "monthly"])),
};
const Send = object({
  ...fields,
  nextAt: pipe(
    string(),
    isoTimestamp(),
    transform((value) => new Date(value)),
    check((at) => at.getTime() > Date.now() && at.getTime() < Date.now() + 366 * 24 * 60 * 60_000, "bad date"),
  ),
});
const Schedule = object({ id: string(), ...fields, nextAt: string(), dueAt: nullable(string()) });

function owned(id: string, credentialId: string) {
  return and(eq(schedules.id, id), eq(schedules.credentialId, credentialId));
}

function serialize({
  amount,
  currency,
  dueAt,
  frequency,
  id,
  kind,
  nextAt,
  params,
  recipient,
}: typeof schedules.$inferSelect) {
  return {
    id,
    kind,
    amount,
    currency,
    recipient,
    params,
    frequency,
    nextAt: nextAt.toISOString(),
    dueAt: dueAt?.toISOString() ?? null,
  };
}
