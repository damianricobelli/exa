import { captureException } from "@sentry/node";

import type { Redis } from "ioredis";

export default async function allowed(redis: Redis, key: string, limits: (readonly [max: number, seconds: number])[]) {
  try {
    const replies = await limits
      .reduce(
        (batch, [, seconds]) =>
          batch.set(`limit:${key}:${seconds}`, 0, "EX", seconds, "NX").incr(`limit:${key}:${seconds}`),
        redis.multi(),
      )
      .exec();
    return limits.every(([max], index) => Number(replies?.[index * 2 + 1]?.[1] ?? 0) <= max);
  } catch (error) {
    captureException(error, { level: "error" });
    return true;
  }
}
