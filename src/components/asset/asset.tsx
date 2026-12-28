import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { Redirect, useLocalSearchParams, useNavigation, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { object, optional, pipe, regex, safeParse, string, transform, type InferOutput } from "valibot";
import { formatUnits } from "viem";
import { useReadContract } from "wagmi";

import chain, { alchemyChains, usdcAddress } from "@exactly/common/generated/chain";
import { Address } from "@exactly/common/validation";

import { ArrowUpRight } from "../../generated/icons/arrow-up-right";
import { Info } from "../../generated/icons/info";
import { Repeat } from "../../generated/icons/repeat";
import cn from "../../utils/cn";
import deployedOptions, { revalidateUnsupported, stakedOptions } from "../../utils/deployed-options";
import formatTokenAmount from "../../utils/format-token-amount";
import {
  isRestricted,
  isSendable,
  isStock,
  lifiTokensOptions,
  statsOptions,
  stockAbi,
  swappable,
  toShares,
} from "../../utils/lifi";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import formatUsd, { dollar } from "../../utils/usd";
import useAccount from "../../utils/use-account";
import useAllowlists from "../../utils/use-allowlists";
import useBack from "../../utils/use-back";
import useDeposits, { useNetworkMarkets } from "../../utils/use-deposits";
import useInsets from "../../utils/use-insets";
import useMarketOpen from "../../utils/use-market-open";
import usePortfolio, { valueOf } from "../../utils/use-portfolio";
import exaConfig from "../../utils/wagmi/exa";
import { assetTitle } from "../home/asset-row";
import Action from "../shared/action";
import AssetLogo from "../shared/asset-logo";
import ChainLogo from "../shared/chain-logo";
import Header from "../shared/header";
import MarketClosedBanner from "../shared/market-closed-banner";
import PriceChart from "../shared/price-chart";
import SafeView from "../shared/safe-view";
import SetupSheet from "../shared/setup-sheet";
import Skeleton from "../shared/skeleton";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";
import TopicSheet from "../shared/topic-sheet";
import UnsupportedSheet from "../shared/unsupported-sheet";
import { defaultSwap, sameToken, type Swap } from "../swaps/swaps";

import type { Credential } from "@exactly/common/validation";
import type { Token } from "@lifi/sdk";

export default function Asset() {
  const router = useRouter();
  const back = useBack();
  const params = safeParse(Search, useLocalSearchParams());
  const { t } = useTranslation();
  const { data: tokens } = useQuery(lifiTokensOptions);
  const { allAssets } = usePortfolio();
  const { bottom } = useInsets();
  if (!params.success) return <Redirect href="/(main)/(tabs)" />;
  const { address, chainId } = params.output;
  const holding = allAssets.find(
    (asset) =>
      asset.chainId === chainId &&
      (asset.type === "external" ? asset.address : asset.asset).toLowerCase() === address.toLowerCase(),
  );
  const token = tokens?.find(
    (candidate) =>
      (candidate.chainId as number) === chainId && candidate.address.toLowerCase() === address.toLowerCase(),
  );
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={
          holding
            ? assetTitle(holding, t("Dollars (USDC)"))
            : token?.symbol === "USDC"
              ? t("Dollars (USDC)")
              : (token?.name ?? "")
        }
        onBack={() => {
          back(() => {
            router.dismissTo("/(main)/(tabs)");
          });
        }}
      />
      <ScrollView
        className="flex-1 bg-background"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottom + 24 }}
      >
        <View className="px-5">
          <AssetDetail {...params.output} />
        </View>
      </ScrollView>
    </SafeView>
  );
}

export function AssetDetail({
  address,
  chainId,
  market: wanted,
  pane = false,
}: InferOutput<typeof Search> & { pane?: boolean }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const { data: tokens } = useQuery(lifiTokensOptions);
  const allowlists = useAllowlists();
  const open = useMarketOpen();
  const { data: deposits } = useDeposits();
  const { allAssets, markets, externalAssets, crossChainAssets, isExternal, isBalancesPending } = usePortfolio({
    deposits,
  });
  const { data: country } = useQuery<string>({ queryKey: ["user", "country"] });
  const { data: advanced } = useQuery<boolean>({ queryKey: ["settings", "advanced-mode"] });
  const { address: account } = useAccount({ config: exaConfig });
  const { data: credential } = useQuery<Credential>({ queryKey: ["credential"] });
  const remote = chainId === chain.id ? undefined : chainId;
  const { data: deployed, isPending: checking } = useQuery(deployedOptions(account, remote));
  const { data: factory } = useQuery(deployedOptions(credential?.factory, remote));
  const {
    data: staked,
    isFetchedAfterMount: stakeChecked,
    isFetching: stakeFetching,
    isSuccess: stakeRead,
  } = useQuery({ ...stakedOptions(credential?.factory, remote), enabled: deployed === false });
  const settingUp = deployed === false && stakeChecked && stakeRead && !staked;
  const { markets: networkMarkets, loading: networkMarketsLoading, rates } = useNetworkMarkets();
  const { data: market } = useQuery(statsOptions(chainId, address));
  const { data: multiplier } = useReadContract({
    chainId,
    address,
    abi: stockAbi,
    functionName: "multiplier",
    query: { enabled: isStock(allowlists, { address, chainId }) },
  });
  const [topic, setTopic] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const [setup, setSetup] = useState(false);
  const token = tokens?.find(
    (candidate) =>
      (candidate.chainId as number) === chainId && candidate.address.toLowerCase() === address.toLowerCase(),
  );
  const held = [...externalAssets, ...crossChainAssets].find(
    (asset) => asset.chainId === chainId && asset.address.toLowerCase() === address.toLowerCase(),
  );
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
    return pane ? null : <Redirect href="/(main)/(tabs)" />;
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
    if (navigation.getState()?.routes.some(({ name }) => name === "(assets)/swaps")) router.dismissTo("/swaps");
    else router.navigate("/swaps");
  }
  const priced =
    protocol && symbol ? { address, chainId, symbol, priceUSD: formatUnits(protocol.usdPrice, 18) } : entry;
  const usdPrice = protocol ? Number(formatUnits(protocol.usdPrice, 18)) : Number(entry?.priceUSD ?? 0);
  const worth = usdPrice * (Number(amount) / 10 ** decimals);
  const has = amount > 0n;
  const stable = symbol === "USDC";
  const collateral = !!protocol && !protocol.nonCollateral;
  const rate = protocol && rates.get(chainId)?.find((item) => item.market === protocol.market)?.rate;
  const earns =
    rate &&
    (Number(rate) / 1e18).toLocaleString(language, {
      style: "percent",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const places = allAssets.filter((asset) => asset.symbol === symbol && valueOf(asset) > 0);
  const away = stable
    ? places
        .filter((asset) => asset.type === "external" && asset.chainId !== chain.id && valueOf(asset) > 0.05)
        .toSorted((a, b) => valueOf(b) - valueOf(a))[0]
    : undefined;
  const buyable = !!token && !isRestricted(country, allowlists, token);
  const reachable = chainId === chain.id || (!!alchemyChains.get(chainId)?.smartAccount && factory === true);
  const quantity =
    stock && shares !== undefined
      ? t("{{amount}} shares", {
          count: shares,
          amount: shares.toLocaleString(language, { maximumFractionDigits: 4 }),
        })
      : `${formatTokenAmount(amount, decimals, language, symbol)} ${symbol}`;
  const waiting = !!remote && (checking || (deployed === false && stakeFetching && !stakeChecked));
  const logo = (
    <AssetLogo
      network={!pane}
      height={pane ? 44 : 56}
      width={pane ? 44 : 56}
      chainId={chainId}
      symbol={symbol}
      uri={protocol ? undefined : entry?.logoURI}
    />
  );
  const name = stable
    ? t("Dollars (USDC)")
    : protocol
      ? protocol.assetName === "Wrapped Ether"
        ? "Ether"
        : protocol.assetName.charAt(0).toUpperCase() + protocol.assetName.slice(1)
      : (entry?.name ?? "");
  function guarded(action: () => void) {
    return () => {
      if (settingUp) {
        revalidateUnsupported().catch(reportError);
        setSetup(true);
      } else action();
    };
  }
  const sendable = !!advanced || chainId !== chain.id || !!protocol || isSendable(allowlists[chain.id], address);
  const stat = (value?: null | number) => {
    if (value == null) return;
    const [divisor, suffix] = magnitudes.find(([threshold]) => Math.round((value / threshold) * 1e4) >= 1e4) ?? [1, ""];
    return `${dollar(language)}${(value / divisor).toLocaleString(language, { maximumFractionDigits: 1 })}${suffix && ` ${t(suffix)}`}`;
  };
  const cap = stat(market?.marketCapUSD);
  const volume = stat(market?.volumeUSD24H);
  const gap = pane ? "mt-6" : "mt-8";
  return (
    <View>
      {pane ? (
        <View className="flex-row items-center gap-2.5 web:wide:gap-3">
          {logo}
          <View className="min-w-0 flex-1">
            <Text headline emphasized role="heading" numberOfLines={1}>
              {name}
            </Text>
            <Text footnote sensitive={has} numberOfLines={1} className="text-muted tabular-nums">
              {has ? quantity : symbol}
            </Text>
          </View>
          {has && (
            <Text subHeadline sensitive emphasized className="tabular-nums web:wide:text-[1.25rem]">
              {formatUsd(worth, language)}
            </Text>
          )}
        </View>
      ) : (
        <View className="items-center gap-3 py-7">
          {logo}
          {priced ? (
            <Text
              sensitive={has}
              emphasized
              adjustsFontSizeToFit
              numberOfLines={1}
              className="text-[2.5rem] leading-11 tracking-[-0.02em] tabular-nums"
            >
              {formatUsd(has ? worth : usdPrice, language)}
            </Text>
          ) : (
            <Skeleton width={180} height={44} />
          )}
          {has && !stable && (
            <Text footnote sensitive className="text-muted tabular-nums">
              {quantity}
            </Text>
          )}
          {!!earns && (
            <Text footnote className="text-muted">
              {t("Earns {{rate}} yearly on {{chain}}", {
                rate: earns,
                chain: alchemyChains.get(chainId)?.name ?? chain.name,
              })}
            </Text>
          )}
        </View>
      )}
      {(has || buyable) && reachable && (
        <View className={cn("flex-row gap-2.5", pane && "mt-4 gap-2")}>
          {has ? (
            <>
              <Action
                fill
                inline={pane}
                icon={ArrowUpRight}
                label={t("Send", { context: "home" })}
                primary={!pane}
                dimmed={!sendable}
                disabled={waiting}
                onPress={() => {
                  selectionAsync().catch(reportError);
                  if (!sendable) {
                    setUnsupported(true);
                    return;
                  }
                  guarded(() => {
                    router.navigate({
                      pathname: "/send-funds",
                      params: { asset: protocol?.market ?? address, fromChain: String(chainId) },
                    });
                  })();
                }}
              />
              {token && (
                <Action
                  fill
                  inline={pane}
                  icon={Repeat}
                  label={t("Swap", { context: "home" })}
                  dimmed={!tradable}
                  disabled={waiting}
                  onPress={() => {
                    selectionAsync().catch(reportError);
                    if (!tradable) {
                      setUnsupported(true);
                      return;
                    }
                    guarded(() => {
                      trade("fromToken", token);
                    })();
                  }}
                />
              )}
            </>
          ) : (
            token && (
              <View className="flex-1">
                <Button
                  onPress={() => {
                    selectionAsync().catch(reportError);
                    if (tradable) trade("toToken", token);
                    else setUnsupported(true);
                  }}
                >
                  <Button.Label>{t("Buy {{symbol}}", { symbol })}</Button.Label>
                </Button>
              </View>
            )
          )}
        </View>
      )}
      {stock && !open && (
        <View className={gap}>
          <MarketClosedBanner open />
        </View>
      )}
      {!stable && (
        <View className={gap}>
          {priced ? (
            <PriceChart key={`${chainId}:${address}`} token={priced} symbol={symbol ?? priced.symbol} />
          ) : (
            <Skeleton width="100%" height={320} />
          )}
        </View>
      )}
      {(places.length > 1 || (pane && stable && places.length > 0)) && (
        <View className={gap}>
          <Text headline emphasized role="heading" className="mb-1">
            {t("Where it is")}
          </Text>
          {places.map((place) => (
            <View
              key={`${place.chainId}:${place.type === "external" ? place.address : place.market}`}
              className={cn("min-h-15 flex-row items-center gap-3", pane && "min-h-13")}
            >
              {pane ? (
                <ChainLogo chainId={place.chainId} size={36} />
              ) : (
                <AssetLogo network chainId={place.chainId} symbol={symbol} uri={place.logoURI} width={40} height={40} />
              )}
              <Text subHeadline className="flex-1" numberOfLines={1}>
                {place.type === "external" &&
                places.some(({ chainId: other, type }) => type === "protocol" && other === place.chainId)
                  ? t("{{network}}, not deposited", { network: alchemyChains.get(place.chainId)?.name ?? chain.name })
                  : (alchemyChains.get(place.chainId)?.name ?? chain.name)}
              </Text>
              <Text subHeadline sensitive className="tabular-nums">
                {formatUsd(valueOf(place), language)}
              </Text>
            </View>
          ))}
          {away && (
            <View className="gap-3 pt-1">
              <Text footnote className="text-muted">
                {t("What's on {{chain}} can't be spent with the card.", {
                  chain: alchemyChains.get(away.chainId)?.name ?? String(away.chainId),
                })}
              </Text>
              <Button
                variant="secondary"
                onPress={() => {
                  const from = tokens?.find(
                    (item) =>
                      (item.chainId as number) === away.chainId &&
                      away.type === "external" &&
                      item.address.toLowerCase() === away.address.toLowerCase(),
                  );
                  const to = tokens?.find(
                    (item) =>
                      (item.chainId as number) === chain.id && item.address.toLowerCase() === usdcAddress.toLowerCase(),
                  );
                  if (!from || !to) return;
                  queryClient.setQueryData<Swap>(["swap"], {
                    ...defaultSwap,
                    fromToken: { external: true, token: from },
                    toToken: { external: false, token: to },
                  });
                  router.navigate("/swaps");
                }}
              >
                <Button.Label>{t("Move it to your card")}</Button.Label>
              </Button>
            </View>
          )}
        </View>
      )}
      {stable ? (
        <View className={gap}>
          {pane && !!earns && <Term label={t("Earns")} value={t("{{rate}} yearly", { rate: earns })} />}
          <Note
            text={t("It's your card's currency and backs your installments.")}
            onPress={() => {
              setTopic(true);
            }}
          />
        </View>
      ) : (
        <View className={gap}>
          <Text headline emphasized role="heading" className="mb-1">
            {stock ? t("Stock data") : t("Market data")}
          </Text>
          {cap && <Term label={t("Market cap")} value={cap} />}
          {volume && <Term label={t("1 day volume")} value={volume} />}
          {stock ? (
            <Term label={t("Network")} value={alchemyChains.get(chainId)?.name ?? chain.name} />
          ) : (
            <Term label={t("Works as collateral")} value={collateral ? t("Yes") : t("No")} />
          )}
          {pane && !!earns && <Term label={t("Earns")} value={t("{{rate}} yearly", { rate: earns })} />}
          <View className="pt-2">
            <Note
              text={
                stock
                  ? t("It's a token that follows the price of the stock.")
                  : collateral
                    ? chainId === chain.id
                      ? t("On {{chain}} it earns and backs your installments.", { chain: chain.name })
                      : t("It earns separately and doesn't back your card.")
                    : t("To use it with the card, swap it to USDC.")
              }
              onPress={() => {
                setTopic(true);
              }}
            />
          </View>
        </View>
      )}
      <TopicSheet
        open={topic}
        topic={stock ? "stocks" : "collateral"}
        onClose={() => {
          setTopic(false);
        }}
      />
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
    </View>
  );
}

function Note({ onPress, text }: { onPress: () => void; text: string }) {
  const { t } = useTranslation();
  return (
    <Pressable
      role="button"
      aria-label={`${text} ${t("More information")}`}
      hitSlop={12}
      className="flex-row items-center gap-1.5 active:opacity-70"
      onPress={onPress}
    >
      <Text footnote className="shrink text-muted">
        {text}
      </Text>
      <Info size={16} className="text-subtle" />
    </Pressable>
  );
}

const magnitudes = [
  [1e12, "trillion"],
  [1e9, "billion"],
  [1e6, "million"],
  [1e3, "thousand"],
] as const;

const Search = object({
  chainId: pipe(string(), regex(/^\d+$/), transform(Number)),
  address: Address,
  market: optional(Address),
});
