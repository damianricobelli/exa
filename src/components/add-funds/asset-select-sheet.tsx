import React from "react";
import { useTranslation } from "react-i18next";

import usd from "../../utils/usd";
import AssetLogo from "../shared/asset-logo";
import SelectSheet from "../shared/select-sheet";

import type { Chain, Token } from "@lifi/sdk";

export default function AssetSelectSheet({
  groups,
  hideBalances = false,
  onClose,
  onSelect,
  open,
  selected,
  title,
}: {
  groups: {
    assets: { balance: bigint; token: Token; usdValue: number }[];
    chain: Pick<Chain, "id" | "logoURI" | "name">;
  }[];
  hideBalances?: boolean;
  onClose: () => void;
  onSelect: (chainId: number, token: Token) => void;
  open: boolean;
  selected?: { address: string; chain: number };
  title: string;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const assets = groups.flatMap(({ assets: tokens, chain }) => tokens.map((asset) => ({ ...asset, chain })));
  return (
    <SelectSheet
      open={open}
      title={title}
      placeholder={t("Search assets")}
      heightPercent={assets.length > 8 ? 90 : undefined}
      options={assets.map(({ chain, token, usdValue }) => ({
        amount: hideBalances ? undefined : usd(usdValue, language),
        detail: t("{{symbol}} on {{network}}", { symbol: token.symbol, network: chain.name }),
        icon: <AssetLogo symbol={token.symbol} uri={token.logoURI} width={40} height={40} chainId={chain.id} network />,
        label: token.symbol === "USDC" ? t("Dollars (USDC)") : token.name,
        value: `${chain.id}:${token.address}`,
      }))}
      value={selected ? `${selected.chain}:${selected.address}` : ""}
      onChange={(key) => {
        const asset = assets.find(({ chain, token }) => `${chain.id}:${token.address}` === key);
        if (asset) onSelect(asset.chain.id, asset.token);
      }}
      onClose={onClose}
    />
  );
}
