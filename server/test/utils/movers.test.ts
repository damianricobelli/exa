import "../mocks/sentry";

import { captureException } from "@sentry/node";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import createMovers from "../../utils/movers";
import redis from "../../utils/redis";

const token = { address: "0xaaa", chainId: 10, network: "opt-mainnet" };
const other = { address: "0xbbb", chainId: 10, network: "opt-mainnet" };
const stock = { address: "0xb20ccc", chainId: 8453, network: "base-mainnet" };
const targets = [token, other, stock];

describe("movers", () => {
  beforeEach(clear);
  afterEach(clear);

  it("sorts by absolute change and splits stocks", async () => {
    mock({ "0xaaa": [102, 100], "0xb20ccc": [101, 100], "0xbbb": [90, 100] });

    const { crypto, stocks } = await createMovers(redis, targets).get();

    expect(crypto.map(({ address }) => address)).toStrictEqual(["0xbbb", "0xaaa"]);
    expect(crypto[0]?.change).toBeCloseTo(-0.1);
    expect(stocks.map(({ address }) => address)).toStrictEqual(["0xb20ccc"]);
  });

  it("leaves out tokens without a price now or a day ago", async () => {
    mock({ "0xaaa": [102, undefined], "0xb20ccc": [101, 100], "0xbbb": [undefined, 100] });

    await expect(createMovers(redis, targets).get()).resolves.toMatchObject({
      crypto: [],
      stocks: [{ address: "0xb20ccc" }],
    });
  });

  it("asks the price source once for simultaneous readers and later ones", async () => {
    const fetcher = mock({ "0xaaa": [102, 100], "0xb20ccc": [101, 100], "0xbbb": [90, 100] });
    const movers = createMovers(redis, targets);

    await Promise.all([movers.get(), movers.get(), movers.get()]);
    await movers.get();

    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it("reuses the prices of a day ago in the next refresh", async () => {
    const fetcher = mock({ "0xaaa": [102, 100], "0xb20ccc": [101, 100], "0xbbb": [90, 100] });
    const movers = createMovers(redis, targets);
    await movers.get();
    await redis.del("movers", "movers:refresh");
    fetcher.mockClear();

    await movers.get();

    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("keeps the last result while refreshing and when the source fails", async () => {
    mock({ "0xaaa": [102, 100], "0xb20ccc": [101, 100], "0xbbb": [90, 100] });
    const movers = createMovers(redis, targets);
    const first = await movers.get();
    await redis.del("movers:refresh");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("limit", { status: 429 }));

    await expect(movers.get()).resolves.toStrictEqual(first);
    await vi.waitUntil(async () => (await redis.pttl("movers:refresh")) <= 60_000); // cspell:ignore pttl

    expect(captureException).toHaveBeenCalledWith(expect.objectContaining({ status: 429 }), { level: "warning" });
    await expect(movers.get()).resolves.toStrictEqual(first);
  });

  it("returns nothing when the source fails without a last result", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("limit", { status: 429 }));

    await expect(createMovers(redis, targets).get()).resolves.toStrictEqual({ crypto: [], stocks: [] });
  });
});

async function clear() {
  const keys = await redis.keys("movers*");
  if (keys.length > 0) await redis.del(...keys);
}

function mock(prices: Record<string, [now: number | undefined, before: number | undefined]>) {
  return vi.spyOn(globalThis, "fetch").mockImplementation((url, init) => {
    const body = JSON.parse(init?.body as string) as {
      address: string;
      addresses: { address: string; network: string }[];
    };
    if ((url as string).endsWith("/historical")) {
      const before = prices[body.address]?.[1];
      return Promise.resolve(
        before === undefined
          ? new Response("not found", { status: 404 })
          : Response.json({
              data: [
                { timestamp: new Date(Date.now() - 24 * 60 * 60_000).toISOString(), value: String(before) },
                { timestamp: new Date().toISOString(), value: "1" },
              ],
            }),
      );
    }
    return Promise.resolve(
      Response.json({
        data: body.addresses.map(({ address, network }) => {
          const now = prices[address]?.[0];
          return now === undefined
            ? { address, network, error: { message: "not found" } }
            : { address, network, prices: [{ currency: "usd", value: String(now), lastUpdatedAt: "" }] };
        }),
      }),
    );
  });
}
