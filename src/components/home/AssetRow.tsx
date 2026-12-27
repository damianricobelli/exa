import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { useRouter } from "expo-router";

import { Clock } from "../../generated/icons/Clock";
import { Info } from "../../generated/icons/Info";
import { getTokenLogoURI } from "../../utils/assetLogos";
import reportError from "../../utils/reportError";
import usd from "../../utils/usd";
import { valueOf, type PortfolioAsset } from "../../utils/usePortfolio";
import AssetLogo from "../shared/AssetLogo";
import Row from "../shared/Row";
import Spinner from "../shared/Spinner";

export default function AssetRow({
  asset,
  detail,
  onPress,
  plain = false,
  shares,
  status,
}: {
  asset: PortfolioAsset;
  detail?: React.ReactNode;
  onPress?: () => void;
  plain?: boolean;
  shares?: number;
  status?: "pending" | "setup" | "unsupported";
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { chainId, decimals, symbol } = asset;
  const usdValue = valueOf(asset);
  const external = asset.type === "external";
  const amount = Number(external ? (asset.amount ?? 0n) : asset.floatingDepositAssets) / 10 ** decimals;
  return (
    <Row
      className={status === "unsupported" ? "opacity-50" : undefined}
      disabled={status === "pending"}
      leading={
        <AssetLogo
          network
          chainId={chainId}
          symbol={symbol}
          uri={external ? asset.logoURI : (getTokenLogoURI([], symbol, chainId) ?? asset.logoURI)}
          width={40}
          height={40}
        />
      }
      sensitive
      title={assetTitle(asset, t("Dollars (USDC)"))}
      subtitle={
        plain
          ? undefined
          : shares === undefined
            ? `${amount.toLocaleString(
                language,
                symbol === "USDC"
                  ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                  : { maximumFractionDigits: usdValue && amount / usdValue < 0.1 ? 6 : 2 },
              )} ${symbol}`
            : t("{{amount}} shares", {
                count: shares,
                amount: shares.toLocaleString(language, { maximumFractionDigits: 4 }),
              })
      }
      value={usd(usdValue, language)}
      detail={detail}
      trailing={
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
        ) : null
      }
      onPress={() => {
        if (onPress) {
          onPress();
          return;
        }
        selectionAsync().catch(reportError);
        router.push({
          pathname: "/asset",
          params: {
            address: external ? asset.address : asset.asset,
            chainId: String(chainId),
            ...(!external && { market: asset.market }),
          },
        });
      }}
    />
  );
}

export function assetTitle(asset: PortfolioAsset, dollars: string) {
  if (asset.symbol === "USDC") return dollars;
  const name = asset.type === "external" ? asset.name : asset.assetName;
  return name === "Wrapped Ether" ? "Ether" : name.charAt(0).toUpperCase() + name.slice(1);
}
