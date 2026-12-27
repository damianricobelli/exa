import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { FlashList } from "@shopify/flash-list";

import chain from "@exactly/common/generated/chain";

import { ChartNoAxesCombined } from "../../generated/icons/ChartNoAxesCombined";
import { Ellipsis } from "../../generated/icons/Ellipsis";
import { Search } from "../../generated/icons/Search";
import { X } from "../../generated/icons/X";
import formatTokenAmount from "../../utils/formatTokenAmount";
import { isStock } from "../../utils/lifi";
import useAllowlists from "../../utils/useAllowlists";
import useDeposits from "../../utils/useDeposits";
import useMarkets from "../../utils/useMarkets";
import usePortfolio, { type PortfolioAsset } from "../../utils/usePortfolio";
import AssetLogo from "../shared/AssetLogo";
import ChainLogo from "../shared/ChainLogo";
import Chip from "../shared/Chip";
import IconButton from "../shared/IconButton";
import ModalSheet, { Inset, ScrollView } from "../shared/ModalSheet";
import NetworkFilter, { NetworkFilterSheet } from "../shared/NetworkFilter";
import SafeView from "../shared/SafeView";
import SearchInput from "../shared/SearchInput";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";
import cn from "../../utils/cn";

import type { Token } from "@lifi/sdk";

function TokenListItem({
  token,
  isSelected,
  onPress,
  language,
  matchingAsset,
}: {
  isSelected: boolean;
  language: string;
  matchingAsset?: PortfolioAsset;
  onPress: () => void;
  token: Token;
}) {
  return (
    <Pressable onPress={onPress}>
      <View
        className={cn(
          "flex-row items-center gap-2 py-3 px-2 rounded-xl",
          isSelected ? "bg-accent-soft" : "bg-transparent",
        )}
      >
        <AssetLogo
          symbol={token.symbol}
          uri={token.logoURI}
          chainId={token.chainId}
          recycling
          width={40}
          height={40}
          network
        />
        <View className="flex-row gap-1 flex-1 justify-between">
          <View className="flex-1">
            <Text emphasized subHeadline className="text-left">
              {token.symbol}
            </Text>
            <Text footnote className="text-muted text-left" numberOfLines={1}>
              {token.name}
            </Text>
          </View>
          <View className="items-end justify-end gap-1">
            <Text emphasized callout className="text-right">
              {formatUSDValue(
                matchingAsset?.type === "protocol"
                  ? Number(
                      (matchingAsset.floatingDepositAssets * matchingAsset.usdPrice) /
                        BigInt(10 ** matchingAsset.decimals),
                    ) / 1e18
                  : (matchingAsset?.usdValue ?? 0),
                language,
              )}
            </Text>
            <Text footnote className="text-muted text-right">
              {matchingAsset
                ? matchingAsset.type === "protocol"
                  ? formatTokenAmount(matchingAsset.floatingDepositAssets, matchingAsset.decimals, language)
                  : formatTokenAmount(matchingAsset.amount ?? 0n, matchingAsset.decimals, language)
                : formatTokenAmount(0n, 0, language)}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function TokenSkeletonItem() {
  return (
    <View className="flex-row items-center gap-2 py-3 px-2">
      <Skeleton radius="round" height={40} width={40} />
      <View className="flex-1 gap-1">
        <Skeleton height={16} width={60} />
        <Skeleton height={12} width={120} />
      </View>
    </View>
  );
}

export default function TokenSelectModal({
  open,
  tokens,
  selected,
  onSelect,
  onClose,
  isLoading = false,
  title,
  withBalanceOnly = false,
  networks = empty,
  onStocks,
}: {
  isLoading?: boolean;
  networks?: { id: number; name: string }[];
  onClose: () => void;
  onSelect: (token: Token, external?: boolean) => void;
  onStocks?: () => void;
  open: boolean;
  selected?: { external: boolean; token: Token };
  title?: string;
  tokens: Token[];
  withBalanceOnly?: boolean;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selection, setSelection] = useState<"stocks" | number>();
  const [picking, setPicking] = useState(false);
  const { data: deposits } = useDeposits();
  const { allAssets, isExternal } = usePortfolio({ deposits });
  const { markets } = useMarkets();
  const allowlists = useAllowlists();
  const {
    t,
    i18n: { language },
  } = useTranslation();

  const holdings = useMemo(() => {
    const map = new Map<string, PortfolioAsset[]>();
    for (const asset of allAssets) {
      const key = `${asset.chainId}:${asset.type === "protocol" ? asset.asset : asset.address}`;
      map.set(key, asset.type === "protocol" ? [asset, ...(map.get(key) ?? [])] : [...(map.get(key) ?? []), asset]);
    }
    return map;
  }, [allAssets]);

  const marketAssets = useMemo(() => new Set((markets ?? []).map(({ asset }) => `${chain.id}:${asset}`)), [markets]);

  const hasStocks = useMemo(
    () => !!onStocks || new Set(tokens.map((token) => isStock(allowlists, token))).size > 1,
    [allowlists, onStocks, tokens],
  );
  const filter = (selection === "stocks" ? hasStocks : networks.some(({ id }) => id === selection))
    ? selection
    : undefined;

  const pills = useMemo(
    () => [...networks.slice(0, 10), ...networks.slice(10).filter(({ id }) => id === filter)],
    [filter, networks],
  );

  const chips = useMemo(() => (hasStocks ? ["stocks" as const, ...pills] : pills), [hasStocks, pills]);

  const filteredTokens = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    const matchesQuery = (...fields: (string | undefined)[]) =>
      !query || fields.some((field) => field?.toLowerCase().includes(query));
    return tokens.flatMap<{ asset?: PortfolioAsset; external?: boolean; token: Token }>((token) => {
      if (filter === "stocks" && !isStock(allowlists, token)) return [];
      if (typeof filter === "number" && (token.chainId as number) !== filter) return [];
      const key = `${token.chainId}:${token.address}`;
      const assets = holdings.get(key) ?? [];
      if (!withBalanceOnly)
        return matchesQuery(token.symbol, token.name, token.address)
          ? [
              {
                token,
                asset: assets.find(({ type }) => (type === "external") === isExternal(token.chainId, token.address)),
              },
            ]
          : [];
      return assets
        .filter((asset) =>
          asset.type === "protocol"
            ? asset.floatingDepositAssets > 0n && matchesQuery(asset.symbol, asset.assetName, asset.asset)
            : (asset.amount ?? 0n) > 0n &&
              (!marketAssets.has(key) || isExternal(asset.chainId, asset.address)) &&
              matchesQuery(asset.symbol, asset.name, asset.address),
        )
        .map((asset) => ({ token, asset, external: asset.type === "external" }));
    });
  }, [searchQuery, tokens, allowlists, filter, withBalanceOnly, holdings, marketAssets, isExternal]);

  function close() {
    setSearchQuery("");
    onClose();
  }

  return (
    <>
      <ModalSheet open={open} onClose={close} heightPercent={100} scrollsUnderInset>
        <SafeView className="pt-0 size-full">
          <View className="pt-8 size-full flex-1 gap-5">
            <View className="flex-row items-center justify-center mx-4">
              <Text className="text-[20px] font-semibold text-center px-8">{title ?? t("Select token")}</Text>
              <IconButton className="absolute right-0" icon={X} aria-label={t("Close")} onPress={close} />
            </View>
            <View className="flex-row items-center gap-1 mx-4 pl-3 border border-border rounded-xl overflow-hidden">
              <Search size={20} className="text-subtle" />
              <SearchInput
                className="flex-1 border-0"
                placeholder={t("Search by token name or address")}

                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {networks.length > 1 && (
                <NetworkFilter
                  chains={networks}
                  value={typeof filter === "number" ? filter : undefined}
                  icon={
                    filter === "stocks" ? (
                      <ChartNoAxesCombined size={18} className="text-accent-soft-foreground" />
                    ) : undefined
                  }
                  onOpenChange={setPicking}
                />
              )}
            </View>
            {chips.length > 0 && (
              <View className="shrink-0">
                <ScrollView
                  horizontal
                  className="grow-0 shrink-0"
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <View className="flex-row gap-2 items-center px-4">
                    {chips.map((item) =>
                      item === "stocks" ? (
                        <Chip
                          key={item}
                          icon={<ChartNoAxesCombined size={16} className="text-foreground" />}
                          label={t("Stocks")}
                          selected={filter === "stocks"}
                          onPress={() => {
                            setSelection(onStocks || filter === "stocks" ? undefined : "stocks");
                            if (!onStocks) return;
                            setSearchQuery("");
                            onStocks();
                          }}
                        />
                      ) : (
                        <Chip
                          key={item.id}
                          icon={<ChainLogo chainId={item.id} size={16} />}
                          label={item.name}
                          selected={filter === item.id}
                          onPress={() => {
                            setSelection(filter === item.id ? undefined : item.id);
                          }}
                        />
                      ),
                    )}
                    {networks.length > 1 && (
                      <Chip
                        icon={<Ellipsis size={16} className="text-foreground" />}
                        label={t("More")}
                        selected={false}
                        onPress={() => {
                          setPicking(true);
                        }}
                      />
                    )}
                  </View>
                </ScrollView>
              </View>
            )}
            <View className="flex-1 px-2">
              {isLoading ? (
                <SkeletonItems />
              ) : (
                <FlashList
                  data={filteredTokens}
                  maintainVisibleContentPosition={{ disabled: true }}
                  renderItem={({ item }) => (
                    <TokenListItem
                      token={item.token}
                      isSelected={
                        selected?.token.address === item.token.address &&
                        selected.token.chainId === item.token.chainId &&
                        (item.external === undefined || item.external === selected.external)
                      }
                      onPress={() => {
                        onSelect(item.token, item.external);
                        setSearchQuery("");
                      }}
                      language={language}
                      matchingAsset={item.asset}
                    />
                  )}
                  keyExtractor={({ token, external }) => `${token.chainId}:${token.address}:${external}`}
                  showsVerticalScrollIndicator={false}
                  keyboardDismissMode="on-drag"
                  keyboardShouldPersistTaps="handled"
                  ListFooterComponent={<Inset offset={12} />}
                  ListEmptyComponent={() => (
                    <View className="p-8 items-center">
                      <Text subHeadline className="text-muted">
                        {searchQuery ? t("No tokens found") : t("No tokens available")}
                      </Text>
                    </View>
                  )}
                />
              )}
            </View>
          </View>
        </SafeView>
      </ModalSheet>
      <NetworkFilterSheet
        chains={networks}
        value={typeof filter === "number" ? filter : undefined}
        open={picking}
        onChange={setSelection}
        onOpenChange={setPicking}
      />
    </>
  );
}

function SkeletonItems() {
  return (
    <View>
      {Array.from({ length: 8 }).map((_, index) => (
        <TokenSkeletonItem key={index} /> // eslint-disable-line @eslint-react/no-array-index-key
      ))}
    </View>
  );
}

const empty: { id: number; name: string }[] = [];

function formatUSDValue(value: number, language: string) {
  return `$${value.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
