import { captureException, setUser } from "@sentry/node";
import { UnrecoverableError } from "bullmq";
import { and, eq, isNull, ne, or } from "drizzle-orm";
import { v5 } from "uuid";
import * as v from "valibot";

import { attempts, following, name, type Job } from "./job";
import { schedules } from "../../database/schema";
import t, { f } from "../../i18n";
import createWorker from "../worker";

import type createQueue from "./queue";
import type * as schema from "../../database/schema";
import type createOnesignal from "../../utils/onesignal";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Redis } from "ioredis";

export default function worker({
  bullmq,
  database,
  onesignal,
  schedule,
}: {
  bullmq: Redis;
  database: NodePgDatabase<typeof schema>;
  onesignal: ReturnType<typeof createOnesignal>;
  schedule: Pick<ReturnType<typeof createQueue>, "enqueue">;
}) {
  return createWorker<Job>({
    attempts,
    bullmq,
    failed(job, error) {
      captureException(error, {
        level: "error",
        extra: { attempts: job?.attemptsMade, id: job?.id },
        tags: { queue: name },
      });
    },
    name,
    ready: database.query.schedules
      .findMany({
        where: or(isNull(schedules.dueAt), ne(schedules.dueAt, schedules.nextAt)),
        columns: { id: true, nextAt: true },
      })
      .then((pending) => Promise.all(pending.map(({ id, nextAt }) => schedule.enqueue(id, nextAt)))),
    async process(job, span) {
      const data = v.safeParse(v.object({ at: v.number(), id: v.string() }), job.data);
      if (!data.success) {
        throw Object.assign(new UnrecoverableError("invalid job data"), { cause: new v.ValiError(data.issues) });
      }
      const at = new Date(data.output.at);
      const found = await database.query.schedules.findFirst({
        where: and(eq(schedules.id, data.output.id), or(eq(schedules.nextAt, at), eq(schedules.dueAt, at))),
        with: { credential: { columns: { account: true } } },
      });
      span.setAttribute("schedule.found", !!found);
      if (!found) return;
      const { amount, credential, currency, id, kind, recipient } = found;
      setUser({ id: credential.account });
      const nextAt = found.nextAt > at ? found.nextAt : following(found, new Date(Math.max(at.getTime(), Date.now())));
      await database
        .update(schedules)
        .set({ dueAt: at, ...(nextAt && { nextAt }) })
        .where(and(eq(schedules.id, id), eq(schedules.nextAt, at)));
      if (nextAt) await schedule.enqueue(id, nextAt);
      await onesignal.sendPushNotification({
        userId: credential.account,
        headings: t("Scheduled send"),
        contents: t("Confirm with your passkey to send {{amount}} to {{recipient}}", {
          amount:
            kind === "bank"
              ? f(amount, currency)
              : Object.fromEntries(
                  Object.entries(f(amount)).map(([language, value]) => [language, `${value} ${currency}`]),
                ),
          recipient,
        }),
        idempotencyKey: v5(`https://exact.ly/schedule/${id}/${at.getTime()}`, v5.URL),
        path: `/scheduled?id=${id}`,
        topic: `schedule/${id}`,
      });
    },
  });
}
