import { attempts, name, type Job } from "./job";
import createQueue from "../queue";

import type { Redis } from "ioredis";

export default function queue(redis: Redis) {
  const instance = createQueue<Job>(name, attempts, redis);
  return {
    close: () => instance.close(),
    ready: () => instance.ready(),
    enqueue: (id: string, at: Date) =>
      instance.enqueue({ id, at: at.getTime() }, `${id}-${at.getTime()}`, {
        delay: Math.max(0, at.getTime() - Date.now()),
      }),
  };
}
