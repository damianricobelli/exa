import { SecretManagerServiceClient } from "@google-cloud/secret-manager";
import { drizzle } from "drizzle-orm/node-postgres";

import { name } from "./job";
import createQueue from "./queue";
import worker from "./worker";
import * as schema from "../../database/schema";
import supervise, { own } from "../../supervise";
import createOnesignal from "../../utils/onesignal";
import secret from "../../utils/secret";
import { connect } from "../worker";

const secrets = new SecretManagerServiceClient();

supervise(
  name,
  Promise.all([
    secret("redis-url", secrets).then((url) => connect(url)),
    secret("schedule-postgres-url", secrets).then((url) => drizzle(url, { schema })),
    secret("schedule-onesignal-api-key", secrets).then((key) => createOnesignal(key)),
  ]).then(([bullmq, database, onesignal]) => {
    const schedule = createQueue(bullmq);
    return own(
      worker({ bullmq, database, onesignal, schedule }),
      () => schedule.close().finally(() => bullmq.quit()),
      () => database.$client.end(),
      () => secrets.close(),
    );
  }),
);
