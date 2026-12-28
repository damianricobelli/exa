import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import { array, number, object, string } from "valibot";

import type { Auth } from "../middleware/auth";
import type createMovers from "../utils/movers";

export default function movers({ auth, movers: source }: { auth: Auth; movers: ReturnType<typeof createMovers> }) {
  return new Hono().get(
    "/",
    auth,
    describeRoute({
      summary: "Get biggest price movers",
      description: `
Return the listed tokens whose price moved the most in the last 24 hours, up or down, biggest move first.

The result is the same for every account and is updated about every 15 minutes. \`change\` is a ratio: \`0.05\` is 5% up. Tokens without a price now or a day ago are left out. Both lists are empty while there is nothing to show.
      `,
      tags: ["Prices"],
      security: [{ credentialAuth: [] }],
      responses: {
        200: {
          description: "Biggest movers",
          content: { "application/json": { schema: resolver(object({ crypto: List, stocks: List })) } },
        },
      },
    }),
    async (c) => c.json(await source.get(), 200),
  );
}

const List = array(object({ address: string(), chainId: number(), change: number() }));
