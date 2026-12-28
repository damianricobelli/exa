import React from "react";
import { useTranslation } from "react-i18next";

import chain from "@exactly/common/generated/chain";

import usd from "../../utils/usd";
import { useChainName } from "../../utils/use-bridges";
import { assetTitle } from "../home/asset-row";
import AssetLogo from "../shared/asset-logo";
import SelectSheet from "../shared/select-sheet";

import type { PortfolioAsset } from "../../utils/use-portfolio";

export default function PaySheet({
  assets,
  onClose,
  onSelect,
  open,
  selected,
}: {
  assets: PortfolioAsset[];
  onClose: () => void;
  onSelect: (address: string, chainId: number) => void;
  open: boolean;
  selected?: PortfolioAsset;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const name = useChainName();
  const held = assets
    .filter(({ usdValue }) => usdValue > 0)
    .sort(
      (a, b) =>
        Number(b.symbol === "USDC") - Number(a.symbol === "USDC") ||
        Number(b.chainId === chain.id) - Number(a.chainId === chain.id) ||
        b.usdValue - a.usdValue,
    );
  return (
    <SelectSheet
      open={open}
      title={t("Pay with")}
      placeholder={t("Search assets")}
      heightPercent={held.length > 8 ? 90 : undefined}
      options={held.map((asset) => ({
        amount: usd(asset.usdValue, language),
        detail: asset.chainId === chain.id ? undefined : name(asset.chainId),
        icon: (
          <AssetLogo
            uri={asset.logoURI}
            symbol={asset.symbol}
            width={40}
            height={40}
            chainId={asset.chainId}
            network={asset.chainId !== chain.id}
          />
        ),
        label: assetTitle(asset, t("Dollars (USDC)")),
        value: keyOf(asset),
      }))}
      value={selected ? keyOf(selected) : ""}
      onChange={(key) => {
        const asset = held.find((item) => keyOf(item) === key);
        if (asset) onSelect(asset.type === "external" ? asset.address : asset.market, asset.chainId);
      }}
      onClose={onClose}
    />
  );
}

function keyOf(asset: PortfolioAsset) {
  return `${asset.chainId}:${asset.type === "external" ? asset.address : asset.market}`;
}
