import { useMemo } from "react";

import { useQuery } from "@tanstack/react-query";

import chain, { chains } from "@exactly/common/generated/chain";

import { lifiTokensOptions, tokenCorrelation } from "./lifi";
import useAllowlists from "./use-allowlists";
import { useNetworkMarkets } from "./use-deposits";
import useMarkets from "./use-markets";
import useRampProviders from "./use-ramp-providers";
import useReceiveNetworks, { cardNetworks } from "./use-receive-networks";

export default function useReceiveOptions(asset: string) {
  const { data: tokens } = useQuery(lifiTokensOptions);
  const { supportedAssets, isPending } = useMarkets();
  const allowlists = useAllowlists();
  const { markets: networkMarkets } = useNetworkMarkets();
  const { providers } = useRampProviders("onramp");
  const matches = useMemo(() => {
    const matched = new Map<number, string>();
    for (const token of tokens ?? []) {
      const correlated =
        token.symbol in tokenCorrelation ? tokenCorrelation[token.symbol as keyof typeof tokenCorrelation] : undefined;
      if (token.symbol !== asset && correlated !== asset) continue;
      if (!allowlists[String(token.chainId)]?.has(token.address.toLowerCase())) continue;
      if (token.symbol === asset || !matched.has(token.chainId)) matched.set(token.chainId, token.symbol);
    }
    return matched;
  }, [tokens, allowlists, asset]);
  const remotes = useMemo(
    () =>
      new Set(
        [...networkMarkets].flatMap(([id, markets]) =>
          id !== chain.id &&
          cardNetworks.has(id) &&
          markets?.some(
            ({ isFrozen, nonCollateral, symbol }) =>
              !isFrozen &&
              !nonCollateral &&
              symbol !== "exaDAI" &&
              (symbol === "exaWETH" ? "ETH" : symbol.slice(3)) === asset,
          )
            ? [id]
            : [],
        ),
      ),
    [networkMarkets, asset],
  );
  const others = useMemo(() => new Set([...matches.keys()].filter((id) => !remotes.has(id))), [matches, remotes]);
  const { networks, isPending: discovering } = useReceiveNetworks(others);
  const collateral = supportedAssets.includes(asset);
  const receivable = isPending || !tokens || collateral || matches.has(chain.id);
  const usable = [...chains.values()].filter(({ id }) => (id === chain.id ? collateral : remotes.has(id)));
  const listed = [...usable, ...(receivable && !collateral ? [chain] : []), ...networks];
  const bridge = providers?.bridge;
  return {
    discovering,
    options: [
      ...listed.map(({ id, name }): ReceiveOption => {
        const card = usable.some((network) => network.id === id);
        return {
          card,
          chainId: id,
          key: String(id),
          name,
          symbol: card && (id === chain.id || asset === "ETH") ? asset : (matches.get(id) ?? asset),
        };
      }),
      ...(bridge?.on.currencies ?? []).flatMap((item): ReceiveOption[] =>
        typeof item === "string" || item.currency !== asset || !(item.network in partnerNetworks)
          ? []
          : [
              {
                card: false,
                key: item.network,
                name: partnerNetworks[item.network as keyof typeof partnerNetworks],
                network: item.network,
                status: bridge?.status,
                symbol: asset,
              },
            ],
      ),
    ],
    target: usable[0]?.name ?? chain.name,
    convertible: usable.length === 0,
  };
}

const partnerNetworks = { SOLANA: "Solana", STELLAR: "Stellar", TRON: "Tron" };

export type ReceiveOption = {
  card: boolean;
  chainId?: number;
  key: string;
  name: string;
  network?: string;
  status?: "ACTIVE" | "CONTACT_SUPPORT" | "NOT_AVAILABLE" | "NOT_STARTED" | "ONBOARDING";
  symbol: string;
};
