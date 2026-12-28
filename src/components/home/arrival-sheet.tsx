import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { useQueries, useQuery } from "@tanstack/react-query";
import { zeroAddress } from "viem";

import chain, { alchemyChains } from "@exactly/common/generated/chain";

import deployedOptions from "../../utils/deployed-options";
import {
  balancesOptions,
  isSendable,
  isStock,
  lastScans,
  lifiChainsOptions,
  lifiTokensOptions,
  swappable,
  tokenCorrelation,
} from "../../utils/lifi";
import networkOptions from "../../utils/network-options";
import queryClient from "../../utils/query-client";
import usd from "../../utils/usd";
import useAccount from "../../utils/use-account";
import useAllowlists from "../../utils/use-allowlists";
import useKYC from "../../utils/use-kyc";
import useMarkets from "../../utils/use-markets";
import usePortfolio from "../../utils/use-portfolio";
import AssetLogo from "../shared/asset-logo";
import InfoSheet from "../shared/info-sheet";
import Button from "../shared/styled-button";
import Text from "../shared/text";
import { defaultSwap, type Swap } from "../swaps/swaps";

import type { ExternalAsset } from "../../utils/use-portfolio";
import type { Credential } from "@exactly/common/validation";

export default function ArrivalSheet({ focused }: { focused: boolean }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { address } = useAccount();
  const { externalAssets, crossChainAssets, portfolio, isBalancesPending, isExternal } = usePortfolio();
  const { markets, supportedAssets, isPending } = useMarkets();
  const { data: tokens } = useQuery(lifiTokensOptions);
  const { dataUpdatedAt: balancesAt, fetchStatus, isSuccess } = useQuery(balancesOptions(address));
  const { data: credential } = useQuery<Credential>({ queryKey: ["credential"] });
  const { isFetched: kyc } = useKYC();
  const allowlists = useAllowlists();
  const networks = [...new Set(crossChainAssets.map(({ chainId }) => chainId))].filter(
    (id) => allowlists[String(id)] && alchemyChains.get(id)?.smartAccount,
  );
  const factories = useQueries({ queries: networks.map((id) => deployedOptions(credential?.factory, id)) });
  const previews = useQueries({ queries: networks.map((id) => networkOptions(address, id)) });
  const ready =
    kyc && !isPending && !!markets && !isBalancesPending && !!tokens && factories.every(({ isLoading }) => !isLoading);
  const allowed = swappable(allowlists[chain.id], markets);
  const collateral = (symbol: string) => supportedAssets.includes(correlate(symbol));
  const deposited = new Set([
    ...(markets ?? [])
      .filter(({ isFrozen, nonCollateral }) => !isFrozen && !nonCollateral)
      .flatMap(({ asset, symbol }) => [
        `${chain.id}:${asset.toLowerCase()}`,
        ...(symbol === "exaWETH" ? [`${chain.id}:${zeroAddress}`] : []),
      ]),
    ...networks.flatMap((id, index) => (previews[index]?.data?.collateral ?? []).map((asset) => `${id}:${asset}`)),
  ]);
  const [arrival, setArrival] = useState<ExternalAsset>();
  const held = [...externalAssets, ...crossChainAssets];
  // eslint-disable-next-line @tanstack/query/exhaustive-deps -- runs each time balances settle
  const { data: seen, dataUpdatedAt: seenAt } = useQuery({
    queryKey: ["settings", "arrived", address],
    queryFn: ({ queryKey }) => {
      const saved = queryClient.getQueryData<Record<string, bigint>>(queryKey) ?? {};
      const scan = address && lastScans.get(address);
      return Object.fromEntries([
        ...Object.entries(saved).filter(
          ([key]) => !scan || !scan.networks.has(Number.parseInt(key, 10)) || scan.unread.has(key),
        ),
        ...[...(scan ? scan.networks : [])].map((id) => [String(id), 0n] as const),
        ...[...(scan ? scan.unread : [])]
          .filter((key) => saved[Number.parseInt(key, 10)] === undefined)
          .map((key) => [key, unseeded] as const),
        ...held.map(({ chainId, address: token, amount = 0n }) => {
          const key = `${chainId}:${token.toLowerCase()}`;
          const last = saved[chainId] === undefined || saved[key] === unseeded ? amount : (saved[key] ?? 0n);
          return [key, amount < last || amount * 10n <= last * 11n ? amount : last] as const;
        }),
      ]);
    },
    enabled: !!address && ready && fetchStatus === "idle" && isSuccess,
  });
  const pending = held
    .filter(
      (asset) =>
        asset.usdValue > 0 &&
        !isStock(allowlists, asset) &&
        (asset.chainId === chain.id
          ? allowed.has(asset.address.toLowerCase())
          : factories[networks.indexOf(asset.chainId)]?.data === true &&
            previews[networks.indexOf(asset.chainId)]?.data !== undefined &&
            isSendable(allowlists[asset.chainId], asset.address)) &&
        !(asset.chainId === chain.id && portfolio.collateralUSD > 0n) &&
        !deposited.has(`${asset.chainId}:${asset.address.toLowerCase()}`) &&
        !!seen &&
        seen[asset.chainId] !== undefined &&
        seen[`${asset.chainId}:${asset.address.toLowerCase()}`] !== unseeded &&
        (asset.amount ?? 0n) * 10n > (seen[`${asset.chainId}:${asset.address.toLowerCase()}`] ?? 0n) * 11n,
    )
    .sort((a, b) => b.usdValue - a.usdValue);
  if (
    arrival &&
    !pending.some(
      ({ chainId, address: asset }) =>
        chainId === arrival.chainId && asset.toLowerCase() === arrival.address.toLowerCase(),
    )
  ) {
    setArrival(undefined);
  }
  if (ready && fetchStatus === "idle" && seenAt >= balancesAt && focused && pending[0] && !arrival) {
    setArrival(pending[0]);
  }
  const { data: chains } = useQuery({ ...lifiChainsOptions, enabled: !!arrival && arrival.chainId !== chain.id });
  if (!ready || !arrival || !focused) return null;
  const variant = arrival.chainId === chain.id ? "swap" : collateral(arrival.symbol) ? "bridge" : "bridgeSwap";
  const network =
    variant === "swap"
      ? chain.name
      : (chains?.find(({ id }) => id === arrival.chainId)?.name ?? alchemyChains.get(arrival.chainId)?.name ?? "");
  const values = { asset: arrival.symbol, chain: chain.name, network };
  const copy = {
    swap: {
      description: t("The card doesn't use {{asset}}. Convert it to spend it and raise your limit.", values),
      action: t("Convert {{asset}}", values),
    },
    bridge: {
      description: t(
        "The card doesn't use what you have on {{network}}. Move it to {{chain}} to spend it and raise your limit.",
        values,
      ),
      action: t("Move to the card"),
    },
    bridgeSwap: {
      description: t(
        "The card doesn't use {{asset}} on {{network}}. Convert it and move it to {{chain}} to spend it and raise your limit.",
        values,
      ),
      action: t("Convert and move to the card"),
    },
  }[variant];
  const correlated = collateral(arrival.symbol) ? correlate(arrival.symbol) : undefined;
  function close() {
    queryClient.setQueryData(["settings", "arrived", address], {
      ...seen,
      ...Object.fromEntries(
        held.map((asset) => [`${asset.chainId}:${asset.address.toLowerCase()}`, asset.amount ?? 0n]),
      ),
    });
    setArrival(undefined);
  }
  return (
    <InfoSheet queued open title={t("{{amount}} arrived", { amount: usd(arrival.usdValue, language) })} onClose={close}>
      <View className="items-center gap-3 pt-3 pb-4">
        <AssetLogo network symbol={arrival.symbol} chainId={arrival.chainId} width={56} height={56} />
        <Text subHeadline>{t("{{symbol}} on {{network}}", { symbol: arrival.symbol, network })}</Text>
      </View>
      <Text footnote className="text-muted">
        {copy.description}
      </Text>
      <Button
        className="mt-1"
        onPress={() => {
          close();
          const source = tokens.find(
            (token) =>
              (token.chainId as number) === arrival.chainId &&
              token.address.toLowerCase() === arrival.address.toLowerCase(),
          );
          const target = tokens.find(
            (token) => (token.chainId as number) === chain.id && token.symbol === (correlated ?? "USDC"),
          );
          queryClient.setQueryData<Swap>(["swap"], {
            ...defaultSwap,
            fromToken: source && { external: isExternal(source.chainId, source.address), token: source },
            toToken: target && { external: isExternal(target.chainId, target.address), token: target },
          });
          router.navigate("/swaps");
        }}
      >
        <Button.Label>{copy.action}</Button.Label>
      </Button>
      <Button variant="secondary" className="-mt-1" onPress={close}>
        <Button.Label>
          {variant === "swap" ? t("Keep as {{asset}}", values) : t("Keep on {{network}}", values)}
        </Button.Label>
      </Button>
    </InfoSheet>
  );
}

function correlate(symbol: string) {
  return symbol in tokenCorrelation ? tokenCorrelation[symbol as keyof typeof tokenCorrelation] : symbol;
}

const unseeded = -1n;
