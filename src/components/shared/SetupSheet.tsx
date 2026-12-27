import React, { useRef } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { alchemyChains } from "@exactly/common/generated/chain";

import ModalSheet from "./ModalSheet";
import Button from "./StyledButton";
import Text from "./Text";
import { PresentSupportOnHide } from "./UnsupportedSheet";
import { Headset } from "../../generated/icons/Headset";
import { ThumbsUp } from "../../generated/icons/ThumbsUp";
import { deploymentMessage } from "../../utils/deployedOptions";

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
    <ModalSheet open={open} onClose={onClose}>
      <View className="gap-10 bg-background">
        <View className="gap-6 pt-10 px-6">
          <Text emphasized headline>
            {t("Your funds are safe")}
          </Text>
          <View className="gap-4">
            <Text subHeadline className="text-muted">
              {t(
                "Your account on {{network}} is being set up automatically, at no cost to you. We wait for low network fees, so this can take a while.",
                { network: alchemyChains.get(chainId)?.name ?? String(chainId) },
              )}
            </Text>
            <Text subHeadline className="text-muted">
              {t("Your funds stay in your account, and you can use them as soon as setup ends.")}
            </Text>
          </View>
        </View>
        <View className="gap-2 px-6">
          <Button onPress={onClose}>
            <Button.Label>{t("Got it!")}</Button.Label>
          </Button>
          {account && (
            <Button
              variant="ghost"
              onPress={() => {
                pendingMessageRef.current = deploymentMessage(t, account, chainId);
                onClose();
              }}
            >
              <Button.Label>{t("Contact support")}</Button.Label>
            </Button>
          )}
        </View>
      </View>
      <PresentSupportOnHide pendingMessage={pendingMessageRef} />
    </ModalSheet>
  );
}
