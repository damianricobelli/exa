import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";

import bodyLimit, { MAX_BODY_SIZE } from "../../middleware/body-limit";

describe("body limit", () => {
  it.each([
    [
      "with a length",
      (body: Uint8Array<ArrayBuffer>) => ({ body, headers: { "content-length": String(body.length) } }),
    ],
    [
      "without a length",
      (body: Uint8Array<ArrayBuffer>) => ({ body: new Blob([body]).stream(), duplex: "half" as const }),
    ],
  ])("refuses a body over the limit %s before the route", async (_, init) => {
    const read = vi.fn<(text: string) => void>();
    const app = new Hono().use(bodyLimit).post("/", async (c) => {
      read(await c.req.text());
      return c.json({ code: "ok" });
    });

    const accepted = await app.request("/", { method: "POST", ...init(new Uint8Array(16)) });
    const refused = await app.request("/", { method: "POST", ...init(new Uint8Array(MAX_BODY_SIZE + 1)) });

    expect([accepted.status, refused.status]).toStrictEqual([200, 413]);
    expect(read).toHaveBeenCalledOnce();
  });
});
