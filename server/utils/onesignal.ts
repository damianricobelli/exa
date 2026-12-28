import { createConfiguration, DefaultApi, Notification } from "@onesignal/node-onesignal";
import { captureException } from "@sentry/node";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { v5 } from "uuid";

import appId from "@exactly/common/onesignal-app-id.web";

import appOrigin from "./app-origin";
import { notificationTargets } from "./notification-id";
import { credentials } from "../database/schema";

import type * as schema from "../database/schema";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

export const topics = ["deposits", "maturities", "transfers"] as const;

export default function onesignal(key: string, database?: NodePgDatabase<typeof schema>) {
  const api = new DefaultApi(createConfiguration({ restApiKey: key }));
  return { sendPushNotification };

  async function sendPushNotification({
    userId,
    headings,
    contents,
    idempotencyKey,
    kind,
    path,
    topic,
    ttl,
  }: {
    contents: NonNullable<Notification["contents"]>;
    headings: NonNullable<Notification["headings"]>;
    idempotencyKey: string;
    kind?: (typeof topics)[number];
    path?: string;
    topic?: string;
    ttl?: number;
    userId: string;
  }) {
    if (!appId) return;
    if (kind && (await isMuted(userId, kind))) return;
    const notification = new Notification();
    notification.app_id = appId;
    notification.target_channel = "push";
    notification.include_aliases = { external_id: notificationTargets(userId) };
    notification.headings = headings;
    notification.contents = contents;
    notification.idempotency_key = idempotencyKey;
    if (path !== undefined) {
      notification.app_url = `exactly:/${path}`;
      notification.web_url = `${appOrigin}${path}`;
    }
    if (ttl !== undefined) notification.ttl = ttl;
    if (topic === undefined) {
      notification.web_push_topic = randomUUID();
    } else {
      notification.web_push_topic = v5(`https://exact.ly/push/${topic}`, v5.URL);
      notification.collapse_id = notification.web_push_topic;
    }
    return api.createNotification(notification);
  }

  async function isMuted(account: string, kind: (typeof topics)[number]) {
    const credential = await database?.query.credentials
      .findFirst({ where: eq(credentials.account, account), columns: { mutedNotifications: true } })
      .catch((error: unknown) => {
        captureException(error, { level: "error" });
      });
    return !!credential?.mutedNotifications.includes(kind);
  }
}
