import React, { useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { FlashList } from "@shopify/flash-list";

import chain from "@exactly/common/generated/chain";

import { ChartNoAxesCombined } from "../../generated/icons/chart-no-axes-combined";
import { Check } from "../../generated/icons/check";
import { Ellipsis } from "../../generated/icons/ellipsis";
import { ShieldCheck } from "../../generated/icons/shield-check";
import { isStock } from "../../utils/lifi";
import usd from "../../utils/usd";
import useAllowlists from "../../utils/use-allowlists";
import useDeposits from "../../utils/use-deposits";
import useMarkets from "../../utils/use-markets";
import usePortfolio, { valueOf, type PortfolioAsset } from "../../utils/use-portfolio";
import AssetLogo from "../shared/asset-logo";
import ChainLogo from "../shared/chain-logo";
import Chip from "../shared/chip";
import ModalSheet, { Inset, ScrollView } from "../shared/modal-sheet";
import { NetworkFilterSheet } from "../shared/network-filter";
import Row from "../shared/row";
import SafeView from "../shared/safe-view";
import SearchInput from "../shared/search-input";
import SheetHeader from "../shared/sheet-header";
import Skeleton from "../shared/skeleton";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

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
  const held = matchingAsset ? valueOf(matchingAsset) : 0;
  return (
    <Row
      aria-selected={isSelected}
      leading={
        <AssetLogo
          recycling
          symbol={token.symbol}
          uri={token.logoURI}
          chainId={token.chainId}
          width={40}
          height={40}
          network
        />
      }
      title={token.name}
      subtitle={token.symbol}
      sensitive={false}
      value={held > 0 ? usd(held, language) : undefined}
      trailing={isSelected ? <Check size={20} className="text-link" /> : null}
      onPress={onPress}
    />
  );
}

function TokenSkeletonItem() {
  return (
    <View className="min-h-15 flex-row items-center gap-3 px-5">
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
  const [selection, setSelection] = useState<"collateral" | "stocks" | number>();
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
  const hasCollateral = useMemo(
    () => new Set(tokens.map(({ address, chainId }) => marketAssets.has(`${chainId}:${address}`))).size > 1,
    [marketAssets, tokens],
  );
  const filter = (
    selection === "stocks"
      ? hasStocks
      : selection === "collateral"
        ? hasCollateral
        : networks.some(({ id }) => id === selection)
  )
    ? selection
    : undefined;

  const pills = useMemo(
    () => [...networks.slice(0, 10), ...networks.slice(10).filter(({ id }) => id === filter)],
    [filter, networks],
  );

  const chips = useMemo(
    () => [...(hasStocks ? ["stocks" as const] : []), ...(hasCollateral ? ["collateral" as const] : []), ...pills],
    [hasCollateral, hasStocks, pills],
  );

  const deferred = useDeferredValue(searchQuery);
  const filteredTokens = useMemo(() => {
    const query = deferred.toLowerCase().trim();
    const matchesQuery = (...fields: (string | undefined)[]) =>
      !query || fields.some((field) => field?.toLowerCase().includes(query));
    return tokens.flatMap<{ asset?: PortfolioAsset; external?: boolean; token: Token }>((token) => {
      if (filter === "stocks" && !isStock(allowlists, token)) return [];
      if (typeof filter === "number" && (token.chainId as number) !== filter) return [];
      const key = `${token.chainId}:${token.address}`;
      if (filter === "collateral" && !marketAssets.has(key)) return [];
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
  }, [deferred, tokens, allowlists, filter, withBalanceOnly, holdings, marketAssets, isExternal]);

  const items = useMemo(() => {
    if (withBalanceOnly) return filteredTokens;
    const groups = { held: [], crypto: [], stocks: [] } as Record<"crypto" | "held" | "stocks", typeof filteredTokens>;
    for (const item of filteredTokens) {
      groups[
        item.asset && valueOf(item.asset) > 0 ? "held" : isStock(allowlists, item.token) ? "stocks" : "crypto"
      ].push(item);
    }
    return [
      { title: t("You have"), tokens: groups.held },
      { title: t("Crypto"), tokens: groups.crypto },
      { title: t("Stocks"), tokens: groups.stocks },
    ].flatMap(({ title: heading, tokens: group }) => (group.length > 0 ? [heading, ...group] : []));
  }, [allowlists, filteredTokens, t, withBalanceOnly]);

  function close() {
    setSearchQuery("");
    onClose();
  }

  return (
    <>
      <ModalSheet open={open} onClose={close} heightPercent={100} scrollsUnderInset>
        <SafeView className="pt-0 size-full">
          <View className="size-full flex-1 gap-4">
            <SheetHeader title={title ?? t("Select token")} onClose={close} />
            <SearchInput
              className="-mt-3 mx-5"
              aria-label={t("Name, symbol or address")}
              placeholder={t("Name, symbol or address")}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {chips.length > 0 && (
              <View className="shrink-0">
                <ScrollView
                  horizontal
                  className="grow-0 shrink-0"
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <View className="flex-row gap-2 items-center px-5">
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
                      ) : item === "collateral" ? (
                        <Chip
                          key={item}
                          icon={<ShieldCheck size={16} className="text-foreground" />}
                          label={t("Collateral")}
                          selected={filter === "collateral"}
                          onPress={() => {
                            setSelection(filter === "collateral" ? undefined : "collateral");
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
            <View className="flex-1">
              {isLoading ? (
                <SkeletonItems />
              ) : (
                <FlashList
                  data={items}
                  maintainVisibleContentPosition={{ disabled: true }}
                  getItemType={(item) => (typeof item === "string" ? "heading" : "token")}
                  renderItem={({ item }) =>
                    typeof item === "string" ? (
                      <Text headline emphasized role="heading" className="px-5 pt-4 pb-2">
                        {item}
                      </Text>
                    ) : (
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
                    )
                  }
                  keyExtractor={(item) =>
                    typeof item === "string" ? item : `${item.token.chainId}:${item.token.address}:${item.external}`
                  }
                  showsVerticalScrollIndicator={false}
                  keyboardDismissMode="on-drag"
                  keyboardShouldPersistTaps="handled"
                  ListFooterComponent={<Inset offset={12} />}
                  ListEmptyComponent={() => (
                    <View className="p-8 items-center">
                      <Text subHeadline className="text-muted">
                        {searchQuery ? t("No tokens found") : t("No tokens available")}
                      </Text>
                      {!!searchQuery && (
                        <TextButton
                          footnote
                          onPress={() => {
                            setSearchQuery("");
                          }}
                        >
                          {t("Clear search")}
                        </TextButton>
                      )}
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
