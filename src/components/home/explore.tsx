import React, { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { FlashList } from "@shopify/flash-list";
import { parse } from "valibot";

import { Address } from "@exactly/common/validation";

import TokenRow from "./token-row";
import { Search } from "../../generated/icons/search";
import searchText from "../../utils/search-text";
import usd from "../../utils/usd";
import useBack from "../../utils/use-back";
import { useNetworkMarkets } from "../../utils/use-deposits";
import useDesktop from "../../utils/use-desktop";
import useInsets from "../../utils/use-insets";
import useMovers from "../../utils/use-movers";
import usePortfolio, { valueOf } from "../../utils/use-portfolio";
import useTradable from "../../utils/use-tradable";
import { AssetDetail } from "../asset/asset";
import AssetTableHeader from "../desktop/asset-table";
import Page from "../desktop/page";
import Pane from "../desktop/pane";
import Split, { Sticky } from "../desktop/split";
import Toolbar from "../desktop/toolbar";
import EmptyState from "../shared/empty-state";
import Header from "../shared/header";
import RowSkeleton from "../shared/row-skeleton";
import SafeView from "../shared/safe-view";
import SearchInput from "../shared/search-input";
import Segments from "../shared/segments";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

export default function Explore() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const desktop = useDesktop();
  const split = useDesktop("split");
  const { allAssets } = usePortfolio();
  const { markets, rates } = useNetworkMarkets();
  const [count, setCount] = useState(page);
  const router = useRouter();
  const back = useBack();
  const insets = useInsets();
  const { filter, selected } = useLocalSearchParams();
  const [search, setSearch] = useState("");
  const { crypto, isPending, restricted, stocks } = useTradable();
  const segment = filter === "stocks" && !restricted ? "stocks" : "crypto";
  const query = searchText(useDeferredValue(search));
  const listed = (segment === "stocks" ? stocks : crypto).filter(({ address, name, symbol }) =>
    searchText(name, symbol, address).includes(query),
  );
  function goBack() {
    back(() => {
      router.replace("/portfolio");
    });
  }
  const segments = !restricted && (
    <Segments
      items={[
        { key: "crypto", label: t("Crypto") },
        { key: "stocks", label: t("Stocks") },
      ]}
      value={segment}
      onChange={(value) => {
        router.setParams({ filter: value === "stocks" ? "stocks" : undefined });
      }}
    />
  );
  const field = (
    <SearchInput
      compact={desktop}
      className={desktop ? "flex-1" : undefined}
      aria-label={segment === "stocks" ? t("Company or symbol") : t("Name, symbol or address")}
      placeholder={segment === "stocks" ? t("Company or symbol") : t("Name, symbol or address")}
      value={search}
      onChangeText={setSearch}
    />
  );
  const title = query ? t("Results") : segment === "stocks" ? t("All stocks") : t("All crypto");
  const { isPending: moving, movers } = useMovers(segment);
  const featured = !query && (moving || movers.length > 0);
  const nothing = isPending ? (
    <>
      {Array.from({ length: 6 }, (_, index) => (
        <RowSkeleton key={index} />
      ))}
    </>
  ) : (
    <EmptyState
      icon={Search}
      title={t("No results")}
      description={query ? t("Try the symbol, like ETH or AAPL.") : undefined}
    >
      {!!query && (
        <TextButton
          footnote
          onPress={() => {
            setSearch("");
          }}
        >
          {t("Clear search")}
        </TextButton>
      )}
    </EmptyState>
  );
  if (desktop) {
    const token = listed.find((item) => key(item) === selected) ?? listed[0];
    const row = (item: (typeof listed)[number]) => {
      const held = allAssets
        .filter(
          (asset) =>
            asset.chainId === (item.chainId as number) &&
            (asset.type === "external" ? asset.address : asset.asset).toLowerCase() === item.address.toLowerCase(),
        )
        .reduce((sum, asset) => sum + valueOf(asset), 0);
      const lending = markets
        .get(item.chainId)
        ?.find(({ asset }) => asset.toLowerCase() === item.address.toLowerCase());
      const rate = lending && rates.get(item.chainId)?.find(({ market }) => market === lending.market)?.rate;
      return (
        <TokenRow
          key={key(item)}
          columns
          token={item}
          rate={
            rate
              ? (Number(rate) / 1e18).toLocaleString(language, {
                  style: "percent",
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })
              : undefined
          }
          value={held > 0 ? usd(held, language) : undefined}
          selected={split && key(item) === (token && key(token))}
          onSelect={
            split
              ? () => {
                  router.setParams({ selected: key(item) });
                }
              : undefined
          }
        />
      );
    };
    return (
      <Page
        title={t("Explore")}
        onBack={goBack}
        onEndReached={() => {
          setCount((current) => (current < listed.length ? current + page : current));
        }}
      >
        <Split
          aside={
            split &&
            !!token && (
              <Sticky>
                <Pane>
                  <AssetDetail key={key(token)} pane address={parse(Address, token.address)} chainId={token.chainId} />
                </Pane>
              </Sticky>
            )
          }
        >
          <Toolbar trailing={field}>{segments}</Toolbar>
          {(isPending || listed.length > 0) && (
            <AssetTableHeader
              labels={[t("Asset"), t("Price"), segment === "crypto" ? t("Earns") : "", t("You have")].map((label) => ({
                label,
              }))}
            />
          )}
          {featured && (
            <>
              <TableTitle>{t("Biggest moves today")}</TableTitle>
              {moving ? skeletons : movers.map((item) => row(item))}
              <TableTitle>{title}</TableTitle>
            </>
          )}
          {listed.slice(0, count).map((item) => row(item))}
          {listed.length === 0 && nothing}
        </Split>
      </Page>
    );
  }
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header title={t("Explore")} onBack={goBack} />
      <View className="gap-3 px-5 pt-4">
        {segments}
        {field}
      </View>
      <FlashList
        data={listed}
        keyExtractor={key}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        ListHeaderComponent={
          <>
            {featured && (
              <>
                <Text headline emphasized role="heading" className="px-5 pt-6 pb-2">
                  {t("Biggest moves today")}
                </Text>
                {moving ? skeletons : movers.map((item) => <TokenRow key={key(item)} token={item} />)}
              </>
            )}
            <Text headline emphasized role="heading" className="px-5 pt-6 pb-2">
              {title}
            </Text>
          </>
        }
        ListEmptyComponent={nothing}
        renderItem={({ item }) => <TokenRow token={item} />}
      />
    </SafeView>
  );
}

function TableTitle({ children }: { children: string }) {
  return (
    <Text headline emphasized role="heading" className="px-8 pt-4 pb-1">
      {children}
    </Text>
  );
}

function key({ address, chainId }: { address: string; chainId: number }) {
  return `${chainId}:${address}`;
}

const page = 40;
const skeletons = Array.from({ length: 3 }, (_, index) => <RowSkeleton key={index} />);
