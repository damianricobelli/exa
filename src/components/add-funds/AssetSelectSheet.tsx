import React, { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { formatUnits } from "viem";

import { Check } from "../../generated/icons/Check";
import { ChevronDown } from "../../generated/icons/ChevronDown";
import { Network } from "../../generated/icons/Network";
import { Search } from "../../generated/icons/Search";
import { X } from "../../generated/icons/X";
import cn from "../../utils/cn";
import AssetLogo from "../shared/AssetLogo";
import ChainLogo from "../shared/ChainLogo";
import IconButton from "../shared/IconButton";
import ModalSheet, { Inset, ScrollView } from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import SearchInput from "../shared/SearchInput";
import Text from "../shared/Text";

import type { Chain, Token } from "@lifi/sdk";

export default function AssetSelectSheet({
  open,
  groups,
  selected,
  onSelect,
  onClose,
  hideBalances = false,
  label,
}: {
  groups: {
    assets: { balance: bigint; token: Token; usdValue: number }[];
    chain: Pick<Chain, "id" | "logoURI" | "name">;
    note?: string;
  }[];
  hideBalances?: boolean;
  label?: string;
  onClose: () => void;
  onSelect: (chainId: number, token: Token) => void;
  open: boolean;
  selected?: { address: string; chain: number };
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [chainFilter, setChainFilter] = useState<number>();
  const [filterOpen, setFilterOpen] = useState(false);
  const displayLabel = label ?? t("Select asset");

  const filteredGroups = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const activeChain = groups.some((group) => group.chain.id === chainFilter) ? chainFilter : undefined;
    return groups
      .filter((group) => activeChain === undefined || group.chain.id === activeChain)
      .map((group) => {
        if (!normalizedQuery) return group;
        const assets = group.assets.filter(({ token }) => {
          const symbol = token.symbol.toLowerCase();
          const name = token.name.toLowerCase();
          const address = token.address.toLowerCase();
          return (
            symbol.includes(normalizedQuery) || name.includes(normalizedQuery) || address.includes(normalizedQuery)
          );
        });
        return { ...group, assets };
      })
      .filter((group) => group.assets.length > 0);
  }, [groups, searchQuery, chainFilter]);

  const handleClose = useCallback(() => {
    setSearchQuery("");
    setChainFilter(undefined);
    setFilterOpen(false);
    onClose();
  }, [onClose]);

  return (
    <ModalSheet open={open} onClose={handleClose} heightPercent={100} scrollsUnderInset>
      <SafeView className="pt-0 size-full">
        <View className="p-4 pt-8 pb-0 flex-1 gap-5">
          <View className="flex-row items-center justify-center">
            <Text className="text-[15px] font-semibold text-center px-8">{displayLabel}</Text>
            <IconButton className="absolute right-0" icon={X} aria-label={t("Close")} onPress={handleClose} />
          </View>
          <View className="relative z-10">
            <View className="flex-row w-full rounded-xl bg-surface overflow-hidden items-center">
              <View className="flex-row items-center gap-1 flex-1 px-2">
                <Search size={18} className="text-muted" />
                <SearchInput
                  placeholder={t("Search tokens")}
                  value={searchQuery}
                  onChangeText={setSearchQuery}

                  className="flex-1 border-0 border-transparent focus:border-transparent focus-visible:border-transparent focus:bg-transparent p-0 min-h-11 text-foreground"
                />
              </View>
              {groups.length > 1 && (
                <Pressable role="button" aria-label={t("Filter by network")} onPress={() => setFilterOpen(!filterOpen)}>
                  <View className="flex-row items-center gap-1 px-2">
                    {chainFilter === undefined ? (
                      <Network size={20} className="text-muted" />
                    ) : (
                      <ChainLogo chainId={chainFilter} size={20} />
                    )}
                    <ChevronDown size={16} className="text-muted" />
                  </View>
                </Pressable>
              )}
            </View>
            {filterOpen && (
              <View className="absolute top-full mt-1 bg-surface rounded-xl overflow-hidden inset-x-0">
                <ScrollView className="max-h-90" showsVerticalScrollIndicator={false}>
                  <FilterRow
                    active={chainFilter === undefined}
                    icon={<Network size={24} className="text-foreground" />}
                    label={t("All networks")}
                    onPress={() => {
                      setChainFilter(undefined);
                      setFilterOpen(false);
                    }}
                  />
                  {groups.map((group) => (
                    <FilterRow
                      key={group.chain.id}
                      active={chainFilter === group.chain.id}
                      icon={<ChainLogo chainId={group.chain.id} size={24} />}
                      label={group.chain.name}
                      onPress={() => {
                        setChainFilter(group.chain.id);
                        setFilterOpen(false);
                      }}
                    />
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
          <ScrollView
            className="flex-1"
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
          >
            <View className="gap-4">
              {filteredGroups.map((group) => (
                <View key={group.chain.id} className="gap-4">
                  <View className="gap-0.5 px-2">
                    <Text footnote className="text-subtle">
                      {group.chain.name}
                    </Text>
                    {!!group.note && (
                      <Text footnote className="text-muted">
                        {group.note}
                      </Text>
                    )}
                  </View>
                  <View className="gap-2">
                    {group.assets.map(({ token, balance, usdValue }) => {
                      const isSelected = selected?.chain === group.chain.id && selected.address === token.address;
                      return (
                        <Pressable
                          key={`${group.chain.id}:${token.address}`}
                          onPress={() => {
                            onSelect(group.chain.id, token);
                            handleClose();
                          }}
                        >
                          <View
                            className={cn(
                              "flex-row p-3 items-center justify-between rounded-xl gap-3",
                              isSelected ? "bg-accent-soft" : "bg-transparent",
                            )}
                          >
                            <View className="flex-row gap-3 items-center flex-1">
                              <AssetLogo symbol={token.symbol} uri={token.logoURI} width={36} height={36} />
                              <View className="flex-1">
                                <Text emphasized subHeadline>
                                  {token.symbol}
                                </Text>
                                <Text footnote className="text-muted" numberOfLines={1}>
                                  {token.name}
                                </Text>
                              </View>
                            </View>
                            {!hideBalances && (
                              <View className="items-end gap-0.5">
                                <Text callout>
                                  {`$${usdValue.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                                </Text>
                                <Text footnote className="text-muted">
                                  {`${Number(formatUnits(balance, token.decimals)).toLocaleString(language, {
                                    minimumFractionDigits: 0,
                                    maximumFractionDigits: Math.min(
                                      8,
                                      Math.max(
                                        0,
                                        token.decimals - Math.ceil(Math.log10(Math.max(1, Number(balance) / 1e18))),
                                      ),
                                    ),
                                    useGrouping: false,
                                  })} ${token.symbol}`}
                                </Text>
                              </View>
                            )}
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
              {filteredGroups.length === 0 && (
                <View className="items-center py-12">
                  <Text footnote className="text-muted">
                    {searchQuery || chainFilter !== undefined
                      ? t("No assets match your filters.")
                      : t("No assets with balance available to bridge.")}
                  </Text>
                </View>
              )}
            </View>
            <Inset offset={12} />
          </ScrollView>
        </View>
      </SafeView>
    </ModalSheet>
  );
}

function FilterRow({
  active,
  icon,
  label,
  onPress,
}: {
  active: boolean;
  icon: React.ReactElement;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable role="button" aria-label={label} onPress={onPress}>
      <View className={cn("flex-row p-3 items-center gap-3", active ? "bg-accent-soft" : "bg-transparent")}>
        {icon}
        <Text emphasized subHeadline className="flex-1">
          {label}
        </Text>
        {active && <Check size={16} className="text-link" />}
      </View>
    </Pressable>
  );
}
