import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { useQueries, useQuery } from "@tanstack/react-query";
import { zeroAddress } from "viem";

import chain, { alchemyChains } from "@exactly/common/generated/chain";

import { ArrowRight } from "../../generated/icons/ArrowRight";
import deployedOptions from "../../utils/deployedOptions";
import { presentArticle } from "../../utils/intercom";
import {
  balancesOptions,
  isSendable,
  isStock,
  lifiChainsOptions,
  lifiTokensOptions,
  swappable,
  tokenCorrelation,
} from "../../utils/lifi";
import networkOptions from "../../utils/networkOptions";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useAllowlists from "../../utils/useAllowlists";
import useKYC from "../../utils/useKYC";
import useMarkets from "../../utils/useMarkets";
import usePortfolio from "../../utils/usePortfolio";
import Conversion from "../shared/Conversion";
import ModalSheet from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import { defaultSwap, type Swap } from "../swaps/Swaps";

import type { ExternalAsset } from "../../utils/usePortfolio";
import type { Credential } from "@exactly/common/validation";

export default function ArrivalSheet({ focused }: { focused: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { address } = useAccount();
  const { externalAssets, crossChainAssets, portfolio, isBalancesPending, isExternal } = usePortfolio();
  const { markets, supportedAssets, isPending } = useMarkets();
  const { data: tokens } = useQuery(lifiTokensOptions);
  const { data: dismissed } = useQuery<string[]>({ queryKey: ["settings", "arrivals", address], enabled: !!address });
  const { fetchStatus } = useQuery(balancesOptions(address));
  const { data: credential } = useQuery<Credential>({ queryKey: ["credential"] });
  const { isFetched: kyc } = useKYC();
  const allowlists = useAllowlists();
  const networks = [...new Set(crossChainAssets.map(({ chainId }) => chainId))].filter(
    (id) => allowlists[String(id)] && alchemyChains.get(id)?.smartAccount,
  );
  const factories = useQueries({ queries: networks.map((id) => deployedOptions(credential?.factory, id)) });
  const previews = useQueries({ queries: networks.map((id) => networkOptions(address, id)) });
  const ready =
    !!dismissed &&
    kyc &&
    !isPending &&
    !!markets &&
    !isBalancesPending &&
    !!tokens &&
    factories.every(({ isLoading }) => !isLoading);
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
  const pending = [...externalAssets, ...crossChainAssets]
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
        !dismissed?.includes(`${asset.chainId}:${asset.address.toLowerCase()}`),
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
  if (ready && fetchStatus === "idle" && focused && pending[0] && !arrival) setArrival(pending[0]);
  const { data: chains } = useQuery({ ...lifiChainsOptions, enabled: !!arrival && arrival.chainId !== chain.id });
  if (!ready || !arrival || !focused) return null;
  const variant = arrival.chainId === chain.id ? "swap" : collateral(arrival.symbol) ? "bridge" : "bridgeSwap";
  const network =
    variant === "swap"
      ? chain.name
      : (chains?.find(({ id }) => id === arrival.chainId)?.name ?? alchemyChains.get(arrival.chainId)?.name ?? "");
  const values = { asset: arrival.symbol, chain: chain.name };
  const copy = {
    swap: {
      description: t("Swap {{asset}} to a collateral asset on {{chain}}", values),
      action: t("Swap now"),
    },
    bridge: {
      description: t("Bridge {{asset}} to {{chain}}", values),
      action: t("Bridge now"),
    },
    bridgeSwap: {
      description: t("Bridge and swap {{asset}} to a collateral asset on {{chain}}", values),
      action: t("Bridge and swap now"),
    },
  }[variant];
  const correlated = collateral(arrival.symbol) ? correlate(arrival.symbol) : undefined;
  function close() {
    queryClient.setQueryData(
      ["settings", "arrivals", address],
      [...(dismissed ?? []), ...pending.map((asset) => `${asset.chainId}:${asset.address.toLowerCase()}`)],
    );
    setArrival(undefined);
  }
  return (
    <ModalSheet open onClose={close} queued>
      <SafeView className="pt-0 bg-background">
        <View className="rounded-2xl border-4 border-background overflow-hidden">
          <Conversion
            symbol={arrival.symbol}
            chainId={arrival.chainId}
            target={correlated}
            className="rounded-2xl py-10"
          />
        </View>
        <View className="gap-6 pt-6 px-6">
          <View className="gap-6 items-center pb-6">
            <View className="flex-row self-center bg-success min-h-5 rounded-sm items-center justify-center px-1">
              <Text className="text-success-foreground text-center uppercase" caption2 emphasized>
                {t("{{symbol}} on {{network}}", { symbol: arrival.symbol, network })}
              </Text>
            </View>
            <Text emphasized title className="text-link text-center">
              {t("Earn yield and increase your credit limit")}
            </Text>
            <Text footnote className="text-muted text-center">
              {copy.description}
            </Text>
          </View>
          <View className="gap-6">
            <Button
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
                router.push("/swaps");
              }}
            >
              <Button.Label>{copy.action}</Button.Label>
            </Button>
            <Text
              className="text-link text-center"
              onPress={() => {
                presentArticle("8950805").catch(reportError);
              }}
              emphasized
              footnote
            >
              {t("Learn more")}
            </Text>
          </View>
        </View>
      </SafeView>
    </ModalSheet>
  );
}

function correlate(symbol: string) {
  return symbol in tokenCorrelation ? tokenCorrelation[symbol as keyof typeof tokenCorrelation] : symbol;
}
