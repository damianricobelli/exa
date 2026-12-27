import type { schedules } from "../../database/schema";

export const name = "schedule";
export const attempts = 10;

export type Job = {
  at: number;
  id: string;
  sentryBaggage?: string;
  sentryTrace?: string;
};

export function following(
  { frequency, startAt }: Pick<typeof schedules.$inferSelect, "frequency" | "startAt">,
  after: Date,
) {
  if (!frequency) return;
  let next = startAt;
  for (let count = 1; next <= after; count++) {
    next = new Date(startAt);
    if (frequency === "weekly") next.setUTCDate(startAt.getUTCDate() + count * 7);
    else {
      next.setUTCMonth(startAt.getUTCMonth() + count, 1);
      const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
      next.setUTCDate(Math.min(startAt.getUTCDate(), last));
    }
  }
  return next;
}
