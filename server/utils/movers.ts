import { captureException } from "@sentry/node";
import { array, number, object, optional, parse, parseJson, pipe, string } from "valibot";
import { base } from "viem/chains";

import chain, { alchemyChains, allowlists, factoryChains } from "@exactly/common/generated/chain";

import alchemyAPIKey from "./alchemy-api-key";
import ServiceError from "./service-error";

import type { Redis } from "ioredis";

export default function createMovers(redis: Redis, targets = listed) {
  async function refresh() {
    const current = new Map<string, number>();
    for (const batch of chunk(targets, 25)) {
      const { data } = parse(
        object({
          data: array(
            object({
              address: string(),
              network: string(),
              prices: optional(array(object({ currency: string(), value: string() })), []),
            }),
          ),
        }),
        await request("by-address", { addresses: batch.map(({ address, network }) => ({ address, network })) }),
      );
      for (const { address, network, prices } of data) {
        const price = Number(prices.find(({ currency }) => currency.toLowerCase() === "usd")?.value);
        if (price > 0) current.set(`${network}:${address.toLowerCase()}`, price);
      }
    }
    const priced = targets.filter(({ address, network }) => current.has(`${network}:${address}`));
    const yesterday = Date.now() - DAY;
    const changes: { address: string; chainId: number; change: number }[] = [];
    for (const batch of chunk(priced, 10)) {
      changes.push(
        ...(await Promise.all(
          batch.map(async (target) => {
            const before = closest(await history(target), yesterday);
            const price = current.get(`${target.network}:${target.address}`);
            return before && price
              ? [{ address: target.address, chainId: target.chainId, change: price / before - 1 }]
              : [];
          }),
        ).then((found) => found.flat())),
      );
    }
    const sorted = changes.toSorted((a, b) => Math.abs(b.change) - Math.abs(a.change));
    const movers = {
      crypto: sorted.filter((item) => !isStock(item)).slice(0, LIMIT),
      stocks: sorted.filter((item) => isStock(item)).slice(0, LIMIT),
    };
    await redis.set(KEY, JSON.stringify(movers), "PX", HOUR);
    return movers;
  }

  async function history({ address, network }: { address: string; network: string }) {
    const key = `${KEY}:history:${network}:${address}`;
    const cached = await redis.get(key);
    if (cached) return parse(History, cached);
    const now = Date.now();
    const points = await request("historical", {
      address,
      network,
      startTime: new Date(now - DAY - HOUR).toISOString(),
      endTime: new Date(now).toISOString(),
      interval: "1h",
    })
      .then((body) => parse(object({ data: array(object({ timestamp: string(), value: string() })) }), body).data)
      .catch((error: unknown) => {
        if (error instanceof ServiceError && (error.status === 400 || error.status === 404)) return [];
        throw error;
      });
    await redis.set(key, JSON.stringify(points), "PX", DAY);
    return points;
  }

  return {
    async get() {
      const cached = await redis.get(KEY);
      const value = cached ? parse(Movers, cached) : { crypto: [], stocks: [] };
      if (targets.length === 0 || !(await redis.set(`${KEY}:refresh`, "", "PX", FRESH, "NX"))) return value;
      const refreshing = refresh().catch(async (error: unknown) => {
        captureException(error, { level: "warning" });
        await redis.pexpire(`${KEY}:refresh`, RETRY); // cspell:ignore pexpire
        return value;
      });
      if (!cached) return refreshing;
      refreshing.catch((error: unknown) => {
        captureException(error, { level: "error" });
      });
      return value;
    },
  };
}

const DAY = 24 * 60 * 60_000;
const HOUR = 60 * 60_000;
const FRESH = 15 * 60_000;
const RETRY = 60_000;
const KEY = "movers";
const LIMIT = 12;

const List = array(object({ address: string(), chainId: number(), change: number() }));
export const Movers = pipe(string(), parseJson(), object({ crypto: List, stocks: List }));
const History = pipe(string(), parseJson(), array(object({ timestamp: string(), value: string() })));

const listed = Object.entries(allowlists).flatMap(([id, addresses = []]) => {
  const chainId = Number(id);
  if (chainId !== chain.id && !factoryChains.has(chainId)) return [];
  const url = alchemyChains.get(chainId)?.rpcUrls.alchemy.http[0];
  const network = url && /^https:\/\/([^.]+)\.g\.alchemy\.com\//.exec(url)?.[1];
  if (!network) return [];
  return [...new Set(addresses.map((address) => address.toLowerCase()))].map((address) => ({
    address,
    chainId,
    network,
  }));
});

async function request(path: "by-address" | "historical", body: object) {
  const response = await fetch(`https://api.g.alchemy.com/prices/v1/${alchemyAPIKey}/tokens/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new ServiceError("AlchemyPrices", response.status, await response.text());
  return response.json();
}

function closest(points: { timestamp: string; value: string }[], time: number) {
  const distance = (point: { timestamp: string }) => Math.abs(new Date(point.timestamp).getTime() - time);
  const [point] = points.toSorted((a, b) => distance(a) - distance(b));
  return point && distance(point) <= 2 * HOUR ? Number(point.value) : undefined;
}

function chunk<T>(items: T[], size: number) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

function isStock({ address, chainId }: { address: string; chainId: number }) {
  return chainId === base.id && address.startsWith("0xb20");
}
