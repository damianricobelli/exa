import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";

import { FlashList } from "@shopify/flash-list";
import { useQuery } from "@tanstack/react-query";

import chain, { factoryChains } from "@exactly/common/generated/chain";

import { Search } from "../../generated/icons/Search";
import { allowTokens, isSendable, isStock, lifiTokensOptions, restrictedCountries } from "../../utils/lifi";
import reportError from "../../utils/reportError";
import searchText from "../../utils/searchText";
import usd from "../../utils/usd";
import useAllowlists from "../../utils/useAllowlists";
import useInsets from "../../utils/useInsets";
import useMarkets from "../../utils/useMarkets";
import AssetLogo from "../shared/AssetLogo";
import EmptyState from "../shared/EmptyState";
import Header from "../shared/Header";
import { Trend } from "../shared/PriceChart";
import Row from "../shared/Row";
import RowSkeleton from "../shared/RowSkeleton";
import SafeView from "../shared/SafeView";
import SearchInput from "../shared/SearchInput";
import Segments from "../shared/Segments";
import Text from "../shared/Text";
import TextButton from "../shared/TextButton";

export default function Explore() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const insets = useInsets();
  const { filter } = useLocalSearchParams();
  const [search, setSearch] = useState("");
  const { data: tokens, isPending } = useQuery(lifiTokensOptions);
  const { data: country } = useQuery<string>({ queryKey: ["user", "country"] });
  const { markets } = useMarkets();
  const allowlists = useAllowlists();
  const restricted = restrictedCountries.has(country ?? "");
  const segment = filter === "stocks" && !restricted ? "stocks" : "crypto";
  const query = searchText(search);
  const home = allowTokens(tokens ?? [], allowlists[chain.id], markets);
  const listed = [
    ...(home.length > 0 ? home : (tokens ?? []).filter(({ chainId }) => (chainId as number) === chain.id)),
    ...(tokens ?? []).filter(
      ({ address, chainId }) =>
        (chainId as number) !== chain.id &&
        factoryChains.has(chainId as number) &&
        isSendable(allowlists[chainId], address),
    ),
  ].filter(
    (token) =>
      isStock(allowlists, token) === (segment === "stocks") &&
      searchText(token.name, token.symbol, token.address).includes(query),
  );
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Explore")}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/portfolio");
        }}
      />
      <View className="gap-3 px-5 pt-4">
        {!restricted && (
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
        )}
        <SearchInput
          aria-label={segment === "stocks" ? t("Company or symbol") : t("Name, symbol or address")}
          placeholder={segment === "stocks" ? t("Company or symbol") : t("Name, symbol or address")}
          value={search}
          onChangeText={setSearch}
        />
      </View>
      <FlashList
        data={listed}
        keyExtractor={({ address, chainId }) => `${chainId}:${address}`}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        ListHeaderComponent={
          <Text headline emphasized role="heading" className="px-5 pt-6 pb-2">
            {query ? t("Results") : segment === "stocks" ? t("All stocks") : t("All crypto")}
          </Text>
        }
        ListEmptyComponent={
          isPending ? (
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
          )
        }
        renderItem={({ item: { address, chainId, logoURI, name, priceUSD, symbol } }) => (
          <Row
            leading={
              <AssetLogo recycling network chainId={chainId} symbol={symbol} uri={logoURI} width={40} height={40} />
            }
            title={symbol === "USDC" ? t("Dollars (USDC)") : name.charAt(0).toUpperCase() + name.slice(1)}
            subtitle={symbol}
            value={usd(Number(priceUSD), language)}
            detail={symbol === "USDC" ? undefined : <Trend chainId={chainId} address={address} symbol={symbol} />}
            trailing={null}
            onPress={() => {
              selectionAsync().catch(reportError);
              router.push({ pathname: "/asset", params: { address, chainId: String(chainId) } });
            }}
          />
        )}
      />
    </SafeView>
  );
}
