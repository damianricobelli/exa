import ServiceError from "./service-error";

import type createPersona from "./persona";
import type { Redis } from "ioredis";

const UNSETTLED_STATUSES = new Set([401, 408, 409, 429, 502, 503, 504]);

export default async function createInquiry(
  redis: Redis,
  persona: Pick<ReturnType<typeof createPersona>, "createInquiry">,
  {
    credentialId,
    fields,
    previousId,
    redirectURI,
    template,
  }: {
    credentialId: string;
    fields?: Parameters<ReturnType<typeof createPersona>["createInquiry"]>[3];
    previousId?: string;
    redirectURI?: string;
    template: string;
  },
) {
  const attempt = `${credentialId}:${template}:${previousId ?? "initial"}`;
  const key = `kyc:inquiry:${attempt}`;
  if (!(await redis.set(key, "", "EX", 60, "NX"))) return (await redis.get(key)) || undefined; // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing -- empty while it is being created
  const generation = Number(await redis.getex(`${key}:generation`, "EX", 86_400)); // cspell:ignore getex
  const { data } = await persona
    .createInquiry(credentialId, template, redirectURI, fields, `${attempt}:${generation}`)
    .catch(async (error: unknown) => {
      if (error instanceof ServiceError && !UNSETTLED_STATUSES.has(error.status)) {
        await redis.multi().incr(`${key}:generation`).expire(`${key}:generation`, 86_400).del(key).exec();
      }
      throw error;
    });
  await redis.set(key, data.id, "EX", 86_400);
  return data.id;
}
