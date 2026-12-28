import domain from "@exactly/common/domain";

import type { CookieOptions } from "hono/utils/cookie";

export default {
  httpOnly: true,
  ...(domain === "localhost"
    ? { sameSite: "lax", secure: false }
    : { sameSite: "none", secure: true, partitioned: true }),
} as const satisfies CookieOptions;
