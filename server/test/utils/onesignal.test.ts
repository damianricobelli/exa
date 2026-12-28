import "../mocks/sentry";

import { captureException } from "@sentry/node";
import { padHex } from "viem";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import appId from "@exactly/common/onesignal-app-id.web";

import database, { credentials } from "../../database";
import appOrigin from "../../utils/app-origin";
import notificationId from "../../utils/notification-id";
import createOnesignal from "../../utils/onesignal";

import type { Notification } from "@onesignal/node-onesignal";

const mocks = vi.hoisted(() => ({
  createConfiguration: vi.fn(),
  createNotification: vi.fn<(notification: Notification) => Promise<unknown>>(),
}));

vi.mock("@onesignal/node-onesignal", async (importOriginal) => ({
  ...(await importOriginal()),
  createConfiguration: mocks.createConfiguration,
  DefaultApi: class {
    createNotification = mocks.createNotification;
  },
}));

const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[89ab][\da-f]{3}-[\da-f]{12}$/u;

describe("onesignal", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["the account and its private id", undefined, (id: string) => [id, "user"]],
    ["only the private id", "true", (id: string) => [id]],
  ])("sends to %s", async (_, only, expected) => {
    vi.stubEnv("ONESIGNAL_ID_SECRET", "secret");
    vi.stubEnv("ONESIGNAL_ID_ONLY", only);

    await createOnesignal("secret").sendPushNotification({
      userId: "user",
      headings: { en: "heading" },
      contents: { en: "content" },
      idempotencyKey: "idempotency",
    });

    const id = notificationId("user");
    expect(id).not.toBe("user");
    expect(mocks.createNotification.mock.lastCall?.[0].include_aliases).toStrictEqual({ external_id: expected(id) });
  });

  it("sends a notification", async () => {
    const response = {};
    mocks.createNotification.mockResolvedValueOnce(response);
    const onesignal = createOnesignal("secret");

    await expect(
      onesignal.sendPushNotification({
        userId: "user",
        headings: { en: "heading" },
        contents: { en: "content" },
        idempotencyKey: "idempotency",
        ttl: 3600,
      }),
    ).resolves.toBe(response);

    expect(mocks.createConfiguration).toHaveBeenCalledExactlyOnceWith({ restApiKey: "secret" });
    expect(mocks.createNotification).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        app_id: appId,
        target_channel: "push",
        include_aliases: { external_id: ["user"] },
        headings: { en: "heading" },
        contents: { en: "content" },
        idempotency_key: "idempotency",
        ttl: 3600,
      }),
    );
  });

  it("omits ttl when not set", async () => {
    const onesignal = createOnesignal("secret");

    await onesignal.sendPushNotification({
      userId: "user",
      headings: { en: "heading" },
      contents: { en: "content" },
      idempotencyKey: "idempotency",
    });

    expect(mocks.createNotification.mock.lastCall?.[0].idempotency_key).toBe("idempotency");
    expect(mocks.createNotification.mock.lastCall?.[0]).not.toHaveProperty("ttl");
  });

  it("carries the path to open", async () => {
    const onesignal = createOnesignal("secret");

    await onesignal.sendPushNotification({
      userId: "user",
      headings: { en: "heading" },
      contents: { en: "content" },
      idempotencyKey: "idempotency",
      path: "/scheduled?id=1",
    });

    expect(mocks.createNotification.mock.lastCall?.[0]).toMatchObject({
      app_url: "exactly://scheduled?id=1",
      web_url: `${appOrigin}/scheduled?id=1`,
    });
  });

  it("stacks notifications without a topic", async () => {
    const onesignal = createOnesignal("secret");

    await onesignal.sendPushNotification({
      userId: "user",
      headings: { en: "a" },
      contents: { en: "a" },
      idempotencyKey: "a",
    });
    await onesignal.sendPushNotification({
      userId: "user",
      headings: { en: "b" },
      contents: { en: "b" },
      idempotencyKey: "b",
    });

    const [first, second] = mocks.createNotification.mock.calls.slice(-2).map(([notification]) => notification);
    expect(first?.web_push_topic).toMatch(uuid);
    expect(second?.web_push_topic).toMatch(uuid);
    expect(first?.web_push_topic).not.toBe(second?.web_push_topic);
    expect(first).not.toHaveProperty("collapse_id");
    expect(second).not.toHaveProperty("collapse_id");
  });

  it("replaces notifications sharing a topic on web and mobile", async () => {
    const onesignal = createOnesignal("secret");

    await onesignal.sendPushNotification({
      userId: "user",
      headings: { en: "a" },
      contents: { en: "a" },
      idempotencyKey: "a",
      topic: "t/1",
    });
    await onesignal.sendPushNotification({
      userId: "user",
      headings: { en: "b" },
      contents: { en: "b" },
      idempotencyKey: "b",
      topic: "t/1",
    });
    await onesignal.sendPushNotification({
      userId: "user",
      headings: { en: "c" },
      contents: { en: "c" },
      idempotencyKey: "c",
      topic: "t/2",
    });

    const [first, second, other] = mocks.createNotification.mock.calls.slice(-3).map(([notification]) => notification);
    expect(first?.web_push_topic).toMatch(uuid);
    expect(first?.collapse_id).toBe(first?.web_push_topic);
    expect(second?.web_push_topic).toBe(first?.web_push_topic);
    expect(second?.collapse_id).toBe(first?.collapse_id);
    expect(other?.web_push_topic).not.toBe(first?.web_push_topic);
    expect(other?.collapse_id).toBe(other?.web_push_topic);
  });

  describe("with preferences", { concurrent: false }, () => {
    const account = padHex("0x0e516a1", { size: 20 });
    const notification = {
      userId: account,
      headings: { en: "heading" },
      contents: { en: "content" },
      idempotencyKey: "idempotency",
    };
    const onesignal = createOnesignal("secret", database);

    beforeAll(async () => {
      await database.insert(credentials).values({
        id: "onesignal-test",
        publicKey: new Uint8Array(),
        account,
        factory: padHex("0xfac", { size: 20 }),
        mutedNotifications: ["deposits"],
      });
    });

    beforeEach(() => {
      mocks.createNotification.mockClear();
    });

    it("skips a muted kind", async () => {
      await onesignal.sendPushNotification({ ...notification, kind: "deposits" });

      expect(mocks.createNotification).not.toHaveBeenCalled();
    });

    it.each([undefined, "maturities", "transfers"] as const)("sends %s when only deposits are muted", async (kind) => {
      await onesignal.sendPushNotification({ ...notification, kind });

      expect(mocks.createNotification).toHaveBeenCalledOnce();
    });

    it("sends when the account is unknown", async () => {
      await onesignal.sendPushNotification({ ...notification, userId: "unknown", kind: "deposits" });

      expect(mocks.createNotification).toHaveBeenCalledOnce();
    });

    it("sends when preferences can't be read", async () => {
      vi.spyOn(database.query.credentials, "findFirst").mockRejectedValueOnce(new Error("database down"));

      await onesignal.sendPushNotification({ ...notification, kind: "deposits" });

      expect(mocks.createNotification).toHaveBeenCalledOnce();
      expect(captureException).toHaveBeenCalledExactlyOnceWith(new Error("database down"), { level: "error" });
    });
  });
});
