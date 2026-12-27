import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { getTokenLogoURI } from "../../utils/assetLogos";
import AssetLogo from "../shared/AssetLogo";
import Row from "../shared/Row";
import Section from "../shared/Section";
import Skeleton from "../shared/Skeleton";

import type { PortfolioAsset } from "../../utils/usePortfolio";

export default function Money({ assets, pending }: { assets: PortfolioAsset[]; pending: boolean }) {
  const router = useRouter();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  if (!pending && assets.length === 0) return null;
  return (
    <Section
      title={t("Your money")}
      action={t("See all")}
      onPress={() => {
        router.push("/portfolio");
      }}
    >
      {pending
        ? Array.from({ length: 3 }, (_, index) => (
            <View key={index} className="min-h-15 flex-row items-center gap-3 px-4">
              <Skeleton width={40} height={40} radius="round" />
              <View className="flex-1 gap-1.5">
                <Skeleton width={120} height={16} />
                <Skeleton width={72} height={12} />
              </View>
              <Skeleton width={72} height={16} />
            </View>
          ))
        : assets.slice(0, 3).map((asset) => {
            const external = asset.type === "external";
            const address = external ? asset.address : asset.asset;
            const amount = external
              ? Number(asset.amount ?? 0n) / 10 ** asset.decimals
              : Number(asset.floatingDepositAssets) / 10 ** asset.decimals;
            return (
              <Row
                key={`${asset.chainId}:${external ? asset.address : asset.market}`}
                leading={
                  <AssetLogo
                    network
                    chainId={asset.chainId}
                    symbol={asset.symbol}
                    uri={external ? asset.logoURI : (getTokenLogoURI([], asset.symbol, asset.chainId) ?? asset.logoURI)}
                    width={40}
                    height={40}
                  />
                }
                sensitive
                title={external ? asset.name : asset.assetName === "Wrapped Ether" ? "Ether" : asset.assetName}
                subtitle={`${amount.toLocaleString(language, { maximumFractionDigits: asset.usdValue && amount / asset.usdValue < 0.1 ? 6 : 2 })} ${asset.symbol}`}
                value={`$${asset.usdValue.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                trailing={null}
                onPress={() => {
                  router.push({
                    pathname: "/asset",
                    params: {
                      address,
                      chainId: String(asset.chainId),
                      ...(!external && { market: asset.market }),
                    },
                  });
                }}
              />
            );
          })}
    </Section>
  );
}
