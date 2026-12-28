import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import { formatUnits } from "viem";

import InfoSheet from "./info-sheet";
import Button from "./styled-button";
import Text from "./text";
import { newMessage, present } from "../../utils/intercom";
import reportError from "../../utils/report-error";

import type { PortfolioAsset } from "../../utils/use-portfolio";

export default function UnsupportedSheet({
  asset,
  chainName,
  onClose,
  open,
  reason = "network",
}: {
  asset?: PortfolioAsset;
  chainName?: string;
  onClose: () => void;
  open: boolean;
  reason?: "network" | "token";
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const pendingMessageRef = useRef<null | string>(null);
  return (
    <InfoSheet
      open={open}
      title={t(reason === "token" ? "Non-supported token" : "Non-supported network")}
      onClose={onClose}
    >
      <Text subHeadline className="text-muted">
        {reason === "token"
          ? t("You can't convert or send this token from the app yet. Write to us and we'll help you.")
          : t("The app can't recover assets on this network yet. Write to us and we'll help you.")}
      </Text>
      <Button
        onPress={() => {
          pendingMessageRef.current =
            asset && chainName
              ? t(
                  reason === "token"
                    ? "Hi! I'd like help with a token that isn't supported yet.\n\nNetwork: {{chainName}} (chain ID {{chainId}})\nAsset: {{symbol}}\nToken address: {{address}}\nAmount: {{amount}} {{symbol}}\nCurrent value: ${{usdValue}}"
                    : "Hi! I'd like help recovering an asset on a network that isn't supported yet.\n\nNetwork: {{chainName}} (chain ID {{chainId}})\nAsset: {{symbol}}\nToken address: {{address}}\nAmount: {{amount}} {{symbol}}\nCurrent value: ${{usdValue}}",
                  {
                    chainName,
                    chainId: asset.chainId,
                    symbol: asset.symbol,
                    address: asset.type === "external" ? asset.address : asset.asset,
                    amount: Number(
                      formatUnits(
                        asset.type === "external" ? (asset.amount ?? 0n) : asset.floatingDepositAssets,
                        asset.decimals,
                      ),
                    ).toLocaleString(language, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: Math.min(6, asset.decimals),
                    }),
                    usdValue: asset.usdValue.toLocaleString(language, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  },
                )
              : "";
          onClose();
        }}
      >
        <Button.Label>{t("Contact support")}</Button.Label>
      </Button>
      <PresentSupportOnHide pendingMessage={pendingMessageRef} />
    </InfoSheet>
  );
}

export function PresentSupportOnHide({ pendingMessage }: { pendingMessage: { current: null | string } }) {
  useEffect(() => {
    return () => {
      const message = pendingMessage.current;
      if (message === null) return;
      pendingMessage.current = null;
      (message.length > 0 ? newMessage(message) : present()).catch(reportError);
    };
  }, [pendingMessage]);
  return null;
}
