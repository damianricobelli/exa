import type { Redis } from "ioredis";

export async function block(redis: Redis, customerId: string) {
  await redis.set(key(customerId), "1");
}

export async function isBlocked(redis: Redis, customerId: string) {
  return !!(await redis.exists(key(customerId)));
}

function key(customerId: string) {
  return `bridge:blocked:${customerId}`;
}
