import { useEffect, useState } from "react";

import { useQuery } from "@tanstack/react-query";
import { getPublicClient, readContract } from "@wagmi/core/actions";
import { is } from "valibot";
import { formatUnits, isAddressEqual, zeroAddress, type Address } from "viem";

import chain, {
  appPreviewerAbi,
  appPreviewerCode,
  marketUSDCAddress,
  proposalManagerAddress,
} from "@exactly/common/generated/chain";
import { marketAbi, useReadProposalManagerDelay } from "@exactly/common/generated/hooks";
import { BrebKey, CbuKey, offrampReach, PixKey } from "@exactly/common/offramp";
import ProposalType, { decodeWithdraw } from "@exactly/common/ProposalType";
import { WAD } from "@exactly/lib";

import parseAmount from "./parseAmount";
import reportError from "./reportError";
import { APIError, getRampQuote, getRecipient } from "./server";
import useAccount from "./useAccount";
import exa from "./wagmi/exa";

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

export function useReach() {
  const { data: delay } = useReadProposalManagerDelay({
    address: proposalManagerAddress,
    chainId: chain.id,
    query: { staleTime: Infinity },
  });
  return offrampReach(Number(delay ?? 60n));
}

export function useRetainedOrder<T extends { expireAt: number }>(order: T | undefined) {
  const reach = useReach();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!order) return;
    const timer = setTimeout(
      () => {
        setNow(Date.now());
      },
      Math.max(0, order.expireAt - reach - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [order, reach]);
  return order && order.expireAt - reach > now ? order : undefined;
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
  order?: { address: Address; amount: string; expireAt: number; price: string };
};

export type OpenOfframp = OfframpAttempt & {
  amount: string;
  currency: OfframpCurrency;
  destination: string;
  name: string;
};

export function openOfframpKey(account: Address | undefined) {
  return ["offramp", "open", account];
}

export type SentOfframp = { address: Address; amount: string; contact?: string; currency: string; name: string };

export function sentOfframpsKey(account: Address | undefined) {
  return ["offramp", "sent", account];
}

export function useOpenOfframp() {
  const { address } = useAccount({ config: exa });
  const { data } = useQuery<null | OpenOfframp>({ queryKey: openOfframpKey(address) });
  return useRetainedOrder(data?.order) && data ? data : undefined;
}

export async function hasWithdraw(account: Address, receiver: Address) {
  const client = getPublicClient(exa, { chainId: chain.id });
  if (!client) throw new Error("no public client");
  const [{ wallet }, head] = await Promise.all([
    readContract(exa, {
      chainId: chain.id,
      abi: appPreviewerAbi,
      functionName: "preview",
      code: appPreviewerCode,
      args: [account, [], { auditor: zeroAddress, previewer: zeroAddress, ratePreviewer: zeroAddress }],
    }),
    client.getBlockNumber({ cacheTime: 0 }),
  ]);
  if (
    wallet.proposals.some(
      ({ proposal: { data, proposalType } }) =>
        proposalType === (ProposalType.Withdraw as number) && isAddressEqual(decodeWithdraw(data), receiver),
    )
  ) {
    return true;
  }
  const withdraws = await client.getContractEvents({
    abi: marketAbi,
    eventName: "Withdraw",
    address: marketUSDCAddress,
    args: { owner: account, receiver },
    fromBlock: head > lookback ? head - lookback : 0n,
    toBlock: "latest",
  });
  return withdraws.length > 0;
}

const lookback = 1800n;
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
  const symbol = new Intl.NumberFormat(language, { style: "currency", currency })
    .formatToParts(0)
    .find(({ type }) => type === "currency")?.value;
  return `${symbol ?? currency}\u00A0`;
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
  const open = useOpenOfframp();
  function matches(saved?: { amount: string; currency: string; destination: string }) {
    return saved?.destination === destination && saved.currency === currency && parseAmount(saved.amount) === fiat;
  }
  const { data } = useQuery<OfframpAttempt>({
    queryKey: attemptKey(currency, destination, fiat),
    initialData: () =>
      (matches(restored) ? restored?.attempt : undefined) ??
      (open && matches(open) ? { id: open.id, order: open.order } : { id: crypto.randomUUID() }),
  });
  return data;
}
