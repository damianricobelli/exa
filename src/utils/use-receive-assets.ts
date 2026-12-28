import { useMemo } from "react";

import { useQuery } from "@tanstack/react-query";

import chain from "@exactly/common/generated/chain";

import { lifiTokensOptions, tokenCorrelation } from "./lifi";
import useAllowlists from "./use-allowlists";
import useMarkets from "./use-markets";

export default function useReceiveAssets() {
  const { markets, supportedAssets, isPending } = useMarkets();
  const allowlists = useAllowlists();
  const { data: tokens } = useQuery(lifiTokensOptions);
  const collateral = useMemo((): ReceiveAsset[] => {
    if (!markets) return [];
    const available = markets
      .filter((market) => !market.isFrozen && !market.nonCollateral && market.symbol.slice(3) !== "DAI")
      .map((market) =>
        market.symbol.slice(3) === "WETH"
          ? { symbol: "ETH", name: "Ether" }
          : { symbol: market.symbol.slice(3), name: market.assetName },
      );
    return [
      ...pinned.flatMap((symbol) => available.find((asset) => asset.symbol === symbol) ?? []),
      ...available.filter((asset) => !pinned.includes(asset.symbol)),
    ];
  }, [markets]);
  const others = useMemo((): ReceiveAsset[] => {
    if (!tokens || !markets) return [];
    const underlying = new Set(
      markets.filter(({ nonCollateral }) => !nonCollateral).map((market) => market.asset.toLowerCase()),
    );
    const excluded = new Set(supportedAssets);
    const bySymbol = new Map<string, (typeof tokens)[number]>();
    for (const token of tokens) {
      const home = token.chainId === (chain.id as (typeof token)["chainId"]);
      if (!allowlists[String(token.chainId)]?.has(token.address.toLowerCase())) continue;
      if (home && underlying.has(token.address.toLowerCase())) continue;
      const correlated =
        token.symbol in tokenCorrelation ? tokenCorrelation[token.symbol as keyof typeof tokenCorrelation] : undefined;
      if (excluded.has(token.symbol) || (correlated && excluded.has(correlated))) continue;
      const current = bySymbol.get(token.symbol);
      if (!current || (home && current.chainId !== token.chainId)) bySymbol.set(token.symbol, token);
    }
    return [...bySymbol.values()].map(({ logoURI, name, symbol }) => ({ logo: logoURI, name, symbol }));
  }, [tokens, allowlists, markets, supportedAssets]);
  return { collateral, others, isPending };
}

const pinned = ["USDC", "ETH", "WBTC", "wstETH", "OP"];

export type ReceiveAsset = { logo?: string; name: string; symbol: string };
