import "../mocks/sentry";

import { captureException } from "@sentry/node";
import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

import allowed from "../../utils/rate-limit";
import redis from "../../utils/redis";

describe("rate limit", () => {
  it("refuses calls over any of the limits of a key", async () => {
    const key = randomUUID();
    const limits = [
      [3, 60],
      [2, 3600],
    ] as const;

    const calls = [];
    for (let index = 0; index < 3; index++) calls.push(await allowed(redis, key, [...limits]));

    expect(calls).toStrictEqual([true, true, false]);
    await expect(allowed(redis, randomUUID(), [...limits])).resolves.toBe(true);
    await expect(redis.ttl(`limit:${key}:60`)).resolves.toBeGreaterThan(0);
  });

  it("allows calls when redis fails", async () => {
    const error = new Error("redis down");
    vi.spyOn(redis, "multi").mockImplementationOnce(() => {
      throw error;
    });

    await expect(allowed(redis, randomUUID(), [[1, 60]])).resolves.toBe(true);
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error, { level: "error" });
  });
});
