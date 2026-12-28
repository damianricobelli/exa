import React, { useRef } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { alchemyChains } from "@exactly/common/generated/chain";

import InfoSheet from "./info-sheet";
import Button from "./styled-button";
import Text from "./text";
import { PresentSupportOnHide } from "./unsupported-sheet";
import { deploymentMessage } from "../../utils/deployed-options";

import type { Address } from "viem";

export default function SetupSheet({
  account,
  chainId,
  onClose,
  open,
}: {
  account?: Address;
  chainId: number;
  onClose: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  const pendingMessageRef = useRef<null | string>(null);
  return (
    <InfoSheet open={open} title={t("Your funds are safe")} onClose={onClose}>
      <Text subHeadline className="text-muted">
        {t(
          "Your account on {{network}} is being set up automatically, at no cost to you. We wait for low network fees, so this can take a while.",
          { network: alchemyChains.get(chainId)?.name ?? String(chainId) },
        )}
      </Text>
      <Text subHeadline className="text-muted">
        {t("Your funds stay in your account, and you can use them as soon as setup ends.")}
      </Text>
      <View className="gap-2">
        <Button onPress={onClose}>
          <Button.Label>{t("Got it")}</Button.Label>
        </Button>
        {account && (
          <Button
            variant="secondary"
            onPress={() => {
              pendingMessageRef.current = deploymentMessage(t, account, chainId);
              onClose();
            }}
          >
            <Button.Label>{t("Contact support")}</Button.Label>
          </Button>
        )}
      </View>
      <PresentSupportOnHide pendingMessage={pendingMessageRef} />
    </InfoSheet>
  );
}
