import React, { useDeferredValue, useMemo, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { parse } from "valibot";
import { formatUnits, getAddress, isAddress } from "viem";
import { useReadContracts } from "wagmi";

import chain, { alchemyChains, marketUSDCAddress } from "@exactly/common/generated/chain";
import { Address } from "@exactly/common/validation";
import { borrowLimit, WAD } from "@exactly/lib";

import AssetRow, { assetKey, assetTitle } from "./asset-row";
import DepositsAlert from "./deposits-alert";
import SortSheet from "./sort-sheet";
import TokenRow from "./token-row";
import { ChartLine } from "../../generated/icons/chart-line";
import { Coins } from "../../generated/icons/coins";
import { CreditCard } from "../../generated/icons/credit-card";
import { Info } from "../../generated/icons/info";
import { KeyRound } from "../../generated/icons/key-round";
import { Repeat } from "../../generated/icons/repeat";
import { Search } from "../../generated/icons/search";
import { SlidersHorizontal } from "../../generated/icons/sliders-horizontal";
import cn from "../../utils/cn";
import { isUnsupported, revalidateUnsupported } from "../../utils/deployed-options";
import { balancesOptions, isStock, lifiChainsOptions, stockAbi, toShares } from "../../utils/lifi";
import { refreshNetworks } from "../../utils/network-options";
import openBrowser from "../../utils/open-browser";
import reportError from "../../utils/report-error";
import searchText from "../../utils/search-text";
import usd from "../../utils/usd";
import useAccount from "../../utils/use-account";
import useAllowlists from "../../utils/use-allowlists";
import useBack from "../../utils/use-back";
import useDebts from "../../utils/use-debts";
import useDeployments from "../../utils/use-deployments";
import useDeposits, { useNetworkMarkets } from "../../utils/use-deposits";
import useDesktop from "../../utils/use-desktop";
import useInsets from "../../utils/use-insets";
import useMarkets from "../../utils/use-markets";
import usePortfolio, { valueOf } from "../../utils/use-portfolio";
import useTradable from "../../utils/use-tradable";
import exaConfig from "../../utils/wagmi/exa";
import { AssetDetail } from "../asset/asset";
import AssetTableHeader from "../desktop/asset-table";
import Lead, { Points } from "../desktop/lead";
import Legal from "../desktop/legal";
import Page from "../desktop/page";
import Pane from "../desktop/pane";
import Split, { Sticky } from "../desktop/split";
import Summary from "../desktop/summary";
import Toolbar from "../desktop/toolbar";
import ChainLogo from "../shared/chain-logo";
import EmptyState from "../shared/empty-state";
import Header from "../shared/header";
import IconButton from "../shared/icon-button";
import { Trend } from "../shared/price-chart";
import RefreshControl from "../shared/refresh-control";
import RowSkeleton from "../shared/row-skeleton";
import SafeView from "../shared/safe-view";
import SearchInput from "../shared/search-input";
import Section from "../shared/section";
import Segments from "../shared/segments";
import SelectSheet from "../shared/select-sheet";
import SensitiveButton from "../shared/sensitive-button";
import SetupSheet from "../shared/setup-sheet";
import Skeleton from "../shared/skeleton";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";
import TextButton from "../shared/text-button";
import TopicSheet, { type Topic } from "../shared/topic-sheet";
import UnsupportedSheet from "../shared/unsupported-sheet";

import type { ExternalAsset, PortfolioAsset, ProtocolAsset } from "../../utils/use-portfolio";

export default function Portfolio() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const insets = useInsets();
  const { address } = useAccount();
  const { address: exaAccount } = useAccount({ config: exaConfig });
  const desktop = useDesktop();
  const split = useDesktop("split");
  const { selected: picked, tab: selected } = useLocalSearchParams();
  const chosen = typeof picked === "string" ? picked : undefined;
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

  const query = searchText(useDeferredValue(search));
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
    (Number(rate) / 1e18).toLocaleString(language, {
      style: "percent",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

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

  const first = main[0] ? assetKey(main[0].asset) : offers[0] && `${offers[0].chainId}:${offers[0].address}`;
  const detail = split ? selection(chosen ?? first) : undefined;

  function choose(key: string) {
    return () => {
      router.setParams({ selected: key });
    };
  }

  const orders = {
    value: t("Highest balance"),
    name: t("Name"),
    change: t("Today's change"),
    yield: t("Yield"),
  };

  const repeats = ({ asset, key, title }: (typeof holdings)[number]) => {
    const others = holdings.filter((item) => item.key !== key && item.title === title);
    if (
      asset.type === "external" &&
      others.some((item) => item.asset.type === "protocol" && item.asset.chainId === asset.chainId)
    ) {
      return "wallet" as const;
    }
    return others.some((item) => item.asset.chainId !== asset.chainId) ? ("network" as const) : undefined;
  };
  const renderHolding = (holding: (typeof holdings)[number]) => {
    const { address: token, asset, key, rate, status, stock } = holding;
    return (
      <AssetRow
        key={key}
        columns={desktop}
        rate={rate ? percent(rate) : undefined}
        selected={split && detail?.key === assetKey(asset)}
        asset={asset}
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
          !desktop && (tab === "collateral" || sort === "yield") ? (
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
        onPress={open(asset, status) ?? (split ? choose(assetKey(asset)) : undefined)}
        repeated={repeats(holding)}
      />
    );
  };

  const balance = (
    <View className="web:desktop:flex-row web:desktop:items-center web:desktop:gap-3">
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
          className="leading-[51px] tracking-[-0.02em] tabular-nums web:desktop:leading-12"
          style={{ fontSize: desktop ? 38.75 : amount.length > 17 ? 28 : amount.length > 13 ? 36 : 46 }}
        >
          {amount}
        </Text>
      )}
      {desktop && holdings.length > 0 && <SensitiveButton />}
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
  );
  const segments = (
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
  );
  const field = (
    <SearchInput
      compact={desktop}
      className="flex-1"
      aria-label={t("Search assets")}
      placeholder={t("Search")}
      value={search}
      onChangeText={setSearch}
    />
  );
  const rows = loading ? (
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
              onPress={() => {
                router.navigate("/add-funds");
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
  );
  const market = (
    <>
      {!loading && offers.length > 0 && (
        <Section
          className="pt-8"
          title={t("To buy")}
          action={query ? undefined : desktop ? t("Explore") : t("View all", { context: "items" })}
          onPress={() => {
            router.navigate({ pathname: "/explore", params: tab === "stocks" ? { filter: "stocks" } : {} });
          }}
        >
          {offers.map((token) => (
            <TokenRow
              key={`${token.chainId}:${token.address}`}
              columns={desktop}
              token={token}
              selected={split && detail?.key === `${token.chainId}:${token.address}`}
              onSelect={split ? choose(`${token.chainId}:${token.address}`) : undefined}
            />
          ))}
        </Section>
      )}
      {tab === "collateral" && !query && suggestions.length > 0 && (
        <View className="pt-7">
          <Section title={t("They also work as collateral")}>
            {suggestions.map((asset: ProtocolAsset) => (
              <AssetRow
                key={`${asset.chainId}:${asset.market}`}
                columns={desktop}
                rate={asset.rate ? percent(asset.rate) : undefined}
                selected={split && detail?.key === assetKey(asset)}
                onPress={split ? choose(assetKey(asset)) : undefined}
                asset={asset}
                detail={!desktop && asset.rate ? t("Earns {{rate}}", { rate: percent(asset.rate) }) : undefined}
              />
            ))}
          </Section>
        </View>
      )}
    </>
  );
  const footer = tab !== "stocks" && (
    <Legal
      links={[
        {
          label: "Exactly Protocol",
          onPress: () => {
            openBrowser("https://exact.ly/").catch(reportError);
          },
        },
      ]}
    >
      <Trans
        i18nKey="Performance is variable, not guaranteed, and powered by <protocol>Exactly Protocol</protocol>. Yields depend on protocol performance and network activity. Past performance does not guarantee future results."
        components={{ protocol: <Text caption2 className="text-muted" /> }}
      />
    </Legal>
  );
  const legal = tab !== "stocks" && (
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
  );
  const sheets = (
    <>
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
    </>
  );
  const owed = debts.reduce((sum, { decimals, owed: debt }) => sum + Number(debt) / 10 ** decimals, 0);
  const limit = markets ? Number(formatUnits(borrowLimit(markets, marketUSDCAddress), 6)) : 0;
  if (desktop && !loading && holdings.length === 0) {
    return (
      <Page title={t("Your money")} footer={footer}>
        <Lead
          title={t("Make your money work from day one")}
          description={t(
            "Deposit from a wallet, an exchange or a bank. You'll see here what you have and how much it earns.",
          )}
          aside={
            <Points
              items={[
                {
                  icon: ChartLine,
                  title: t("It earns on its own"),
                  description: t("Your dollars start earning when they arrive, with nothing to set up."),
                },
                {
                  icon: CreditCard,
                  title: t("It backs your card"),
                  description: t("Pay in installments without selling what you have."),
                },
                {
                  icon: KeyRound,
                  title: t("Only you move it"),
                  description: t("Every movement is confirmed with your passkey."),
                },
              ]}
            />
          }
        >
          <Button
            onPress={() => {
              router.navigate("/add-funds");
            }}
          >
            <Button.Label>{t("Deposit")}</Button.Label>
          </Button>
          <Button
            variant="secondary"
            onPress={() => {
              router.navigate("/explore");
            }}
          >
            <Button.Label>{t("Explore")}</Button.Label>
          </Button>
        </Lead>
        {sheets}
      </Page>
    );
  }
  if (desktop) {
    return (
      <Page footer={footer}>
        <Summary
          title={t("Your money")}
          trailing={
            <Button
              variant="secondary"
              onPress={() => {
                router.navigate("/swaps");
              }}
            >
              <Repeat size={20} />
              <Button.Label>{t("Swap", { context: "home" })}</Button.Label>
            </Button>
          }
        >
          {balance}
        </Summary>
        <Split
          aside={
            split &&
            !!detail && (
              <Sticky>
                <Pane>
                  <AssetDetail
                    key={detail.key}
                    pane
                    address={detail.address}
                    chainId={detail.chainId}
                    market={detail.market}
                  />
                </Pane>
              </Sticky>
            )
          }
        >
          <Toolbar
            trailing={
              <>
                {field}
                {names.size > 1 && (
                  <IconButton
                    icon={SlidersHorizontal}
                    aria-label={t("Filter by network")}
                    className={cn(
                      "rounded-control web:desktop:size-10.5 web:desktop:bg-surface",
                      network !== undefined && "text-link",
                    )}
                    onPress={() => {
                      setSortOpen(true);
                    }}
                  />
                )}
              </>
            }
          >
            {segments}
          </Toolbar>
          {network !== undefined && (
            <View className="flex-row items-center gap-2 px-5 pt-3">
              <Text footnote className="text-muted">
                {t("On {{chain}}", { chain: names.get(network) })}
              </Text>
              <TextButton
                footnote
                onPress={() => {
                  setNetwork(undefined);
                }}
              >
                {t("Remove")}
              </TextButton>
            </View>
          )}
          {tab === "collateral" && !query && (
            <View className="mt-5 mb-1 flex-row gap-10 px-5">
              <Figure label={t("Backing")} value={usd(Number(collateralUSD) / 1e18, language)} />
              <Figure label={t("You owe")} value={usd(owed, language)} />
              <Figure
                label={t("Available limit")}
                value={usd(limit, language)}
                info={t("What the credit limit is")}
                onInfo={() => {
                  explain("credit");
                }}
              />
            </View>
          )}
          {(loading || visible.length > 0) && (
            <AssetTableHeader<Sort>
              sort={sort}
              onSort={setSort}
              labels={[
                { key: "name", label: t("Asset") },
                { key: "change", label: t("Price") },
                { key: "yield", label: t("Earns") },
                { key: "value", label: t("Value") },
              ]}
            />
          )}
          {rows}
          {market}
        </Split>
        <SelectSheet
          open={sortOpen}
          title={t("Network")}
          value={network === undefined ? "" : String(network)}
          options={[
            { label: t("All", { context: "network" }), value: "" },
            ...[...names].map(([id, name]) => ({
              icon: <ChainLogo chainId={id} size={28} />,
              label: name,
              value: String(id),
            })),
          ]}
          onChange={(value) => {
            setNetwork(value ? Number(value) : undefined);
          }}
          onClose={() => {
            setSortOpen(false);
          }}
        />
        {sheets}
      </Page>
    );
  }
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Your money")}
        onBack={() => {
          back(() => {
            router.dismissTo("/(main)/(tabs)");
          });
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
          {balance}
          {segments}
          <View className="-mt-1 flex-row gap-2">
            {field}
            {tab !== "collateral" && (
              <Button
                variant="secondary"
                className="px-4.5"
                aria-label={t("Explore crypto and stocks")}
                onPress={() => {
                  router.navigate({ pathname: "/explore", params: tab === "stocks" ? { filter: "stocks" } : {} });
                }}
              >
                <Button.Label>{t("Explore")}</Button.Label>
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
            <Term label={t("You owe")} sensitive value={usd(owed, language)} />
            <Term
              label={t("Available limit")}
              info={t("What the credit limit is")}
              onInfo={() => {
                explain("credit");
              }}
              sensitive
              value={usd(limit, language)}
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
        <View className="pt-3">{rows}</View>
        {market}
        {legal}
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
      {sheets}
    </SafeView>
  );
}

function symbolOf(market: string) {
  return market.slice(3) === "WETH" ? "ETH" : market.slice(3);
}

function Figure({ info, label, onInfo, value }: { info?: string; label: string; onInfo?: () => void; value: string }) {
  return (
    <View>
      <View className="min-h-8 flex-row items-center gap-1.5">
        <Text footnote className="text-muted">
          {label}
        </Text>
        {onInfo && (
          <Pressable role="button" aria-label={info} hitSlop={12} className="active:opacity-70" onPress={onInfo}>
            <Info size={16} className="text-subtle" />
          </Pressable>
        )}
      </View>
      <Text headline emphasized sensitive className="tabular-nums">
        {value}
      </Text>
    </View>
  );
}

function selection(key?: string) {
  const [chainId, address = "", market = ""] = key?.split(":") ?? [];
  if (!key || !isAddress(address)) return;
  return {
    address: parse(Address, address),
    chainId: Number(chainId),
    key,
    market: isAddress(market) ? parse(Address, market) : undefined,
  };
}

export type Sort = "change" | "name" | "value" | "yield";
