import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { focusManager, useQueries, useQuery } from "@tanstack/react-query";
import { safeParse } from "valibot";
import { formatUnits, zeroAddress } from "viem";

import chain, { alchemyChains } from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shorten-hex";
import { Address } from "@exactly/common/validation";
import { withdrawLimit } from "@exactly/lib";

import Confirm from "./confirm";
import PaySheet from "./pay-sheet";
import PayWith from "./pay-with";
import Retry from "./retry";
import { ArrowUpDown } from "../../generated/icons/arrow-up-down";
import { ChevronDown } from "../../generated/icons/chevron-down";
import { ChevronRight } from "../../generated/icons/chevron-right";
import cn from "../../utils/cn";
import deployedOptions from "../../utils/deployed-options";
import floorCents from "../../utils/floor-cents";
import {
  isSendable,
  lifiChainsOptions,
  lifiTokensOptions,
  priceAge,
  reachOptions,
  statsOptions,
} from "../../utils/lifi";
import networkOptions, { marketWETH } from "../../utils/network-options";
import { fiatPrefix } from "../../utils/offramp";
import parseAmount from "../../utils/parse-amount";
import plainAmount from "../../utils/plain-amount";
import reportError from "../../utils/report-error";
import usd from "../../utils/usd";
import useAccount from "../../utils/use-account";
import useAllowlists from "../../utils/use-allowlists";
import useBack from "../../utils/use-back";
import { useWithdrawableDeposits } from "../../utils/use-deposits";
import useDesktop from "../../utils/use-desktop";
import useDraft from "../../utils/use-draft";
import usePortfolio, { type PortfolioAsset } from "../../utils/use-portfolio";
import useSettled from "../../utils/use-settled";
import MoneyField from "../desktop/money-field";
import Recipient from "../desktop/recipient";
import { Fields } from "../desktop/send-page";
import TokenPill from "../desktop/token-pill";
import { assetTitle } from "../home/asset-row";
import AmountDisplay from "../shared/amount-display";
import AssetLogo from "../shared/asset-logo";
import Avatar from "../shared/avatar";
import Footer from "../shared/footer";
import Header from "../shared/header";
import Keypad from "../shared/keypad";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function Amount() {
  const desktop = useDesktop();
  const router = useRouter();
  const back = useBack();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const {
    asset: assetParameter,
    fromChain,
    toChain,
    toToken,
    receiver,
    ens,
    chainType,
    network,
    mode: display,
    entry: scheduledEntry,
  } = useLocalSearchParams();
  const payParse = safeParse(Address, assetParameter);
  const payOverride = payParse.success ? payParse.output : undefined;
  const payChainParameter = typeof fromChain === "string" ? Number(fromChain) : chain.id;
  const requestedChain = toChain ?? network;
  const destinationChain = typeof requestedChain === "string" ? Number(requestedChain) : chain.id;

  const restored = useDraft("send-funds/amount", (): Entry => entry);
  const [entry, setEntry] = useState(() => restored ?? parseEntry(scheduledEntry) ?? empty);
  const [payOpen, setPayOpen] = useState(false);
  const [priceErrors] = useState<PriceErrors>(() => new WeakMap());

  const { address } = useAccount();
  const deposits = useWithdrawableDeposits();
  const { allAssets, isPending, isBalancesPending } = usePortfolio({ deposits });
  const { data: chains } = useQuery(lifiChainsOptions);
  const { data: reach } = useQuery(reachOptions);
  const allowlists = useAllowlists();
  const {
    data: tokens,
    isPending: isTokensPending,
    isFetching: isTokensFetching,
    isError: isTokensError,
    refetch: refetchTokens,
  } = useQuery(lifiTokensOptions);
  const { data: advanced } = useQuery<boolean>({ queryKey: ["settings", "advanced-mode"] });

  const destinationToken = useMemo(
    () =>
      typeof toToken === "string"
        ? tokens?.find(
            (token) =>
              token.chainId === (destinationChain as typeof token.chainId) &&
              token.address.toLowerCase() === toToken.toLowerCase(),
          )
        : undefined,
    [tokens, toToken, destinationChain],
  );

  const payChains = useMemo(
    () =>
      [
        ...new Set(
          allAssets.flatMap((item) =>
            item.chainId !== chain.id && alchemyChains.get(item.chainId)?.smartAccount ? [item.chainId] : [],
          ),
        ),
      ].sort((a, b) => a - b),
    [allAssets],
  );
  const deployedChains = useQueries({
    queries: payChains.map((id) => deployedOptions(address, id)),
    combine: (results) => payChains.filter((_, index) => results[index]?.data === true),
  });
  const candidates = useMemo(
    () =>
      allAssets.filter((item) => {
        const from = item.chainId;
        return (
          (item.type === "external" || item.usdValue > 0 || item.market === payOverride) &&
          (from === chain.id || deployedChains.includes(from)) &&
          (!!advanced ||
            item.type !== "external" ||
            from !== chain.id ||
            isSendable(allowlists[chain.id], item.address)) &&
          (from === destinationChain || !reach || !!reach[from]?.includes(destinationChain))
        );
      }),
    [advanced, allAssets, allowlists, deployedChains, destinationChain, payOverride, reach],
  );

  const pay = useMemo(() => {
    const picked = payOverride ? { asset: payOverride, chain: payChainParameter } : entry.pick;
    if (picked) {
      return candidates.find(
        (item) =>
          (item.type === "external" ? item.address : item.market) === picked.asset && item.chainId === picked.chain,
      );
    }
    if (typeof toToken !== "string") {
      const local = candidates
        .filter((item) => item.chainId === destinationChain && item.usdValue > 0)
        .sort((a, b) => b.usdValue - a.usdValue);
      return local.find(({ symbol }) => symbol === "USDC") ?? local[0];
    }
    if (!destinationToken) return;
    const held = candidates.filter((item) => item.usdValue > 0);
    return (
      held.find(
        (item) =>
          item.chainId === destinationChain &&
          deliveredToken(item).toLowerCase() === destinationToken.address.toLowerCase(),
      ) ??
      held.find((item) => item.symbol.replace(/^WETH$/, "ETH") === destinationToken.symbol.replace(/^WETH$/, "ETH")) ??
      held[0]
    );
  }, [candidates, destinationChain, destinationToken, entry.pick, payOverride, payChainParameter, toToken]);

  const payChain = pay?.chainId ?? chain.id;
  const { data: payMarkets } = useQuery({ ...networkOptions(address, payChain), select: ({ markets }) => markets });
  const paySymbol = pay?.symbol;
  const payDecimals = pay?.decimals ?? 18;
  const payDelivered = pay && deliveredToken(pay);
  const direct =
    !!payDelivered &&
    destinationChain === payChain &&
    typeof toToken === "string" &&
    toToken.toLowerCase() === payDelivered.toLowerCase();
  const destinationStats = useQuery({
    ...statsOptions(destinationChain, typeof toToken === "string" ? toToken : zeroAddress),
    enabled: !!destinationToken && !direct,
    refetchInterval: (query) => refetchPrice(query, priceErrors),
    refetchIntervalInBackground: true,
    retry: retryPrice,
  });
  const payStats = useQuery({
    ...statsOptions(payChain, pay?.type === "external" ? pay.address : zeroAddress),
    enabled: pay?.type === "external" && (typeof toToken !== "string" || !!destinationToken),
    refetchInterval: (query) => refetchPrice(query, priceErrors),
    refetchIntervalInBackground: true,
    retry: retryPrice,
  });
  const payPrice = pay
    ? pay.type === "external"
      ? parseAmount(payStats.data?.priceUSD ?? pay.priceUSD, 18)
      : pay.usdPrice
    : 0n;
  const payLogoURI = pay?.type === "external" ? pay.logoURI : undefined;
  const available = pay
    ? pay.type === "external"
      ? (pay.amount ?? 0n)
      : payMarkets
        ? withdrawLimit(payMarkets, pay.market)
        : 0n
    : 0n;
  const payUSD = (available * payPrice) / 10n ** BigInt(payDecimals);
  const payMarket = pay?.type === "protocol" ? payMarkets?.find(({ market }) => market === pay.market) : undefined;

  const destination = destinationToken
    ? {
        address: destinationToken.address,
        decimals: destinationToken.decimals,
        logoURI: destinationToken.logoURI,
        price:
          direct && payPrice > 0n
            ? payPrice
            : parseAmount(destinationStats.data?.priceUSD ?? destinationToken.priceUSD, 18),
        symbol: destinationToken.symbol,
      }
    : payDelivered && paySymbol && (typeof toToken !== "string" || direct)
      ? {
          address: payDelivered,
          decimals: payDecimals,
          logoURI: payLogoURI,
          price: payPrice,
          symbol: paySymbol,
        }
      : undefined;

  const routed =
    !!destination &&
    !!payDelivered &&
    (destinationChain !== payChain || destination.address.toLowerCase() !== payDelivered.toLowerCase());

  const dollars = destination?.symbol === "USDC";
  const mode = display === "token" || dollars ? "token" : "usd";
  const max = entry.mode === "max";
  const destinationDecimals = destination?.decimals ?? 18;
  const destinationUnit = 10n ** BigInt(destinationDecimals);
  const amount = max ? available : parseAmount(entry.text, entry.mode === "usd" ? 18 : destinationDecimals);
  const token = max ? !routed : entry.mode === "token";
  const usdAmount = max && routed ? payUSD : token ? (amount * (destination?.price ?? 0n)) / destinationUnit : amount;
  const destinationAmount =
    !destination || (!token && destination.price <= 0n)
      ? 0n
      : token
        ? amount
        : (usdAmount * destinationUnit + destination.price - 1n) / destination.price;
  const converted =
    mode === "usd"
      ? plainAmount(usdAmount, 18, 2)
      : plainAmount(destinationAmount, destinationDecimals, dollars ? 2 : Math.min(8, destinationDecimals));
  const value = !max && (mode === entry.mode || entry.text === "") ? entry.text : converted;
  const fromAmount = max
    ? available
    : routed
      ? payPrice > 0n
        ? (usdAmount * 10n ** BigInt(payDecimals)) / payPrice
        : 0n
      : destinationAmount;
  const exceeds = !!pay && fromAmount > available;
  const sentUSD = destination ? floorCents((destinationAmount * destination.price) / destinationUnit) : 0n;
  const coarse = entry.mode === "usd" && !routed && amount > 0n && sentUSD > amount;
  const unavailable = typeof toToken === "string" && !isTokensPending && !destination;
  const expired = [
    ...(routed && entry.mode === "token" ? [destinationStats] : []),
    ...(!max && pay?.type === "external" && (routed || entry.mode === "usd") ? [payStats] : []),
  ].filter(({ data, isEnabled, isStale }) => isEnabled && (!data || isStale));
  const priceFailed = expired.some(({ isFetchedAfterMount, isSuccess }) => isFetchedAfterMount && !isSuccess);
  const unpriced =
    !priceFailed && !!destination && destination.price <= 0n && (mode === "usd" || entry.mode === "usd" || routed);
  const unpricedPay = !priceFailed && !unpriced && routed && !!paySymbol && payPrice <= 0n;
  const blocked = unavailable || priceFailed;
  const failed = isTokensError || priceFailed;
  const waiting = (typeof toToken === "string" && isTokensPending) || expired.length > 0;

  const send = pay &&
    destination && {
      receiver: typeof receiver === "string" ? receiver : "",
      ens: typeof ens === "string" ? ens : undefined,
      chainType: typeof chainType === "string" ? chainType : undefined,
      network: typeof network === "string" ? network : undefined,
      asset: pay.type === "external" ? pay.address : pay.market,
      fromChain: String(payChain),
      toChain: String(destinationChain),
      toToken: destination.address,
      toSymbol: destination.symbol,
      amount: String(destinationAmount),
      entry: max ? "max" : token ? `token:${String(amount)}:${destinationDecimals}` : `usd:${String(amount)}`,
      fromAmount: String(fromAmount),
      display: mode,
      ...(max && !routed && payMarket && available >= payMarket.floatingDepositAssets && { max: "true" }),
    };
  const settled = useSettled(send && JSON.stringify(send));

  if (typeof receiver !== "string" || !receiver) return <Redirect href="/send-funds" />;
  if (!payOverride && typeof toToken !== "string" && !pay && !isPending && !isBalancesPending) {
    return <Redirect href={{ pathname: "/send-funds/asset", params: { receiver, ens, chainType, network } }} />;
  }

  function changeAsset() {
    router.navigate({ pathname: "/send-funds/asset", params: { receiver, ens, chainType, network } });
  }

  const networkName =
    chains?.find((item) => item.id === destinationChain)?.name ??
    alchemyChains.get(destinationChain)?.name ??
    chain.name;

  const pick =
    entry.pick ??
    (pay && !payOverride
      ? { asset: pay.type === "external" ? pay.address : pay.market, chain: pay.chainId }
      : undefined);

  function change(text: string) {
    setEntry({ mode, pick: text ? pick : undefined, text });
  }

  function proceed() {
    if (!send || expired.length > 0) return;
    router.navigate({ pathname: "/send-funds/confirm", params: send });
  }

  const recipient = typeof ens === "string" && ens ? ens : shortenHex(receiver, 6, 4);
  const lookingUp = priceFailed ? expired.some(({ isFetching }) => isFetching) : isTokensError && isTokensFetching;
  const problem = blocked ? (
    <Retry
      message={
        failed
          ? t("Couldn't load asset details. Please try again.")
          : t("This asset is no longer available on {{network}}. Choose another asset to send.", {
              network: networkName,
            })
      }
      action={failed ? (lookingUp ? t("Loading") : t("Try again")) : t("Change asset")}
      onRetry={() => {
        if (priceFailed) for (const { refetch } of expired) refetch().catch(reportError);
        else if (isTokensError) refetchTokens().catch(reportError);
        else changeAsset();
      }}
    />
  ) : exceeds || unpriced || unpricedPay || coarse ? (
    <Text role="alert" footnote className={cn(!desktop && "text-center", coarse ? "text-warning" : "text-danger")}>
      {exceeds
        ? t("Insufficient balance. Try a different amount.")
        : unpriced
          ? t("Price unavailable for {{symbol}}. Choose another asset to send.", { symbol: destination.symbol })
          : unpricedPay
            ? t("Price unavailable for {{symbol}}. Choose another asset to pay with.", { symbol: paySymbol })
            : t("{{symbol}} can’t represent this amount. ${{amount}} will be sent.", {
                symbol: destination?.symbol,
                amount: Number(formatUnits(sentUSD, 18)).toLocaleString(language, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }),
              })}
    </Text>
  ) : undefined;
  const paySheet = (
    <PaySheet
      open={payOpen}
      assets={candidates}
      selected={pay}
      onClose={() => {
        setPayOpen(false);
      }}
      onSelect={(asset, chainId) => {
        router.setParams({
          asset,
          fromChain: String(chainId),
          toChain: String(destinationChain),
          ...(destination && { toToken: destination.address }),
        });
      }}
    />
  );
  const payName = pay
    ? paySymbol === "USDC" && payChain === chain.id
      ? t("Your balance")
      : assetTitle(pay, t("Dollars (USDC)"))
    : t("Select an asset");
  const spendAll = () => {
    setEntry({ mode: "max", pick, text: "" });
  };
  if (desktop) {
    const receives = ens ? t("{{name}} receives", { name: recipient }) : t("They receive");
    const shown = (kind: "token" | "usd") =>
      !max && entry.mode === kind
        ? entry.text
        : destinationAmount > 0n || usdAmount > 0n
          ? kind === "usd"
            ? plainAmount(usdAmount, 18, 2)
            : plainAmount(destinationAmount, destinationDecimals, dollars ? 2 : Math.min(8, destinationDecimals))
          : "";
    return (
      <>
        <Confirm
          params={settled ? (JSON.parse(settled) as NonNullable<typeof send>) : { receiver }}
          settling={waiting || settled !== (send && JSON.stringify(send))}
          blocked={exceeds || unpriced || unpricedPay || blocked}
          form={
            <>
              <Recipient
                leading={<Avatar name={recipient} currency="USDC" size={48} />}
                name={recipient}
                detail={ens ? shortenHex(receiver, 6, 6) : undefined}
                onChange={() => {
                  router.dismissTo("/send-funds");
                }}
              />
              <Fields message={problem}>
                {!dollars && (
                  <MoneyField
                    label={t("You send")}
                    prefix={fiatPrefix("USD", language).trim()}
                    decimals={2}
                    danger={exceeds}
                    value={shown("usd")}
                    onChange={(text) => {
                      setEntry({ mode: "usd", pick: text ? pick : undefined, text });
                    }}
                  />
                )}
                <MoneyField
                  focused
                  label={receives}
                  prefix={dollars ? fiatPrefix("USD", language).trim() : undefined}
                  decimals={dollars ? 2 : Math.min(8, destinationDecimals)}
                  danger={exceeds}
                  value={shown("token")}
                  trailing={
                    <TokenPill
                      label={t("Change what they receive")}
                      chainId={destinationChain}
                      symbol={destination?.symbol}
                      uri={destination?.logoURI}
                      onPress={changeAsset}
                    />
                  }
                  onChange={(text) => {
                    setEntry({ mode: "token", pick: text ? pick : undefined, text });
                  }}
                />
              </Fields>
              <PayWith
                available={floorCents(payUSD)}
                decimals={18}
                name={payName}
                disabled={available === 0n || !destination}
                onAll={spendAll}
                onPress={() => {
                  setPayOpen(true);
                }}
              />
            </>
          }
        />
        {paySheet}
      </>
    );
  }
  return (
    <SafeView className="size-full bg-background">
      <Header
        title={recipient}
        onBack={() => {
          back(() => {
            router.replace("/send-funds");
          });
        }}
      />
      <View className="flex-1 items-center justify-center gap-2 px-5">
        <AmountDisplay
          editable
          prefix={mode === "usd" || dollars ? fiatPrefix("USD", language) : ""}
          suffix={mode === "token" && !dollars ? ` ${destination?.symbol ?? ""}` : ""}
          value={value}
          className={exceeds ? "text-danger" : undefined}
        />
        {dollars ? (
          <Text footnote className="text-muted tabular-nums">
            {`${Number(formatUnits(destinationAmount, destinationDecimals)).toLocaleString(language, { maximumFractionDigits: 6 })} ${destination.symbol}`}
          </Text>
        ) : (
          <Pressable
            className="flex-row items-center gap-1.5 active:opacity-70"
            hitSlop={12}
            role="button"
            aria-label={t("Switch amount currency")}
            onPress={() => {
              selectionAsync().catch(reportError);
              router.setParams({ mode: mode === "token" ? undefined : "token" });
            }}
          >
            <Text footnote className="text-muted tabular-nums">
              {mode === "usd"
                ? `${Number(formatUnits(destinationAmount, destinationDecimals)).toLocaleString(language, { maximumFractionDigits: 8 })} ${destination?.symbol ?? ""}`
                : usd(Number(formatUnits(floorCents(usdAmount), 18)), language)}
            </Text>
            <ArrowUpDown size={16} className="text-muted" />
          </Pressable>
        )}
        <View className="min-h-11 justify-center">
          {problem ??
            (destination && (
              <Pressable
                role="button"
                aria-label={t("Change what they receive")}
                className="min-h-11 flex-row items-center gap-1 active:opacity-70"
                onPress={changeAsset}
              >
                <Text footnote className="text-muted">
                  {t("They receive {{symbol}} on {{network}}", { symbol: destination.symbol, network: networkName })}
                </Text>
                <ChevronRight size={16} className="text-subtle" />
              </Pressable>
            ))}
        </View>
      </View>
      <View className="flex-row gap-2 px-5 pb-2">
        <Pressable
          role="button"
          aria-label={t("Pay with")}
          className="min-h-15 flex-1 flex-row items-center gap-3 rounded-2xl bg-surface px-3.5 py-2 active:bg-surface-secondary"
          onPress={() => {
            setPayOpen(true);
          }}
        >
          <AssetLogo
            uri={payLogoURI}
            symbol={paySymbol}
            width={40}
            height={40}
            chainId={payChain}
            network={payChain !== chain.id}
          />
          <View className="flex-1">
            <Text subHeadline numberOfLines={1}>
              {payName}
            </Text>
            <Text footnote sensitive className="text-muted tabular-nums">
              {pay ? usd(Number(formatUnits(floorCents(payUSD), 18)), language) : " "}
            </Text>
          </View>
          <ChevronDown size={18} className="text-subtle" />
        </Pressable>
        <Button variant="secondary" disabled={available === 0n || !destination} onPress={spendAll}>
          <Button.Label>{t("Use all")}</Button.Label>
        </Button>
      </View>
      <Keypad
        decimals={mode === "usd" || dollars ? 2 : Math.min(8, destinationDecimals)}
        value={value === "0" ? "" : value}
        onChange={change}
      />
      <Footer>
        <Button
          loading={waiting && !blocked && destinationAmount > 0n}
          disabled={
            destinationAmount <= 0n ||
            fromAmount <= 0n ||
            !pay ||
            !destination ||
            waiting ||
            exceeds ||
            unpriced ||
            unpricedPay ||
            blocked
          }
          onPress={proceed}
        >
          <Button.Label>{t("Review transfer")}</Button.Label>
        </Button>
      </Footer>
      {paySheet}
    </SafeView>
  );
}

function deliveredToken(item: PortfolioAsset) {
  if (item.type === "external") return item.address;
  return item.market === marketWETH(item.chainId) ? zeroAddress : item.asset;
}

function parseEntry(value: unknown): Entry | undefined {
  if (value === "max") return { mode: "max", text: "" };
  const [kind, units, places = "18"] = typeof value === "string" ? value.split(":") : [];
  if ((kind !== "usd" && kind !== "token") || !units || !/^\d+$/.test(units) || !/^\d+$/.test(places)) return;
  return { mode: kind, text: formatUnits(BigInt(units), kind === "usd" ? 18 : Number(places)) };
}

const empty: Entry = { mode: "token", text: "" };

type Entry = { mode: "max" | "token" | "usd"; pick?: { asset: string; chain: number }; text: string };

type PriceErrors = WeakMap<WeakKey, [dataUpdatedAt: number, errorUpdateCount: number]>;

function refetchPrice(query: { state: { dataUpdatedAt: number; errorUpdateCount: number } }, priceErrors: PriceErrors) {
  const { dataUpdatedAt, errorUpdateCount } = query.state;
  const left = dataUpdatedAt + priceAge - 30_000 - Date.now();
  if (left > 0) return left;
  let since = priceErrors.get(query);
  if (since?.[0] !== dataUpdatedAt) priceErrors.set(query, (since = [dataUpdatedAt, errorUpdateCount]));
  return errorUpdateCount - since[1] < 30 && 10_000;
}

function retryPrice(failureCount: number) {
  return failureCount < 1 && focusManager.isFocused();
}
