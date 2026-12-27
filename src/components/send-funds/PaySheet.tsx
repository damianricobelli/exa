import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import chain, { alchemyChains } from "@exactly/common/generated/chain";
import { withdrawLimit } from "@exactly/lib";

import { Search } from "../../generated/icons/Search";
import { lifiChainsOptions } from "../../utils/lifi";
import { useNetworkMarkets } from "../../utils/useDeposits";
import AssetLogo from "../shared/AssetLogo";
import ChainLogo from "../shared/ChainLogo";
import Chip from "../shared/Chip";
import ModalSheet, { Inset, ScrollView } from "../shared/ModalSheet";
import SearchInput from "../shared/SearchInput";
import Text from "../shared/Text";

import type { PortfolioAsset } from "../../utils/usePortfolio";

export default function PaySheet({
  open,
  onClose,
  onSelect,
  assets,
}: {
  assets: PortfolioAsset[];
  onClose: () => void;
  onSelect: (address: string, chainId: number) => void;
  open: boolean;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [query, setQuery] = useState("");
  const [network, setNetwork] = useState<number>();
  const { markets } = useNetworkMarkets();
  const { data: chains } = useQuery(lifiChainsOptions);
  const networks = useMemo(() => {
    const ids = [
      ...new Set(assets.flatMap((asset) => (asset.type === "external" || asset.usdValue > 0 ? [asset.chainId] : []))),
    ];
    return ids
      .map((id) => ({
        id,
        name: chains?.find((item) => item.id === id)?.name ?? alchemyChains.get(id)?.name ?? chain.name,
      }))
      .sort((a, b) => {
        if (a.id === chain.id) return -1;
        if (b.id === chain.id) return 1;
        return a.name.localeCompare(b.name);
      });
  }, [assets, chains]);
  const groups = useMemo(() => {
    const search = query.trim().toLowerCase();
    const matches = assets.filter(
      (asset) =>
        (asset.type === "external" || asset.usdValue > 0) &&
        (!search || asset.symbol.toLowerCase().includes(search)) &&
        (network === undefined || asset.chainId === network),
    );
    const ids = [...new Set(matches.map(({ chainId }) => chainId))].sort((a, b) => {
      if (a === chain.id) return -1;
      if (b === chain.id) return 1;
      return a - b;
    });
    return ids.map((id) => ({
      id,
      assets: matches.filter(({ chainId }) => chainId === id),
    }));
  }, [assets, query, network]);
  function close() {
    setQuery("");
    setNetwork(undefined);
    onClose();
  }
  return (
    <ModalSheet open={open} onClose={close} scrollsUnderInset>
      <View className="gap-5 bg-background pt-10 px-4">
        <Text emphasized subHeadline className="text-center">
          {t("Pay with")}
        </Text>
        <View className="flex-row items-center gap-1 pl-3 border border-border rounded-xl overflow-hidden">
          <Search size={20} className="text-subtle" />
          <SearchInput
            className="flex-1 border-0"
            placeholder={t("Search assets")}

            value={query}
            onChangeText={setQuery}
          />
        </View>
        {networks.length > 1 && (
          <ScrollView
            horizontal
            className="grow-0 shrink-0"
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View className="flex-row gap-2 items-center">
              {networks.map((item) => (
                <Chip
                  key={item.id}
                  icon={<ChainLogo chainId={item.id} size={16} />}
                  label={item.name}
                  selected={network === item.id}
                  onPress={() => {
                    setNetwork(network === item.id ? undefined : item.id);
                  }}
                />
              ))}
            </View>
          </ScrollView>
        )}
        <ScrollView
          className="max-h-100"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View className="gap-8">
            {groups.map((group) => (
              <View key={group.id} className="gap-6">
                {groups.length > 1 && (
                  <Text subHeadline className="text-subtle">
                    {chains?.find((item) => item.id === group.id)?.name ??
                      alchemyChains.get(group.id)?.name ??
                      chain.name}
                  </Text>
                )}
                {group.assets.map((asset) => {
                  const payMarkets = markets.get(group.id);
                  const available =
                    asset.type === "external"
                      ? (asset.amount ?? 0n)
                      : payMarkets
                        ? withdrawLimit(payMarkets, asset.market)
                        : 0n;
                  const usdPrice = asset.type === "external" ? Number(asset.priceUSD) : Number(asset.usdPrice) / 1e18;
                  const name =
                    asset.type === "external"
                      ? asset.name
                      : asset.assetName === "Wrapped Ether"
                        ? "Ether"
                        : asset.assetName;
                  const balance = (Number(available) / 10 ** asset.decimals).toLocaleString(language, {
                    maximumFractionDigits: Math.min(
                      8,
                      Math.max(0, asset.decimals - Math.ceil(Math.log10(Math.max(1, usdPrice)))),
                    ),
                  });
                  return (
                    <Pressable
                      key={`${asset.chainId}:${asset.type === "external" ? asset.address : asset.market}`}
                      className="flex-row gap-2 items-center active:opacity-70"
                      role="button"
                      aria-label={t("{{symbol}}, {{balance}} available", { symbol: asset.symbol, balance })}
                      onPress={() => {
                        onSelect(asset.type === "external" ? asset.address : asset.market, group.id);
                        close();
                      }}
                    >
                      <AssetLogo
                        uri={asset.type === "external" ? asset.logoURI : undefined}
                        symbol={asset.symbol}
                        width={40}
                        height={40}
                        chainId={group.id}
                        network
                      />
                      <View className="gap-1 flex-1">
                        <Text emphasized callout numberOfLines={1}>
                          {asset.symbol}
                        </Text>
                        <Text footnote className="text-muted" numberOfLines={1}>
                          {name}
                        </Text>
                      </View>
                      <View className="gap-1 items-end">
                        <Text emphasized callout>
                          {`$${asset.usdValue.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                        </Text>
                        <Text caption className="text-muted">
                          {balance}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}
            {groups.length === 0 && (
              <Text className="text-center text-muted" footnote>
                {t("No available assets.")}
              </Text>
            )}
          </View>
          <Inset />
        </ScrollView>
      </View>
    </ModalSheet>
  );
}
