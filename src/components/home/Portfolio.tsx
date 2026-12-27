import React, { useMemo, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { formatUnits, getAddress } from "viem";
import { useReadContracts } from "wagmi";

import chain, { alchemyChains, marketUSDCAddress } from "@exactly/common/generated/chain";
import { borrowLimit, WAD } from "@exactly/lib";

import AssetRow, { assetTitle } from "./AssetRow";
import DepositsAlert from "./DepositsAlert";
import SortSheet from "./SortSheet";
import TokenRow from "./TokenRow";
import { Coins } from "../../generated/icons/Coins";
import { Info } from "../../generated/icons/Info";
import { Search } from "../../generated/icons/Search";
import { SlidersHorizontal } from "../../generated/icons/SlidersHorizontal";
import { isUnsupported, revalidateUnsupported } from "../../utils/deployedOptions";
import { balancesOptions, isStock, lifiChainsOptions, stockAbi, toShares } from "../../utils/lifi";
import { refreshNetworks } from "../../utils/networkOptions";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";
import searchText from "../../utils/searchText";
import usd from "../../utils/usd";
import useAccount from "../../utils/useAccount";
import useAllowlists from "../../utils/useAllowlists";
import useDebts from "../../utils/useDebts";
import useDeployments from "../../utils/useDeployments";
import useDeposits, { useNetworkMarkets } from "../../utils/useDeposits";
import useInsets from "../../utils/useInsets";
import useMarkets from "../../utils/useMarkets";
import usePortfolio from "../../utils/usePortfolio";
import useTradable from "../../utils/useTradable";
import exaConfig from "../../utils/wagmi/exa";
import EmptyState from "../shared/EmptyState";
import Header from "../shared/Header";
import IconButton from "../shared/IconButton";
import { Trend } from "../shared/PriceChart";
import RefreshControl from "../shared/RefreshControl";
import RowSkeleton from "../shared/RowSkeleton";
import SafeView from "../shared/SafeView";
import SearchInput from "../shared/SearchInput";
import Section from "../shared/Section";
import Segments from "../shared/Segments";
import SetupSheet from "../shared/SetupSheet";
import Skeleton from "../shared/Skeleton";
import Button from "../shared/StyledButton";
import Term from "../shared/Term";
import Text from "../shared/Text";
import TextButton from "../shared/TextButton";
import TopicSheet, { type Topic } from "../shared/TopicSheet";
import UnsupportedSheet from "../shared/UnsupportedSheet";

import type { ExternalAsset, PortfolioAsset, ProtocolAsset } from "../../utils/usePortfolio";

export default function Portfolio() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const insets = useInsets();
  const { address } = useAccount();
  const { address: exaAccount } = useAccount({ config: exaConfig });
  const { tab: selected } = useLocalSearchParams();
  const tab = selected === "crypto" || selected === "collateral" || selected === "stocks" ? selected : "all";
  const [topic, setTopic] = useState<Topic>("yield");
  const [topicOpen, setTopicOpen] = useState(false);
  const [changes, setChanges] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("value");
  const [network, setNetwork] = useState<number>();
  const [sortOpen, setSortOpen] = useState(false);
  const [small, setSmall] = useState(false);
  const [unsupported, setUnsupported] = useState<ExternalAsset>();
  const [setup, setSetup] = useState({ chainId: chain.id, open: false });

  const deposits = useDeposits();
  const { averageRate, collateralUSD, allAssets, isPending } = usePortfolio({ deposits: deposits.data });
  const allowlists = useAllowlists();
  const { markets } = useMarkets();
  const tradable = useTradable();
  const { rates, markets: networkMarkets } = useNetworkMarkets();
  const { debts } = useDebts();
  const { data: lifiChains } = useQuery(lifiChainsOptions);
  const { refetch: refetchBalances } = useQuery(balancesOptions(address));
  const crossChainIds = useMemo(
    () => [
      ...new Set(
        allAssets.flatMap(({ type, chainId }) =>
          type === "external" && chainId !== chain.id && alchemyChains.get(chainId)?.smartAccount ? [chainId] : [],
        ),
      ),
    ],
    [allAssets],
  );
  const { deployedChains, pendingChains, deployableChains } = useDeployments(exaAccount, crossChainIds);

  const holdings = allAssets.map((asset) => ({
    address: asset.type === "external" ? asset.address : asset.asset,
    asset,
    collateral: asset.type === "protocol" && !asset.nonCollateral,
    key: `${asset.chainId}:${asset.type === "external" ? asset.address : asset.market}`,
    rate:
      asset.type === "protocol"
        ? rates.get(asset.chainId)?.find(({ market }) => market === asset.market)?.rate
        : undefined,
    status:
      asset.type === "protocol"
        ? undefined
        : pendingChains.has(asset.chainId)
          ? ("pending" as const)
          : deployableChains.has(asset.chainId)
            ? ("setup" as const)
            : isUnsupported(asset.chainId, deployedChains)
              ? ("unsupported" as const)
              : undefined,
    stock: isStock(allowlists, asset.type === "external" ? asset : { address: asset.asset, chainId: asset.chainId }),
    title: assetTitle(asset, t("Dollars (USDC)")),
  }));
  const stocks = holdings.filter(({ stock }) => stock);
  const { data: multipliers } = useReadContracts({
    contracts: stocks.map(({ address: stock, asset }) => ({
      chainId: asset.chainId,
      address: getAddress(stock),
      abi: stockAbi,
      functionName: "multiplier",
    })),
  });

  const query = searchText(search);
  const scoped = holdings.filter(
    ({ asset, collateral, stock }) =>
      (network === undefined || asset.chainId === network) &&
      (tab === "all" || (tab === "collateral" ? collateral : tab === "stocks" ? stock : !stock)),
  );
  const total = scoped.reduce((sum, { asset }) => sum + valueOf(asset), 0);
  const visible = scoped
    .filter(({ asset, title }) => searchText(title, asset.symbol).includes(query))
    .sort((a, b) =>
      sort === "name"
        ? a.title.localeCompare(b.title, language)
        : sort === "yield"
          ? Number((b.rate ?? 0n) - (a.rate ?? 0n))
          : sort === "change"
            ? (changes[b.key] ?? 0) - (changes[a.key] ?? 0)
            : valueOf(b.asset) - valueOf(a.asset),
    );
  const main = query ? visible : visible.filter(({ asset }) => valueOf(asset) >= 1);
  const dust = query ? [] : visible.filter(({ asset }) => valueOf(asset) < 1);
  const adjusted = sort !== "value" || network !== undefined;
  const loading = isPending || deposits.isPending;
  const amount = usd(total, language);
  const percent = (rate: bigint) =>
    (Number(rate) / 1e18).toLocaleString(language, { style: "percent", maximumFractionDigits: 2 });

  const held = new Set(holdings.flatMap(({ asset, collateral }) => (collateral ? [asset.symbol] : [])));
  const suggestions = [...networkMarkets].flatMap(([chainId, list = []]) =>
    list
      .filter(
        ({ isFrozen, nonCollateral, reserveFactor, symbol }) =>
          !nonCollateral && !isFrozen && reserveFactor < WAD && !held.has(symbolOf(symbol)),
      )
      .map((market) => ({
        ...market,
        chainId,
        rate: rates.get(chainId)?.find((rate) => rate.market === market.market)?.rate,
        symbol: symbolOf(market.symbol),
        type: "protocol" as const,
        usdValue: 0,
      })),
  );

  const names = new Map(
    [...new Set(allAssets.map(({ chainId }) => chainId))].map((id) => [
      id,
      lifiChains?.find((item) => item.id === id)?.name ?? alchemyChains.get(id)?.name ?? String(id),
    ]),
  );
  const elsewhere = [
    ...new Set(
      holdings.flatMap(({ asset, collateral }) =>
        collateral && asset.chainId !== chain.id ? [names.get(asset.chainId)] : [],
      ),
    ),
  ].join(", ");
  const owned = new Set(holdings.map(({ address: token, asset }) => `${asset.chainId}:${token.toLowerCase()}`));
  const offers = (
    network !== undefined || tab === "collateral" || (tab === "all" && !query)
      ? []
      : tab === "stocks"
        ? tradable.stocks
        : tab === "crypto"
          ? tradable.crypto
          : [...tradable.crypto, ...tradable.stocks]
  )
    .filter(
      ({ address: token, chainId, name, symbol }) =>
        !owned.has(`${chainId}:${token.toLowerCase()}`) && searchText(name, symbol).includes(query),
    )
    .slice(0, 4);

  function explain(value: Topic) {
    setTopic(value);
    setTopicOpen(true);
  }

  function open(asset: PortfolioAsset, status: (typeof holdings)[number]["status"]) {
    if (asset.type !== "external") return;
    if (status === "setup") {
      return () => {
        revalidateUnsupported().catch(reportError);
        setSetup({ chainId: asset.chainId, open: true });
      };
    }
    if (status === "unsupported") {
      return () => {
        setUnsupported(asset);
      };
    }
  }

  function reset() {
    setSort("value");
    setNetwork(undefined);
  }

  const orders = {
    value: t("Highest balance"),
    name: t("Name"),
    change: t("Today's change"),
    yield: t("Yield"),
  };

  const renderHolding = ({ address: token, asset, key, rate, status, stock }: (typeof holdings)[number]) => (
    <AssetRow
      key={key}
      asset={{ ...asset, usdValue: valueOf(asset) }}
      status={status}
      shares={
        stock
          ? toShares(
              asset.type === "external" ? (asset.amount ?? 0n) : asset.floatingDepositAssets,
              asset.decimals,
              multipliers?.[stocks.findIndex((item) => item.key === key)]?.result,
            )
          : undefined
      }
      detail={
        tab === "collateral" || sort === "yield" ? (
          rate ? (
            t("Earns {{rate}}", { rate: percent(rate) })
          ) : undefined
        ) : asset.symbol === "USDC" ? undefined : (
          <Trend
            chainId={asset.chainId}
            address={token}
            symbol={asset.symbol}
            onChange={(change) => {
              setChanges((current) => (current[key] === change ? current : { ...current, [key]: change }));
            }}
          />
        )
      }
      onPress={open(asset, status)}
    />
  );

  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Your money")}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.dismissTo("/(main)/(tabs)");
        }}
        trailing={
          <IconButton
            icon={SlidersHorizontal}
            aria-label={t("Sort and filter")}
            className={adjusted ? "text-link" : undefined}
            onPress={() => {
              setSortOpen(true);
            }}
          />
        }
      />
      <ScrollView
        className="bg-background"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        refreshControl={
          <RefreshControl
            onRefresh={() =>
              address ? Promise.all([refetchBalances(), revalidateUnsupported(), refreshNetworks()]) : Promise.resolve()
            }
          />
        }
      >
        <View className="gap-4 px-5 pt-5">
          {deposits.failed.length > 0 && <DepositsAlert failed={deposits.failed} />}
          <View>
            {loading ? (
              <View className="h-13 justify-center">
                <Skeleton height={46} width={220} radius={12} />
              </View>
            ) : (
              <Text
                sensitive
                emphasized
                adjustsFontSizeToFit
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
                className="leading-[51px] tracking-[-0.02em] tabular-nums"
                style={{ fontSize: amount.length > 17 ? 28 : amount.length > 13 ? 36 : 46 }}
              >
                {amount}
              </Text>
            )}
            {averageRate !== undefined && tab !== "stocks" && network === undefined && (
              <View className="flex-row items-center gap-1.5">
                <TextButton
                  footnote
                  className="leading-8"
                  aria-label={t("How your yield is calculated")}
                  onPress={() => {
                    explain("yield");
                  }}
                >
                  {t("Earns {{rate}} yearly", { rate: percent(averageRate) })}
                </TextButton>
                <Info size={16} className="text-subtle" />
              </View>
            )}
          </View>
          <Segments
            items={[
              { key: "all", label: t("All") },
              { key: "crypto", label: t("Crypto") },
              { key: "stocks", label: t("Stocks") },
              { key: "collateral", label: t("Collateral") },
            ]}
            value={tab}
            onChange={(value) => {
              router.setParams({ tab: value === "all" ? undefined : value });
            }}
          />
          <View className="-mt-1 flex-row gap-2">
            <SearchInput
              className="flex-1"
              aria-label={t("Search assets")}
              placeholder={t("Search")}
              value={search}
              onChangeText={setSearch}
            />
            {tab !== "collateral" && (
              <Button
                variant="secondary"
                className="px-4.5"
                aria-label={t("Explore crypto and stocks")}
                onPress={() => {
                  router.push({ pathname: "/explore", params: tab === "stocks" ? { filter: "stocks" } : {} });
                }}
              >
                <Button.Label className="text-body">{t("Explore")}</Button.Label>
              </Button>
            )}
          </View>
        </View>
        {adjusted && (
          <View className="flex-row flex-wrap items-center gap-x-2 px-5 pt-3">
            <Text footnote className="text-muted">
              {network === undefined
                ? orders[sort]
                : t("{{order}} on {{chain}}", { order: orders[sort], chain: names.get(network) })}
            </Text>
            <TextButton footnote onPress={reset}>
              {t("Remove")}
            </TextButton>
          </View>
        )}
        {tab === "collateral" && !query && (
          <View className="px-5 pt-3">
            <Term label={t("Backing")} sensitive value={usd(Number(collateralUSD) / 1e18, language)} />
            <Term
              label={t("You owe")}
              sensitive
              value={usd(
                debts.reduce((sum, { decimals, owed }) => sum + Number(owed) / 10 ** decimals, 0),
                language,
              )}
            />
            <Term
              label={t("Available limit")}
              info={t("What the credit limit is")}
              onInfo={() => {
                explain("credit");
              }}
              sensitive
              value={usd(markets ? Number(formatUnits(borrowLimit(markets, marketUSDCAddress), 6)) : 0, language)}
            />
            {!!elsewhere && (
              <Text footnote className="text-muted">
                {t("Only what's on {{chain}} backs your card. What's on {{chains}} earns separately.", {
                  chain: chain.name,
                  chains: elsewhere,
                })}
              </Text>
            )}
          </View>
        )}
        {tab === "stocks" && !query && (
          <Pressable
            role="button"
            aria-label={t("What tokenized stocks are")}
            hitSlop={12}
            className="flex-row items-center gap-1.5 px-5 pt-3 active:opacity-70"
            onPress={() => {
              explain("stocks");
            }}
          >
            <Text footnote className="shrink text-muted">
              {t("You can trade them all day. They don't back your installments.")}
            </Text>
            <Info size={16} className="text-subtle" />
          </Pressable>
        )}
        <View className="pt-3">
          {loading ? (
            Array.from({ length: 4 }, (_, index) => <RowSkeleton key={index} />)
          ) : (
            <>
              {main.map((holding) => renderHolding(holding))}
              {dust.length > 0 && (
                <TextButton
                  footnote
                  className="py-3"
                  onPress={() => {
                    setSmall(!small);
                  }}
                >
                  {small
                    ? t("Hide balances under $1 ({{total}})", { total: dust.length })
                    : t("Show balances under $1 ({{total}})", { total: dust.length })}
                </TextButton>
              )}
              {small && dust.map((holding) => renderHolding(holding))}
              {visible.length === 0 && !(query && offers.length > 0) && (
                <EmptyState
                  icon={query || network !== undefined ? Search : Coins}
                  title={query || network !== undefined ? t("No results") : t("You don't have assets here yet")}
                  description={
                    query
                      ? t("We couldn't find “{{search}}”.", { search })
                      : network === undefined
                        ? undefined
                        : t("You don't have assets on {{chain}}.", { chain: names.get(network) })
                  }
                >
                  {query ? (
                    <TextButton
                      footnote
                      onPress={() => {
                        setSearch("");
                      }}
                    >
                      {t("Clear search")}
                    </TextButton>
                  ) : network === undefined ? (
                    <Button
                      variant="secondary"
                      className="mt-1 min-w-50"
                      onPress={() => {
                        router.push("/add-funds");
                      }}
                    >
                      <Button.Label>{t("Deposit")}</Button.Label>
                    </Button>
                  ) : (
                    <TextButton footnote onPress={reset}>
                      {t("See all networks")}
                    </TextButton>
                  )}
                </EmptyState>
              )}
            </>
          )}
        </View>
        {!loading && offers.length > 0 && (
          <Section
            className="pt-8"
            title={t("To buy")}
            action={query ? undefined : t("View all", { context: "items" })}
            onPress={() => {
              router.push({ pathname: "/explore", params: tab === "stocks" ? { filter: "stocks" } : {} });
            }}
          >
            {offers.map((token) => (
              <TokenRow key={`${token.chainId}:${token.address}`} token={token} />
            ))}
          </Section>
        )}
        {tab === "collateral" && !query && suggestions.length > 0 && (
          <View className="pt-7">
            <Section title={t("They also work as collateral")}>
              {suggestions.map((asset: ProtocolAsset) => (
                <AssetRow
                  key={`${asset.chainId}:${asset.market}`}
                  asset={asset}
                  detail={asset.rate ? t("Earns {{rate}}", { rate: percent(asset.rate) }) : undefined}
                />
              ))}
            </Section>
          </View>
        )}
        {tab !== "stocks" && (
          <Text caption2 className="px-5 pt-6 text-subtle">
            <Trans
              i18nKey="Performance is variable, not guaranteed, and powered by <protocol>Exactly Protocol</protocol>. Yields depend on protocol performance and network activity. Past performance does not guarantee future results."
              components={{
                protocol: (
                  <Text
                    className="text-subtle underline"
                    caption2
                    aria-label={t("Exactly protocol website")}
                    role="link"
                    onPress={() => {
                      openBrowser(`https://exact.ly/`).catch(reportError);
                    }}
                  />
                ),
              }}
            />
          </Text>
        )}
      </ScrollView>
      <SortSheet
        open={sortOpen}
        chains={[...names].map(([id, name]) => ({ id, name }))}
        orders={orders}
        network={network}
        sort={sort}
        onClose={() => {
          setSortOpen(false);
        }}
        onNetwork={setNetwork}
        onSort={setSort}
      />
      <UnsupportedSheet
        open={!!unsupported}
        asset={unsupported}
        chainName={
          unsupported &&
          (lifiChains?.find(({ id }) => id === unsupported.chainId)?.name ?? `Chain ${unsupported.chainId}`)
        }
        onClose={() => {
          setUnsupported(undefined);
        }}
      />
      <SetupSheet
        open={setup.open}
        account={exaAccount}
        chainId={setup.chainId}
        onClose={() => {
          setSetup({ ...setup, open: false });
        }}
      />
      <TopicSheet
        open={topicOpen}
        topic={topic}
        onClose={() => {
          setTopicOpen(false);
        }}
      />
    </SafeView>
  );
}

function valueOf(asset: PortfolioAsset) {
  return asset.type === "external"
    ? asset.usdValue
    : Number((asset.floatingDepositAssets * asset.usdPrice) / BigInt(10 ** asset.decimals)) / 1e18;
}

function symbolOf(market: string) {
  return market.slice(3) === "WETH" ? "ETH" : market.slice(3);
}

export type Sort = "change" | "name" | "value" | "yield";
