import { useMemo } from "react";

import { useQuery } from "@tanstack/react-query";

import { conversionsOptions, type Conversion } from "./lifi";
import useAccount from "./use-account";

import type { ActivityItem } from "./query-client";

export default function useActivity(options?: {
  enabled?: boolean;
  placeholderData?: () => ActivityItem[] | undefined;
}) {
  const { address } = useAccount();
  const { data, isError, isFetching, isPending, refetch } = useQuery<ActivityItem[]>({
    queryKey: ["activity"],
    ...options,
  });
  const { data: conversions } = useQuery(conversionsOptions(address));
  return {
    isError,
    isFetching,
    isPending,
    refetch,
    data: useMemo(() => {
      if (!data || !conversions?.length) return data;
      return [
        ...data.filter((item) => !conversions.some((conversion) => covers(conversion, item))),
        ...conversions,
      ].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    }, [conversions, data]),
  };
}

function covers({ received, timestamp, to, transactionHash }: Conversion, item: ActivityItem) {
  if (item.type !== "sent" && item.type !== "received") return false;
  const hash = item.transactionHash.toLowerCase();
  if (hash === transactionHash.toLowerCase() || hash === received.toLowerCase()) return true;
  const delay = Date.parse(item.timestamp) - Date.parse(timestamp);
  return (
    item.type === "received" &&
    item.currency.replace("WETH", "ETH") === to.symbol.replace("WETH", "ETH") &&
    Math.abs(item.amount - to.amount) <= to.amount / 1000 &&
    delay >= 0 &&
    delay <= autoDeposit
  );
}

const autoDeposit = 10 * 60_000;
