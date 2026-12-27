import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { parse } from "valibot";

import { Address } from "@exactly/common/validation";
import { withdrawLimit } from "@exactly/lib";

import AssetLogo from "./AssetLogo";
import Skeleton from "./Skeleton";
import usePortfolio from "../../utils/usePortfolio";
import Text from "../shared/Text";
import cn from "../../utils/cn";

export default function AssetSelector({
  chainId,
  onSubmit,
  sortBy = "usdValue",
}: {
  chainId?: number;
  onSubmit: (market: Address, isExternalAsset: boolean) => void;
  sortBy?: "usdcFirst" | "usdValue";
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [selectedMarket, setSelectedMarket] = useState<Address | undefined>();
  const { assets, markets, isPending, isBalancesPending } = usePortfolio({ chainId, sortBy });

  if (assets.length === 0) {
    if (isPending || isBalancesPending || !markets) {
      return (
        <View className="p-2">
          <AssetSkeleton />
        </View>
      );
    }
    return (
      <Text className="text-center text-muted" emphasized footnote>
        {t("No available assets.")}
      </Text>
    );
  }

  return (
    <View role="radiogroup">
      {assets.map((asset) => {
        const availableBalance =
          asset.type === "external"
            ? Number(asset.amount ?? 0n) / 10 ** asset.decimals
            : Number(markets ? withdrawLimit(markets, asset.market) : 0n) / 10 ** asset.decimals;

        const usdPrice = asset.type === "external" ? Number(asset.priceUSD) : Number(asset.usdPrice) / 1e18;
        const balance = availableBalance.toLocaleString(language, {
          minimumFractionDigits: 0,
          maximumFractionDigits: Math.min(
            8,
            Math.max(0, asset.decimals - Math.ceil(Math.log10(Math.max(1, usdPrice)))),
          ),
        });

        const symbol = asset.symbol;
        const name =
          asset.type === "external" ? asset.name : asset.assetName === "Wrapped Ether" ? "Ether" : asset.assetName;
        const address = parse(Address, asset.type === "external" ? asset.address : asset.market);
        const isSelected = selectedMarket === address;
        return (
          <Pressable
            key={address}
            role="radio"
            aria-checked={isSelected}
            aria-label={t("{{symbol}}, {{balance}} available", { symbol, balance })}
            className={cn(
              "min-h-15 flex-row items-center justify-between rounded-2xl px-4 py-2 active:bg-surface",
              isSelected && "bg-accent-soft",
            )}
            onPress={() => {
              setSelectedMarket(address);
              onSubmit(address, asset.type === "external");
            }}
          >
            <View className="flex-row gap-3 items-center max-w-[50%]">
              <AssetLogo chainId={asset.chainId} symbol={symbol} width={32} height={32} />
              <View className="gap-1 items-start shrink">
                <Text className="text-[15px] font-semibold" numberOfLines={1}>
                  {symbol}
                </Text>
                <Text className="text-[12px] text-muted" numberOfLines={1}>
                  {name}
                </Text>
              </View>
            </View>
            <View className="gap-1 flex-1">
              <View className="flex-row items-center justify-end">
                <Text className="text-[15px] font-semibold text-right">
                  {`$${asset.usdValue.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                </Text>
              </View>
              <Text className="text-[12px] text-muted text-right">{`${balance} ${symbol}`}</Text>
            </View>
          </Pressable>
        );
      })}
      {isBalancesPending ? <AssetSkeleton /> : null}
    </View>
  );
}

function AssetSkeleton() {
  return (
    <View className="flex-row items-center w-full">
      <Skeleton height={50} width="100%" />
    </View>
  );
}
