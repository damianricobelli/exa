import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { formatUnits } from "viem";

import ModalSheet from "./ModalSheet";
import Button from "./StyledButton";
import Text from "./Text";
import { Headset } from "../../generated/icons/Headset";
import { newMessage, present } from "../../utils/intercom";
import reportError from "../../utils/reportError";

import type { PortfolioAsset } from "../../utils/usePortfolio";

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
    <ModalSheet open={open} onClose={onClose}>
      <View className="gap-10 bg-background">
        <View className="gap-6 pt-10 px-6">
          <Text emphasized headline>
            {t(reason === "token" ? "Non-supported token" : "Non-supported network")}
          </Text>
          <View className="gap-4">
            <Text subHeadline className="text-muted">
              {reason === "token"
                ? t(
                    "This token isn't supported yet, so it can't be swapped or sent through the app for now. We're continuously working to add support for more tokens, and this one may be supported in the future.",
                  )
                : t(
                    "This network isn't supported yet, so assets on it can't be recovered through the app for now. We're continuously working to add support for more networks, and this one may be supported in the future.",
                  )}
            </Text>
            <Text subHeadline className="text-muted">
              {reason === "token"
                ? t("You can contact us to share feedback and help us prioritize which tokens to support next.")
                : t("You can contact us to share feedback and help us prioritize which networks to support next.")}
            </Text>
          </View>
        </View>
        <View className="px-6">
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
        </View>
      </View>
      <PresentSupportOnHide pendingMessage={pendingMessageRef} />
    </ModalSheet>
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
