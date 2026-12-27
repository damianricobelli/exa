import React from "react";
import { useTranslation } from "react-i18next";

import { selectionAsync } from "expo-haptics";
import { useRouter } from "expo-router";

import reportError from "../../utils/reportError";
import usd from "../../utils/usd";
import AssetLogo from "../shared/AssetLogo";
import { Trend } from "../shared/PriceChart";
import Row from "../shared/Row";

import type useTradable from "../../utils/useTradable";

export default function TokenRow({
  token: { address, chainId, logoURI, name, priceUSD, symbol },
}: {
  token: ReturnType<typeof useTradable>["crypto"][number];
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  return (
    <Row
      leading={<AssetLogo recycling network chainId={chainId} symbol={symbol} uri={logoURI} width={40} height={40} />}
      title={symbol === "USDC" ? t("Dollars (USDC)") : name.charAt(0).toUpperCase() + name.slice(1)}
      subtitle={symbol}
      value={usd(Number(priceUSD), language)}
      detail={symbol === "USDC" ? undefined : <Trend chainId={chainId} address={address} symbol={symbol} />}
      trailing={null}
      onPress={() => {
        selectionAsync().catch(reportError);
        router.push({ pathname: "/asset", params: { address, chainId: String(chainId) } });
      }}
    />
  );
}
