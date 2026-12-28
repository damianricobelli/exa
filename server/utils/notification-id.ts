import { createHmac } from "node:crypto";
import { env } from "node:process";

export default function notificationId(account: string) {
  const secret = env.ONESIGNAL_ID_SECRET;
  return secret ? createHmac("sha256", secret).update(account.toLowerCase()).digest("base64url") : account;
}

export function notificationTargets(account: string) {
  const id = notificationId(account);
  return id === account || env.ONESIGNAL_ID_ONLY === "true" ? [id] : [id, account];
}
