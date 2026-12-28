import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { useRouter } from "expo-router";

import { Clock } from "../../generated/icons/clock";
import { Info } from "../../generated/icons/info";
import { getTokenLogoURI } from "../../utils/asset-logos";
import reportError from "../../utils/report-error";
import usd from "../../utils/usd";
import { useChainName } from "../../utils/use-bridges";
import useDesktop from "../../utils/use-desktop";
import { valueOf, type PortfolioAsset } from "../../utils/use-portfolio";
import { AssetTableRow } from "../desktop/asset-table";
import AssetLogo from "../shared/asset-logo";
import Row from "../shared/row";
import Spinner from "../shared/spinner";

export default function AssetRow({
  asset,
  columns = false,
  detail,
  onPress,
  plain = false,
  rate,
  repeated,
  selected,
  shares,
  status,
}: {
  asset: PortfolioAsset;
  columns?: boolean;
  detail?: React.ReactNode;
  onPress?: () => void;
  plain?: boolean;
  rate?: string;
  repeated?: "network" | "wallet";
  selected?: boolean;
  shares?: number;
  status?: "pending" | "setup" | "unsupported";
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const name = useChainName();
  const split = useDesktop("split");
  const { chainId, decimals, symbol } = asset;
  const usdValue = valueOf(asset);
  const external = asset.type === "external";
  const amount = Number(external ? (asset.amount ?? 0n) : asset.floatingDepositAssets) / 10 ** decimals;
  const title = assetTitle(asset, t("Dollars (USDC)"));
  const held =
    shares === undefined
      ? `${amount.toLocaleString(
          language,
          symbol === "USDC"
            ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
            : { maximumFractionDigits: usdValue && amount / usdValue < 0.1 ? 6 : 2 },
        )} ${symbol}`
      : t("{{amount}} shares", {
          count: shares,
          amount: shares.toLocaleString(language, { maximumFractionDigits: 4 }),
        });
  const quantity =
    repeated === "wallet"
      ? t("{{amount}}, not deposited", { amount: held })
      : repeated === "network"
        ? t("{{amount}} on {{network}}", { amount: held, network: name(chainId) })
        : held;
  const logo = (
    <AssetLogo
      network
      chainId={chainId}
      symbol={symbol}
      uri={external ? asset.logoURI : (getTokenLogoURI([], symbol, chainId) ?? asset.logoURI)}
      width={40}
      height={40}
    />
  );
  const badge =
    status === "pending" ? (
      <Spinner size="sm" />
    ) : status === "setup" ? (
      <View role="img" aria-label={t("Account setup in progress")}>
        <Clock size={16} className="text-muted" />
      </View>
    ) : status === "unsupported" ? (
      <View role="img" aria-label={t("Not available")}>
        <Info size={16} className="text-muted" />
      </View>
    ) : null;
  function press() {
    if (onPress) {
      onPress();
      return;
    }
    selectionAsync().catch(reportError);
    const address = external ? asset.address : asset.asset;
    if (split) {
      router.navigate({ pathname: "/portfolio", params: { selected: assetKey(asset) } });
      return;
    }
    router.navigate({
      pathname: "/asset",
      params: { address, chainId: String(chainId), ...(!external && { market: asset.market }) },
    });
  }
  if (columns) {
    return (
      <AssetTableRow
        dimmed={status === "unsupported"}
        logo={logo}
        title={title}
        subtitle={quantity}
        price={usd(external ? Number(asset.priceUSD) : Number(asset.usdPrice) / 1e18, language)}
        trend={detail}
        rate={rate}
        value={usd(usdValue, language)}
        selected={selected}
        trailing={badge}
        onPress={press}
      />
    );
  }
  return (
    <Row
      className={status === "unsupported" ? "opacity-50" : undefined}
      disabled={status === "pending"}
      leading={logo}
      sensitive
      title={title}
      subtitle={plain ? undefined : quantity}
      value={usd(usdValue, language)}
      detail={detail}
      trailing={badge}
      onPress={press}
    />
  );
}

export function assetKey(asset: PortfolioAsset) {
  return asset.type === "external"
    ? `${asset.chainId}:${asset.address}`
    : `${asset.chainId}:${asset.asset}:${asset.market}`;
}

export function assetTitle(asset: PortfolioAsset, dollars: string) {
  if (asset.symbol === "USDC") return dollars;
  const name = asset.type === "external" ? asset.name : asset.assetName;
  return name === "Wrapped Ether" ? "Ether" : name.charAt(0).toUpperCase() + name.slice(1);
}
