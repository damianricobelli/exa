import "../mocks/auth";
import "../mocks/sentry";

import { captureException } from "@sentry/node";
import { eq } from "drizzle-orm";
import { testClient } from "hono/testing";
import { parse } from "valibot";
import { hexToBytes, padHex, zeroHash } from "viem";
import { privateKeyToAddress } from "viem/accounts";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import deriveAddress from "@exactly/common/derive-address";
import { exaAccountFactoryAddress } from "@exactly/common/generated/chain";
import { Address } from "@exactly/common/validation";

import route from "../../api/schedule";
import database, { credentials, schedules } from "../../database";
import authenticate from "../../middleware/auth";

import type createQueue from "../../workers/schedule/queue";

const enqueue = vi.fn<ReturnType<typeof createQueue>["enqueue"]>();
const remove = vi.fn<ReturnType<typeof createQueue>["remove"]>();
const appClient = testClient(route({ auth: authenticate(""), database, schedule: { enqueue, remove } }));
const headers = { headers: { "test-credential-id": "schedule-api" } };
const others = { headers: { "test-credential-id": "schedule-other" } };
const nextAt = new Date(Date.now() + 24 * 60 * 60_000).toISOString();
const send = {
  kind: "bank",
  amount: "450.5",
  currency: "EUR",
  recipient: "Ana",
  params: { currency: "EUR", amount: "450.5" },
  frequency: "monthly",
  nextAt,
} as const;
const unknown = "00000000-0000-4000-8000-000000000000";

describe("/schedule", () => {
  beforeAll(async () => {
    await database.insert(credentials).values(
      ["schedule-api", "schedule-other"].map((id, index) => {
        const owner = padHex(privateKeyToAddress(padHex(`0x5c4ed${index}`)));
        return {
          id,
          publicKey: new Uint8Array(hexToBytes(owner)),
          account: deriveAddress(parse(Address, exaAccountFactoryAddress), { x: owner, y: zeroHash }),
          factory: exaAccountFactoryAddress,
        };
      }),
    );
  });

  beforeEach(async () => {
    vi.mocked(captureException).mockClear();
    enqueue.mockReset().mockResolvedValue();
    remove.mockReset().mockResolvedValue(1);
    await database.delete(schedules).where(eq(schedules.credentialId, "schedule-api"));
  });

  afterAll(async () => {
    await database.delete(credentials).where(eq(credentials.id, "schedule-api"));
    await database.delete(credentials).where(eq(credentials.id, "schedule-other"));
  });

  it("schedules a send and lists it only to its owner", async () => {
    const response = await appClient.index.$post({ json: send }, headers);

    expect(response.status).toBe(201);
    const created = await response.json();
    expect(created).toStrictEqual({ ...send, id: expect.any(String) as string, dueAt: null });
    if (!("id" in created)) throw new Error("missing id");
    expect(enqueue).toHaveBeenCalledExactlyOnceWith(created.id, new Date(nextAt));
    await expect(list(headers)).resolves.toStrictEqual([created]);
    await expect(list(others)).resolves.toStrictEqual([]);
  });

  it("stores nothing when the reminder can't be queued", async () => {
    enqueue.mockRejectedValue(new Error("redis down"));

    const response = await appClient.index.$post({ json: send }, headers);

    expect(response.status).toBe(500);
    await expect(list(headers)).resolves.toStrictEqual([]);
  });

  it("limits how many sends a user schedules", async () => {
    await database.insert(schedules).values(
      Array.from({ length: 50 }, () => ({
        ...send,
        credentialId: "schedule-api",
        nextAt: new Date(nextAt),
        startAt: new Date(nextAt),
      })),
    );

    const response = await appClient.index.$post({ json: send }, headers);

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toStrictEqual({ code: "schedule limit" });
    expect(enqueue).not.toHaveBeenCalled();
  });

  it("keeps the limit when sends arrive together", async () => {
    await database.insert(schedules).values(
      Array.from({ length: 48 }, () => ({
        ...send,
        credentialId: "schedule-api",
        nextAt: new Date(nextAt),
        startAt: new Date(nextAt),
      })),
    );

    const responses = await Promise.all(
      Array.from({ length: 8 }, () => appClient.index.$post({ json: send }, headers)),
    );

    expect(responses.map(({ status }) => status).toSorted()).toStrictEqual([201, 201, 409, 409, 409, 409, 409, 409]);
    await expect(list(headers)).resolves.toHaveLength(50);
    expect(enqueue).toHaveBeenCalledTimes(2);
  });

  it.each([
    { nextAt: new Date(Date.now() - 1000).toISOString() },
    { nextAt: new Date(Date.now() + 400 * 24 * 60 * 60_000).toISOString() },
    { nextAt: "tomorrow" },
    { amount: "-1" },
    { amount: "0" },
    { recipient: "" },
  ])("rejects $nextAt $amount $recipient", async (invalid) => {
    const response = await appClient.index.$post({ json: { ...send, ...invalid } }, headers);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toStrictEqual({ code: "bad request" });
    expect(captureException).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ message: "bad request" }),
      expect.anything(),
    );
    expect(enqueue).not.toHaveBeenCalled();
  });

  it("changes a send and clears its pending occurrence", async () => {
    const id = await create();
    await database.update(schedules).set({ dueAt: new Date() }).where(eq(schedules.id, id));
    const later = new Date(Date.now() + 48 * 60 * 60_000).toISOString();

    const response = await appClient[":id"].$put(
      { param: { id }, json: { ...send, amount: "10", frequency: null, nextAt: later } },
      headers,
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({
      ...send,
      id,
      amount: "10",
      frequency: null,
      nextAt: later,
      dueAt: null,
    });
    expect(enqueue).toHaveBeenLastCalledWith(id, new Date(later));
    expect(remove).toHaveBeenCalledExactlyOnceWith(id, new Date(nextAt));
  });

  it("keeps the reminder of a send changed without moving its date", async () => {
    const id = await create();

    const response = await appClient[":id"].$put({ param: { id }, json: { ...send, amount: "10" } }, headers);

    expect(response.status).toBe(200);
    expect(remove).not.toHaveBeenCalled();
  });

  it("changes and cancels a send when its old reminder can't be removed", async () => {
    const id = await create();
    const error = new Error("redis down");
    remove.mockRejectedValue(error);
    const later = new Date(Date.now() + 48 * 60 * 60_000).toISOString();

    const changed = await appClient[":id"].$put({ param: { id }, json: { ...send, nextAt: later } }, headers);
    const canceled = await appClient[":id"].$delete({ param: { id } }, headers);

    expect([changed.status, canceled.status]).toStrictEqual([200, 200]);
    await expect(list(headers)).resolves.toStrictEqual([]);
    expect(captureException).toHaveBeenCalledTimes(2);
    expect(captureException).toHaveBeenCalledWith(error, { level: "error" });
  });

  it("clears the pending occurrence of a send that repeats", async () => {
    const id = await create();
    await database
      .update(schedules)
      .set({ dueAt: new Date(nextAt) })
      .where(eq(schedules.id, id));
    await expect(list(headers)).resolves.toMatchObject([{ id, dueAt: nextAt }]);

    const response = await appClient[":id"].done.$post({ param: { id } }, headers);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({ code: "ok" });
    await expect(list(headers)).resolves.toMatchObject([{ id, dueAt: null }]);
  });

  it("removes a send that doesn't repeat once it is done", async () => {
    const id = await create({ frequency: null });

    const response = await appClient[":id"].done.$post({ param: { id } }, headers);

    expect(response.status).toBe(200);
    await expect(list(headers)).resolves.toStrictEqual([]);
  });

  it("cancels a send", async () => {
    const id = await create();

    const response = await appClient[":id"].$delete({ param: { id } }, headers);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({ code: "ok" });
    await expect(list(headers)).resolves.toStrictEqual([]);
    expect(remove).toHaveBeenCalledExactlyOnceWith(id, new Date(nextAt));
  });

  it("rejects a malformed id", async () => {
    const response = await appClient[":id"].$delete({ param: { id: "1" } }, headers);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toStrictEqual({ code: "bad request" });
  });

  it("hides the sends of other users", async () => {
    const id = await create();
    enqueue.mockClear();

    for (const parameter of [{ id }, { id: unknown }]) {
      const responses = await Promise.all([
        appClient[":id"].$put({ param: parameter, json: send }, others),
        appClient[":id"].done.$post({ param: parameter }, others),
        appClient[":id"].$delete({ param: parameter }, others),
      ]);
      expect(responses.map(({ status }) => status)).toStrictEqual([404, 404, 404]);
      await expect(Promise.all(responses.map((response) => response.json()))).resolves.toStrictEqual(
        Array.from({ length: 3 }, () => ({ code: "not found" })),
      );
    }
    expect(enqueue).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    await expect(list(headers)).resolves.toMatchObject([{ id, ...send }]);
  });
});

async function create(values: Partial<{ frequency: null }> = {}) {
  const response = await appClient.index.$post({ json: { ...send, ...values } }, headers);
  const created = await response.json();
  if (!("id" in created)) throw new Error("missing id");
  return created.id;
}

async function list(options: typeof headers) {
  const response = await appClient.index.$get({}, options);
  return response.json();
}
