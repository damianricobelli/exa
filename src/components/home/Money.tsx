import React from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import AssetRow from "./AssetRow";
import RowSkeleton from "../shared/RowSkeleton";
import Section from "../shared/Section";

import type { PortfolioAsset } from "../../utils/usePortfolio";

export default function Money({ assets, pending }: { assets: PortfolioAsset[]; pending: boolean }) {
  const router = useRouter();
  const { t } = useTranslation();
  if (!pending && assets.length === 0) return null;
  return (
    <Section
      title={t("Your money")}
      action={t("See all")}
      onPress={() => {
        router.navigate("/portfolio");
      }}
    >
      {pending
        ? Array.from({ length: 3 }, (_, index) => <RowSkeleton key={index} />)
        : assets
            .slice(0, 3)
            .map((asset) => (
              <AssetRow
                key={`${asset.chainId}:${asset.type === "external" ? asset.address : asset.market}`}
                asset={asset}
                plain={asset.symbol === "USDC"}
              />
            ))}
    </Section>
  );
}
