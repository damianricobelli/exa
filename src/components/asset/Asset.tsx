import Action from "../shared/Action";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { Redirect, useLocalSearchParams, useNavigation, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { object, optional, pipe, regex, safeParse, string, transform } from "valibot";
import { formatUnits } from "viem";
import { useReadContract } from "wagmi";

import chain, { alchemyChains } from "@exactly/common/generated/chain";
import { Address } from "@exactly/common/validation";

import { ArrowDownToLine } from "../../generated/icons/ArrowDownToLine";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ArrowUpRight } from "../../generated/icons/ArrowUpRight";
import { CircleDollarSign } from "../../generated/icons/CircleDollarSign";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { Info } from "../../generated/icons/Info";
import deployedOptions, { revalidateUnsupported, stakedOptions } from "../../utils/deployedOptions";
import formatTokenAmount from "../../utils/formatTokenAmount";
import { presentArticle } from "../../utils/intercom";
import {
  isRestricted,
  isSendable,
  isStock,
  lifiTokensOptions,
  marketOpen,
  statsOptions,
  stockAbi,
  swappable,
  toShares,
} from "../../utils/lifi";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useAllowlists from "../../utils/useAllowlists";
import useDeposits, { useNetworkMarkets } from "../../utils/useDeposits";
import useInsets from "../../utils/useInsets";
import usePortfolio from "../../utils/usePortfolio";
import exaConfig from "../../utils/wagmi/exa";
import Amount from "../shared/Amount";
import AssetLogo from "../shared/AssetLogo";
import IconButton from "../shared/IconButton";
import InfoSheet from "../shared/InfoSheet";
import MarketClosedBanner from "../shared/MarketClosedBanner";
import PriceChart from "../shared/PriceChart";
import SafeView from "../shared/SafeView";
import SetupSheet from "../shared/SetupSheet";
import Skeleton from "../shared/Skeleton";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import UnsupportedSheet from "../shared/UnsupportedSheet";
import { defaultSwap, sameToken, type Swap } from "../swaps/Swaps";
import cn from "../../utils/cn";

import type { Credential } from "@exactly/common/validation";
import type { Token } from "@lifi/sdk";

export default function Asset() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const insets = useInsets();
  const navigation = useNavigation();
  const params = safeParse(Search, useLocalSearchParams());
  const { data: tokens } = useQuery(lifiTokensOptions);
  const allowlists = useAllowlists();
  const { data: deposits } = useDeposits();
  const { markets, externalAssets, crossChainAssets, isExternal, isBalancesPending } = usePortfolio({ deposits });
  const { data: country } = useQuery<string>({ queryKey: ["user", "country"] });
  const { data: advanced } = useQuery<boolean>({ queryKey: ["settings", "advanced-mode"] });
  const { address: account } = useAccount({ config: exaConfig });
  const { data: credential } = useQuery<Credential>({ queryKey: ["credential"] });
  const remote = params.success && params.output.chainId !== chain.id ? params.output.chainId : undefined;
  const { data: deployed, isPending: checking } = useQuery(deployedOptions(account, remote));
  const { data: factory } = useQuery(deployedOptions(credential?.factory, remote));
  const {
    data: staked,
    isFetchedAfterMount: stakeChecked,
    isFetching: stakeFetching,
    isSuccess: stakeRead,
  } = useQuery({ ...stakedOptions(credential?.factory, remote), enabled: deployed === false });
  const settingUp = deployed === false && stakeChecked && stakeRead && !staked;
  const { markets: networkMarkets, loading: networkMarketsLoading } = useNetworkMarkets();
  const { data: market } = useQuery({
    ...statsOptions(params.success ? params.output.chainId : 0, params.success ? params.output.address : ""),
    enabled: params.success,
  });
  const { data: multiplier } = useReadContract({
    chainId: params.success ? params.output.chainId : undefined,
    address: params.success ? params.output.address : undefined,
    abi: stockAbi,
    functionName: "multiplier",
    query: { enabled: params.success && isStock(allowlists, params.output) },
  });
  const [info, setInfo] = useState<(typeof stats)[number]>();
  const [unsupported, setUnsupported] = useState(false);
  const [setup, setSetup] = useState(false);
  if (!params.success) return <Redirect href="/(main)/(home)" />;
  const { chainId, address } = params.output;
  const token = tokens?.find(
    (candidate) =>
      (candidate.chainId as number) === chainId && candidate.address.toLowerCase() === address.toLowerCase(),
  );
  const held = [...externalAssets, ...crossChainAssets].find(
    (asset) => asset.chainId === chainId && asset.address.toLowerCase() === address.toLowerCase(),
  );
  const wanted = params.output.market;
  const protocol =
    wanted !== undefined || (!isBalancesPending && !held && !isExternal(chainId, address))
      ? networkMarkets
          .get(chainId)
          ?.find(
            (candidate) =>
              (wanted === undefined || candidate.market === wanted) &&
              candidate.asset.toLowerCase() === address.toLowerCase(),
          )
      : undefined;
  const external = protocol ? undefined : held;
  if (
    tokens &&
    markets &&
    !isBalancesPending &&
    !networkMarketsLoading.has(chainId) &&
    !token &&
    !protocol &&
    !external
  ) {
    return <Redirect href="/(main)/(home)" />;
  }
  const entry = token ?? external;
  const amount = (protocol?.floatingDepositAssets ?? 0n) + (external?.amount ?? 0n);
  const stock = !!token && isStock(allowlists, token);
  const decimals = protocol?.decimals ?? external?.decimals ?? 18;
  const shares = toShares(amount, decimals, multiplier);
  const symbol = protocol ? (protocol.symbol.slice(3) === "WETH" ? "ETH" : protocol.symbol.slice(3)) : entry?.symbol;
  const tradable =
    chainId === chain.id
      ? swappable(allowlists[chain.id], markets).has(address.toLowerCase())
      : isSendable(swappable(allowlists[chainId], networkMarkets.get(chainId)), address);
  function trade(side: "fromToken" | "toToken", selected: Token) {
    const wallet = side === "fromToken" ? !protocol : !protocol || chainId !== chain.id;
    queryClient.setQueryData<Swap>(["swap"], (old) =>
      old && sameToken(selected, old[side]?.token) && old[side]?.external === wallet
        ? old
        : { ...defaultSwap, [side]: { external: wallet, token: selected } },
    );
    if (navigation.getState()?.routes.some(({ name }) => name === "swaps/index")) router.dismissTo("/swaps");
    else router.push("/swaps");
  }
  const priced =
    protocol && symbol ? { address, chainId, symbol, priceUSD: formatUnits(protocol.usdPrice, 18) } : entry;
  return (
    <SafeView className="size-full bg-background pb-0">
      <View className="p-4 flex-row items-center justify-between">
        <IconButton
          icon={ArrowLeft}
          aria-label={t("Back")}
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.dismissTo("/(main)/(home)");
            }
          }}
        />
        <IconButton
          icon={CircleHelp}
          aria-label={t("Help")}
          onPress={() => {
            presentArticle(stock ? "17155255" : "10985188").catch(reportError);
          }}
        />
      </View>
      <ScrollView
        className="flex-1 bg-background"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom }}
      >
        <View className="p-4 gap-5 bg-background pb-6">
          <MarketClosedBanner open={stock && !marketOpen()} />
          {priced ? (
            <PriceChart
              key={`${chainId}:${address}`}
              token={priced}
              name={
                protocol ? (protocol.assetName === "Wrapped Ether" ? "Ether" : protocol.assetName) : (entry?.name ?? "")
              }
              symbol={symbol ?? priced.symbol}
              logo={
                <AssetLogo
                  network
                  height={40}
                  width={40}
                  chainId={chainId}
                  symbol={symbol}
                  uri={protocol ? undefined : entry?.logoURI}
                />
              }
            />
          ) : (
            <Skeleton width="100%" height={320} />
          )}
          {(chainId === chain.id || (alchemyChains.get(chainId)?.smartAccount && factory === true)) && (
            <View className="flex-row gap-2">
              {[
                ...(!token || isRestricted(country, allowlists, token)
                  ? []
                  : [
                      {
                        key: "buy",
                        title: t("Buy"),
                        Icon: ArrowDownToLine,
                        supported: tradable,
                        onPress: () => {
                          trade("toToken", token);
                        },
                      },
                    ]),
                ...(token
                  ? [
                      {
                        key: "sell",
                        title: t("Sell"),
                        Icon: CircleDollarSign,
                        supported: tradable,
                        onPress: () => {
                          if (settingUp) {
                            revalidateUnsupported().catch(reportError);
                            setSetup(true);
                            return;
                          }
                          trade("fromToken", token);
                        },
                      },
                    ]
                  : []),
                {
                  key: "send",
                  title: t("Send"),
                  Icon: ArrowUpRight,
                  supported:
                    !!advanced || chainId !== chain.id || !!protocol || isSendable(allowlists[chain.id], address),
                  onPress: () => {
                    if (settingUp) {
                      revalidateUnsupported().catch(reportError);
                      setSetup(true);
                      return;
                    }
                    router.push({
                      pathname: "/send-funds/receiver",
                      params: { asset: protocol?.market ?? address, fromChain: String(chainId) },
                    });
                  },
                },
              ].map(({ key, title, Icon, supported, onPress }) => {
                const disabled =
                  key !== "buy" &&
                  ((supported && amount === 0n) ||
                    (!!remote && (checking || (deployed === false && stakeFetching && !stakeChecked))));
                return (
                  <Action
                    key={key}
                    icon={Icon}
                    label={title}
                    primary={key === "buy"}
                    dimmed={!supported}
                    disabled={disabled}
                    onPress={() => {
                      selectionAsync().catch(reportError);
                      if (supported) onPress();
                      else setUnsupported(true);
                    }}
                  />
                );
              })}
            </View>
          )}
        </View>
        <View className="p-4 gap-6 pt-8">
          {amount > 0n && (
            <View className="rounded-xl bg-surface">
              <Text headline emphasized className="p-4">
                {t("Balance")}
              </Text>
              <View className="flex-row items-center gap-2 px-4 pt-4 pb-5">
                <AssetLogo
                  network
                  height={32}
                  width={32}
                  chainId={chainId}
                  symbol={symbol}
                  uri={protocol ? undefined : entry?.logoURI}
                />
                <View className="gap-1">
                  <Amount
                    amount={
                      (protocol
                        ? Number(
                            (protocol.floatingDepositAssets * protocol.usdPrice) / 10n ** BigInt(protocol.decimals),
                          ) / 1e18
                        : 0) + (external?.usdValue ?? 0)
                    }
                  />
                  <Text sensitive caption className="text-muted">
                    {stock && shares !== undefined
                      ? t("{{amount}} shares", {
                          count: shares,
                          amount: shares.toLocaleString(language, { maximumFractionDigits: 4 }),
                        })
                      : `${formatTokenAmount(amount, decimals, language)} ${symbol}`}
                  </Text>
                </View>
              </View>
            </View>
          )}
          {market && stats.some((key) => market[key] != null) && (
            <View className="rounded-xl bg-surface">
              <Text headline emphasized className="p-4">
                {t("Onchain stats")}
              </Text>
              <View className="flex-row flex-wrap gap-y-8 px-4 pt-4 pb-5">
                {stats.map((key) => {
                  const value = market[key];
                  if (value == null) return null;
                  const [divisor, suffix] = magnitudes.find(
                    ([threshold]) => Math.round((value / threshold) * 1e4) >= 1e4,
                  ) ?? [1, ""];
                  return (
                    <View key={key} className="w-1/2 gap-2 pr-2">
                      <Text title2>
                        {`$${(value / divisor).toLocaleString(language, { maximumFractionDigits: 1 })}`}
                        <Text title2 className="text-muted">
                          {suffix}
                        </Text>
                      </Text>
                      <Pressable
                        className="flex-row items-center gap-1"
                        role="button"
                        aria-label={t(labels[key])}
                        onPress={() => {
                          setInfo(key);
                        }}
                      >
                        <Text caption className="text-muted shrink" numberOfLines={1}>
                          {t(labels[key])}
                        </Text>
                        <Info size={12} className="text-accent-soft-foreground" y={1} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
      <InfoSheet
        open={info !== undefined}
        title={info ? t(titles[info]) : ""}
        onClose={() => {
          setInfo(undefined);
        }}
      >
        {info && (
          <Text subHeadline className="text-muted">
            {t(descriptions[info])}
          </Text>
        )}
      </InfoSheet>
      <UnsupportedSheet
        reason="token"
        open={unsupported}
        asset={external}
        chainName={alchemyChains.get(chainId)?.name ?? chain.name}
        onClose={() => {
          setUnsupported(false);
        }}
      />
      <SetupSheet
        open={setup}
        account={account}
        chainId={chainId}
        onClose={() => {
          setSetup(false);
        }}
      />
    </SafeView>
  );
}

const stats = ["marketCapUSD", "volumeUSD24H", "fdvUSD"] as const;

const magnitudes = [
  [1e12, "t"],
  [1e9, "b"],
  [1e6, "m"],
  [1e3, "k"],
] as const;

const labels = { marketCapUSD: "Market cap", volumeUSD24H: "1 day volume", fdvUSD: "FDV" } as const;

const titles = {
  marketCapUSD: "Market capitalization",
  volumeUSD24H: "1 day volume",
  fdvUSD: "Fully diluted value",
} as const;

const descriptions = {
  marketCapUSD: "Total value of the tokens in circulation at the current price.",
  volumeUSD24H: "Total value of this token traded in the last 24 hours.",
  fdvUSD: "Value of the maximum token supply at the current price.",
} as const;

const Search = object({
  chainId: pipe(string(), regex(/^\d+$/), transform(Number)),
  address: Address,
  market: optional(Address),
});
