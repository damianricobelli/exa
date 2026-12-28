import { useQuery } from "@tanstack/react-query";

import chain, { factoryChains } from "@exactly/common/generated/chain";

import { allowTokens, isSendable, isStock, lifiTokensOptions, restrictedCountries } from "./lifi";
import useAllowlists from "./use-allowlists";
import useMarkets from "./use-markets";

export default function useTradable() {
  const { data: tokens = [], isPending } = useQuery(lifiTokensOptions);
  const { data: country } = useQuery<string>({ queryKey: ["user", "country"] });
  const { markets } = useMarkets();
  const allowlists = useAllowlists();
  const home = allowTokens(tokens, allowlists[chain.id], markets);
  const listed = [
    ...(home.length > 0 ? home : tokens.filter(({ chainId }) => (chainId as number) === chain.id)),
    ...tokens.filter(
      ({ address, chainId }) =>
        (chainId as number) !== chain.id &&
        factoryChains.has(chainId as number) &&
        isSendable(allowlists[chainId], address),
    ),
  ];
  const restricted = restrictedCountries.has(country ?? "");
  return {
    crypto: listed.filter((token) => !isStock(allowlists, token)),
    isPending,
    restricted,
    stocks: restricted ? [] : listed.filter((token) => isStock(allowlists, token)),
  };
}
