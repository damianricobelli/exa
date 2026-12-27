import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { FlashList } from "@shopify/flash-list";

import TokenRow from "./TokenRow";
import { Search } from "../../generated/icons/Search";
import searchText from "../../utils/searchText";
import useInsets from "../../utils/useInsets";
import useTradable from "../../utils/useTradable";
import EmptyState from "../shared/EmptyState";
import Header from "../shared/Header";
import RowSkeleton from "../shared/RowSkeleton";
import SafeView from "../shared/SafeView";
import SearchInput from "../shared/SearchInput";
import Segments from "../shared/Segments";
import Text from "../shared/Text";
import TextButton from "../shared/TextButton";

export default function Explore() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useInsets();
  const { filter } = useLocalSearchParams();
  const [search, setSearch] = useState("");
  const { crypto, isPending, restricted, stocks } = useTradable();
  const segment = filter === "stocks" && !restricted ? "stocks" : "crypto";
  const query = searchText(search);
  const listed = (segment === "stocks" ? stocks : crypto).filter(({ address, name, symbol }) =>
    searchText(name, symbol, address).includes(query),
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
        renderItem={({ item }) => <TokenRow token={item} />}
      />
    </SafeView>
  );
}
