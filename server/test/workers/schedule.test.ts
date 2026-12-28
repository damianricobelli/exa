import sendPushNotification from "../mocks/onesignal";
import "../mocks/sentry";

import { captureException, setUser } from "@sentry/node";
import { Queue, QueueEvents } from "bullmq";
import { eq } from "drizzle-orm";
import { v5 } from "uuid";
import { parse } from "valibot";
import { hexToBytes, padHex, zeroHash } from "viem";
import { privateKeyToAddress } from "viem/accounts";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import deriveAddress from "@exactly/common/derive-address";
import { exaAccountFactoryAddress } from "@exactly/common/generated/chain";
import { Address } from "@exactly/common/validation";

import database, { credentials, schedules } from "../../database";
import createOnesignal from "../../utils/onesignal";
import redis, { bullmq } from "../../utils/redis";
import { following } from "../../workers/schedule/job";
import createSchedule from "../../workers/schedule/queue";
import scheduleWorker from "../../workers/schedule/worker";
import { finished, tip } from "../redis";

const credentialId = "schedule-worker";
const owner = padHex(privateKeyToAddress(padHex("0x5c4ed")));
const account = deriveAddress(parse(Address, exaAccountFactoryAddress), { x: owner, y: zeroHash });
const queue = new Queue("schedule", { connection: bullmq });
const events = new QueueEvents("schedule", { connection: bullmq, lastEventId: await tip(bullmq, queue) });
const schedule = createSchedule(redis);
const send = {
  credentialId,
  kind: "bank",
  amount: "450",
  currency: "EUR",
  recipient: "Ana",
  params: { currency: "EUR", amount: "450" },
} as const;

describe("schedule worker", () => {
  let worker: ReturnType<typeof scheduleWorker>;

  beforeAll(async () => {
    await database.insert(credentials).values({
      id: credentialId,
      publicKey: new Uint8Array(hexToBytes(owner)),
      account,
      factory: exaAccountFactoryAddress,
    });
    worker = scheduleWorker({ bullmq, database, onesignal: createOnesignal("onesignal"), schedule });
    await Promise.all([worker.ready, events.waitUntilReady()]);
  });

  beforeEach(() => vi.clearAllMocks());

  afterAll(async () => {
    await worker.close();
    await Promise.all([events.close(), queue.close(), schedule.close()]);
    await database.delete(credentials).where(eq(credentials.id, credentialId));
  });

  it("reminds once and keeps a send that doesn't repeat until it is confirmed", async () => {
    const at = new Date(Date.now() + 300);
    const id = await insert({ nextAt: at, startAt: at });
    const done = finished(events, `${id}-${at.getTime()}`);

    await schedule.enqueue(id, at);
    await done;

    expect(sendPushNotification).toHaveBeenCalledExactlyOnceWith({
      userId: account,
      headings: { en: "Scheduled send", es: "Envío programado", pt: "Envio programado" },
      contents: {
        en: "Confirm with your passkey to send €450.00 to Ana",
        es: "Confirma con tu passkey para enviar EUR\u00A0450,00 a Ana",
        pt: "Confirme com sua passkey para enviar €\u00A0450,00 para Ana",
      },
      idempotencyKey: v5(`https://exact.ly/schedule/${id}/${at.getTime()}`, v5.URL),
      path: `/scheduled?id=${id}`,
      topic: `schedule/${id}`,
    });
    expect(setUser).toHaveBeenCalledWith({ id: account });
    await expect(read(id)).resolves.toMatchObject({ dueAt: at, nextAt: at, startAt: at });
    expect(captureException).not.toHaveBeenCalled();
  });

  it("removes a waiting reminder and leaves the one being delivered", async () => {
    const later = new Date(Date.now() + 60 * 60_000);
    const id = await insert({ nextAt: later, startAt: later });
    await schedule.enqueue(id, later);
    await expect(schedule.remove(id, later)).resolves.toBe(1);
    await expect(queue.getJob(`${id}-${later.getTime()}`)).resolves.toBeUndefined();

    const at = new Date(Date.now() - 1000);
    await database.update(schedules).set({ nextAt: at, startAt: at }).where(eq(schedules.id, id));
    const delivering = Promise.withResolvers<undefined>();
    const release = Promise.withResolvers<Record<string, never>>();
    sendPushNotification.mockImplementationOnce(() => {
      delivering.resolve(undefined); // eslint-disable-line unicorn/no-useless-undefined
      return release.promise;
    });
    const done = finished(events, `${id}-${at.getTime()}`);
    await schedule.enqueue(id, at);
    await delivering.promise;
    await expect(schedule.remove(id, at)).resolves.toBe(0);
    release.resolve({});
    await done;

    expect(captureException).not.toHaveBeenCalled();
  });

  it("moves a repeating send to its next date and queues it", async () => {
    const at = new Date(Date.now() - 1000);
    const next = new Date(at.getTime() + 7 * 24 * 60 * 60_000);
    const id = await insert({
      amount: "1234.5",
      currency: "USDC",
      frequency: "weekly",
      kind: "crypto",
      nextAt: at,
      startAt: at,
    });
    const done = finished(events, `${id}-${at.getTime()}`);

    await schedule.enqueue(id, at);
    await done;

    expect(sendPushNotification).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        contents: {
          en: "Confirm with your passkey to send 1,234.5 USDC to Ana",
          es: "Confirma con tu passkey para enviar 1.234,5 USDC a Ana",
          pt: "Confirme com sua passkey para enviar 1.234,5 USDC para Ana",
        },
      }),
    );
    await expect(read(id)).resolves.toMatchObject({ dueAt: at, nextAt: next, startAt: at });
    const queued = await queue.getJob(`${id}-${next.getTime()}`);
    expect(queued?.data).toMatchObject({ id, at: next.getTime() });
    await expect(queued?.isDelayed()).resolves.toBe(true);
    await queued?.remove();
  });

  it("skips a send that was canceled or moved to another date", async () => {
    const at = new Date(Date.now() - 1000);
    const moved = new Date(Date.now() + 60_000);
    const id = await insert({ nextAt: moved, startAt: moved });
    const done = finished(events, `${id}-${at.getTime()}`);

    await schedule.enqueue(id, at);
    await done;

    expect(sendPushNotification).not.toHaveBeenCalled();
    await expect(read(id)).resolves.toMatchObject({ dueAt: null, nextAt: moved });
  });

  it("retries a reminder that wasn't delivered", async () => {
    const at = new Date(Date.now() - 1000);
    const id = await insert({ nextAt: at, startAt: at });
    const done = finished(events, `${id}-${at.getTime()}`);
    sendPushNotification.mockRejectedValueOnce(new Error("onesignal down"));

    await schedule.enqueue(id, at);
    await done;

    expect(sendPushNotification).toHaveBeenCalledTimes(2);
    const [first, second] = sendPushNotification.mock.calls;
    expect(second).toStrictEqual(first);
    await expect(read(id)).resolves.toMatchObject({ dueAt: at });
    expect(captureException).not.toHaveBeenCalled();
  });

  it("keeps repeating after a reminder that is never delivered", async () => {
    const at = new Date(Date.now() - 1000);
    const next = new Date(at.getTime() + 7 * 24 * 60 * 60_000);
    const id = await insert({ frequency: "weekly", nextAt: at, startAt: at });
    const done = finished(events, `${id}-${at.getTime()}`);
    sendPushNotification.mockRejectedValueOnce(new Error("onesignal down"));

    await queue.add("schedule", { id, at: at.getTime() }, { jobId: `${id}-${at.getTime()}`, attempts: 1 });

    await expect(done).rejects.toThrow("onesignal down");
    await expect(read(id)).resolves.toMatchObject({ dueAt: at, nextAt: next });
    const queued = await queue.getJob(`${id}-${next.getTime()}`);
    await expect(queued?.isDelayed()).resolves.toBe(true);
    await queued?.remove();
  });

  it("drops a retry once the send is confirmed", async () => {
    const at = new Date(Date.now() - 1000);
    const next = new Date(at.getTime() + 7 * 24 * 60 * 60_000);
    const id = await insert({ frequency: "weekly", nextAt: next, startAt: at });
    const done = finished(events, `${id}-${at.getTime()}`);

    await schedule.enqueue(id, at);
    await done;

    expect(sendPushNotification).not.toHaveBeenCalled();
    await expect(read(id)).resolves.toMatchObject({ dueAt: null, nextAt: next });
  });

  it("queues the reminders missing from redis when it starts", async () => {
    const at = new Date(Date.now() + 24 * 60 * 60_000);
    const fired = new Date(Date.now() - 1000);
    const [lost, waiting] = await Promise.all([
      insert({ nextAt: at, startAt: at }),
      insert({ dueAt: fired, nextAt: fired, startAt: fired }),
    ]);
    const restarted = scheduleWorker({ bullmq, database, onesignal: createOnesignal("onesignal"), schedule });

    await restarted.ready;
    await restarted.close();

    const queued = await queue.getJob(`${lost}-${at.getTime()}`);
    await expect(queued?.isDelayed()).resolves.toBe(true);
    await expect(queue.getJob(`${waiting}-${fired.getTime()}`)).resolves.toBeUndefined();
    await queued?.remove();
  });

  it("captures invalid jobs without retrying", async () => {
    const id = `invalid-${Date.now()}`;
    const done = finished(events, id);

    await queue.add("schedule", { id: 1 }, { jobId: id, attempts: 10 });

    await expect(done).rejects.toThrow("invalid job data");
    await vi.waitFor(() => {
      expect(captureException).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ message: "invalid job data" }),
        { level: "error", extra: { attempts: 1, id }, tags: { queue: "schedule" } },
      );
    });
    expect(sendPushNotification).not.toHaveBeenCalled();
  });
});

describe("following", () => {
  it.each([
    { frequency: null, startAt: "2026-01-31T12:00:00.000Z", after: "2026-01-31T12:00:00.000Z", next: undefined },
    {
      frequency: "weekly",
      startAt: "2026-01-28T12:00:00.000Z",
      after: "2026-01-28T12:00:00.000Z",
      next: "2026-02-04T12:00:00.000Z",
    },
    {
      frequency: "weekly",
      startAt: "2026-01-28T12:00:00.000Z",
      after: "2026-02-12T00:00:00.000Z",
      next: "2026-02-18T12:00:00.000Z",
    },
    {
      frequency: "monthly",
      startAt: "2026-01-31T12:00:00.000Z",
      after: "2026-01-31T12:00:00.000Z",
      next: "2026-02-28T12:00:00.000Z",
    },
    {
      frequency: "monthly",
      startAt: "2026-01-31T12:00:00.000Z",
      after: "2026-02-28T12:00:00.000Z",
      next: "2026-03-31T12:00:00.000Z",
    },
    {
      frequency: "monthly",
      startAt: "2026-12-15T12:00:00.000Z",
      after: "2026-12-15T12:00:00.000Z",
      next: "2027-01-15T12:00:00.000Z",
    },
  ] as const)("finds $next after $after when $frequency", ({ after, frequency, next, startAt }) => {
    expect(following({ frequency, startAt: new Date(startAt) }, new Date(after))?.toISOString()).toBe(next);
  });
});

async function insert(values: Partial<typeof schedules.$inferInsert> & { nextAt: Date; startAt: Date }) {
  const [row] = await database
    .insert(schedules)
    .values({ ...send, ...values })
    .returning({ id: schedules.id });
  if (!row) throw new Error("missing schedule");
  return row.id;
}

function read(id: string) {
  return database.query.schedules.findFirst({ where: eq(schedules.id, id) });
}
