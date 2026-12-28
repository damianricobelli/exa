import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { parse } from "valibot";

import { Address } from "@exactly/common/validation";
import { withdrawLimit } from "@exactly/lib";

import AssetLogo from "./asset-logo";
import Row from "./row";
import Skeleton from "./skeleton";
import usd from "../../utils/usd";
import usePortfolio from "../../utils/use-portfolio";
import { assetTitle } from "../home/asset-row";
import Text from "../shared/text";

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
        <View className="-mx-5 py-2">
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
    <View role="radiogroup" className="-mx-5">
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
        const address = parse(Address, asset.type === "external" ? asset.address : asset.market);
        const isSelected = selectedMarket === address;
        return (
          <Row
            key={address}
            role="radio"
            aria-checked={isSelected}
            aria-label={t("{{symbol}}, {{balance}} available", { symbol, balance })}
            leading={<AssetLogo chainId={asset.chainId} symbol={symbol} width={40} height={40} />}
            title={assetTitle(asset, t("Dollars (USDC)"))}
            subtitle={`${balance} ${symbol}`}
            value={usd(asset.usdValue, language)}
            sensitive
            trailing={null}
            onPress={() => {
              setSelectedMarket(address);
              onSubmit(address, asset.type === "external");
            }}
          />
        );
      })}
      {isBalancesPending ? <AssetSkeleton /> : null}
    </View>
  );
}

function AssetSkeleton() {
  return (
    <View className="flex-row items-center w-full px-5">
      <Skeleton height={50} width="100%" />
    </View>
  );
}
