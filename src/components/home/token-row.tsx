import React from "react";
import { useTranslation } from "react-i18next";

import { selectionAsync } from "expo-haptics";
import { useRouter } from "expo-router";

import reportError from "../../utils/report-error";
import usd from "../../utils/usd";
import { AssetTableRow } from "../desktop/asset-table";
import AssetLogo from "../shared/asset-logo";
import { Trend } from "../shared/price-chart";
import Row from "../shared/row";

import type useTradable from "../../utils/use-tradable";

export default function TokenRow({
  columns = false,
  onSelect,
  rate,
  selected,
  token: { address, chainId, logoURI, name, priceUSD, symbol },
  value,
}: {
  columns?: boolean;
  onSelect?: () => void;
  rate?: string;
  selected?: boolean;
  token: ReturnType<typeof useTradable>["crypto"][number];
  value?: string;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const logo = <AssetLogo recycling network chainId={chainId} symbol={symbol} uri={logoURI} width={40} height={40} />;
  const title = symbol === "USDC" ? t("Dollars (USDC)") : name.charAt(0).toUpperCase() + name.slice(1);
  const price = usd(Number(priceUSD), language);
  const trend = symbol === "USDC" ? undefined : <Trend chainId={chainId} address={address} symbol={symbol} />;
  function press() {
    selectionAsync().catch(reportError);
    if (onSelect) onSelect();
    else router.navigate({ pathname: "/asset", params: { address, chainId: String(chainId) } });
  }
  if (columns) {
    return (
      <AssetTableRow
        logo={logo}
        title={title}
        subtitle={symbol}
        price={price}
        trend={trend}
        rate={rate}
        value={value}
        selected={selected}
        onPress={press}
      />
    );
  }
  return (
    <Row leading={logo} title={title} subtitle={symbol} value={price} detail={trend} trailing={null} onPress={press} />
  );
}
