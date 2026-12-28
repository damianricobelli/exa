import { useQuery } from "@tanstack/react-query";

import { getMovers } from "./server";
import useTradable from "./use-tradable";

export default function useMovers(segment: "crypto" | "stocks") {
  const tradable = useTradable();
  const { data, isPending } = useQuery({
    queryKey: ["movers"],
    queryFn: getMovers,
    staleTime: ({ state }) => (state.data?.crypto.length || state.data?.stocks.length ? 15 * 60_000 : 0),
    retry: false,
    meta: { warnError: () => true },
  });
  const listed = tradable[segment];
  const movers = (data?.[segment] ?? [])
    .flatMap(({ address, chainId }) => {
      const token = listed.find(
        (item) => (item.chainId as number) === chainId && item.address.toLowerCase() === address,
      );
      return token && !pegged.test(token.symbol) ? [token] : [];
    })
    .filter((token, index, all) => all.findIndex((item) => asset(item.symbol) === asset(token.symbol)) === index);
  return { isPending: isPending || tradable.isPending, movers: movers.slice(0, 3) };
}

function asset(symbol: string) {
  return symbol.replace(/^(?:stataBas|waBas|aBas|aOpt|w(?=[A-Z]))/, "").toLowerCase(); // cspell:ignore stata
}

const pegged = /usd|eurc|dai|gho|ars$|brl/i;
