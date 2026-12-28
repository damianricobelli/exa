import { useQuery } from "@tanstack/react-query";
import { is } from "valibot";
import { formatUnits, type Address, type Hex } from "viem";

import { BrebKey, CbuKey, PixKey } from "@exactly/common/offramp";
import { WAD } from "@exactly/lib";

import parseAmount from "./parse-amount";
import reportError from "./report-error";
import { APIError, getOfframpLimit, getRampQuote, getRecipient } from "./server";
import useNow from "./use-now";

export const offrampCurrencies = ["ARS", "BRL", "COP"] as const;

export type OfframpCurrency = (typeof offrampCurrencies)[number];

export function offrampCurrency(currency: unknown) {
  return offrampCurrencies.find((item) => item === currency);
}

export function isDestination(destination: string, currency: OfframpCurrency | undefined) {
  switch (currency) {
    case "ARS":
      return is(CbuKey, destination);
    case "BRL":
      return is(PixKey, destination);
    case "COP":
      return is(BrebKey, destination);
    default:
      return false;
  }
}

export function holderQuery(destination: string, currency: OfframpCurrency) {
  return {
    queryKey: ["ramp", "off", "destination", currency, destination],
    queryFn: () => getRecipient(destination, currency),
    staleTime: 60_000,
  } as const;
}

export function useOfframpHolder(destination: string, currency: OfframpCurrency | undefined) {
  const { data, error, refetch } = useQuery({
    ...holderQuery(destination, currency ?? "ARS"),
    enabled: isDestination(destination, currency),
  });
  const refused = error instanceof APIError && error.text === "invalid key";
  const holder = refused ? undefined : data;
  return {
    name: holder?.name,
    legalId: holder?.legalId,
    account: holder?.account,
    refused,
    failed: !data && !!error && !refused,
    retry: () => {
      refetch().catch(reportError);
    },
  };
}

export function useOfframpDestination(restored?: string) {
  const { data } = useQuery<string>({ queryKey: ["offramp", "destination"], initialData: restored });
  return data ?? "";
}

export function destinationLabel(destination: string, currency: OfframpCurrency) {
  if (currency === "BRL") return "Pix";
  if (currency === "COP") return "Bre-B";
  if (!/^\d{22}$/.test(destination)) return "Alias";
  return destination.startsWith("000") ? "CVU" : "CBU";
}

export const reach = 30_000;

export function useRetainedOrder<T extends { expireAt: number }>(order: T | undefined) {
  const until = order && order.expireAt - reach;
  const now = useNow(until !== undefined, 1000, until);
  return until !== undefined && until > now ? order : undefined;
}

export type Payee = {
  account?: string;
  currency: OfframpCurrency;
  destination: string;
  legalId: string;
  name: string;
};

export type OfframpAttempt = {
  id: string;
  order?: { amount: string; expireAt: number; nonceKey: Hex; price: string; receiver: Address };
};

export type SentOfframp = { address: Address; amount: string; contact?: string; currency: string; name: string };

export function sentOfframpsKey(account: Address | undefined) {
  return ["offramp", "sent", account];
}

const refresh = 30_000;

export function useOfframpQuote(currency: OfframpCurrency | undefined) {
  const { data, error, isPending, isRefetching, dataUpdatedAt, refetch } = useQuery({
    queryKey: ["ramp", "quote", "offramp", "manteca", currency],
    queryFn: () => getRampQuote({ provider: "manteca", currency: currency ?? "ARS", direction: "off" }),
    enabled: !!currency,
    refetchInterval: refresh,
  });
  const sell = data?.quote?.sell;
  const rate = sell ? parseAmount(sell, 18) : undefined;
  const min = data && "min" in data ? data.min : undefined;
  const minimum = typeof min === "string" ? parseAmount(min, 6) : undefined;
  return {
    rate,
    minimum,
    error,
    isPending,
    isRefetching,
    refreshAt: data ? dataUpdatedAt + refresh : undefined,
    retry: () => {
      refetch().catch(reportError);
    },
  };
}

export function useOfframpLimit(destination: string, currency: OfframpCurrency | undefined, rate: bigint | undefined) {
  const { data } = useQuery({
    queryKey: ["ramp", "limit", currency, destination],
    queryFn: () => getOfframpLimit(destination, currency ?? "ARS"),
    enabled: isDestination(destination, currency),
    meta: { warnError: () => true },
  });
  const limit = data?.limit;
  if (!limit) return;
  const available = parseAmount(limit.available, 6);
  const cents = 10_000n;
  if (limit.symbol === currency) return { fiat: (available / cents) * cents, period: limit.period };
  if (!rate || !["USD", "USDC", "USDT"].includes(limit.symbol)) return;
  return { fiat: ((available * rate) / WAD / cents) * cents, period: limit.period };
}

export function fiatFor(minimum: bigint | undefined, rate: bigint | undefined) {
  return rate && minimum !== undefined
    ? ((minimum * rate + WAD * 10_000n - 1n) / (WAD * 10_000n)) * 10_000n
    : undefined;
}

export function usdcFor(fiat: bigint, rate: bigint | undefined) {
  return rate ? (fiat * WAD + rate - 1n) / rate : 0n;
}

export function formatFiat(amount: bigint, language: string, currency: string, decimals = 6) {
  const value = Number(formatUnits(amount, decimals));
  return value.toLocaleString(language, {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function fiatPrefix(currency: string, language: string) {
  const symbol = (0)
    .toLocaleString(language, { style: "currency", currency })
    .replace(/\d(?:[\d.,]*\d)?/, "")
    .trim();
  return `${symbol}\u00A0`;
}

export function format(amount: bigint, language: string, decimals = 6) {
  return Number(formatUnits(amount, decimals)).toLocaleString(language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function attemptKey(currency: string | undefined, destination: string, fiat: bigint) {
  return ["offramp", "attempt", currency, destination, String(fiat)];
}

export function useOfframpAttempt({
  currency,
  destination,
  fiat,
  restored,
}: {
  currency?: string;
  destination: string;
  fiat: bigint;
  restored?: { amount: string; attempt?: OfframpAttempt; currency: string; destination: string };
}) {
  const { data } = useQuery<OfframpAttempt>({
    queryKey: attemptKey(currency, destination, fiat),
    initialData: () =>
      (restored?.destination === destination && restored.currency === currency && parseAmount(restored.amount) === fiat
        ? restored.attempt
        : undefined) ?? { id: crypto.randomUUID() },
  });
  return data;
}
