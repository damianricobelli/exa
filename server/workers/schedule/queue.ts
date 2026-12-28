import { attempts, name, type Job } from "./job";
import createQueue from "../queue";

import type { Redis } from "ioredis";

export default function queue(redis: Redis) {
  const instance = createQueue<Job>(name, attempts, redis);
  return {
    close: () => instance.close(),
    ready: () => instance.ready(),
    enqueue: (id: string, at: Date) =>
      instance.enqueue({ id, at: at.getTime() }, jobId(id, at), { delay: Math.max(0, at.getTime() - Date.now()) }),
    remove: (id: string, at: Date) => instance.remove(jobId(id, at)),
  };
}

function jobId(id: string, at: Date) {
  return `${id}-${at.getTime()}`;
}
