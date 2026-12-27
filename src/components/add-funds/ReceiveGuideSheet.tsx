import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import chain from "@exactly/common/generated/chain";

import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Check } from "../../generated/icons/Check";
import Checkbox from "../shared/Checkbox";
import Conversion from "../shared/Conversion";
import ModalSheet, { Inset, ScrollView } from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function ReceiveGuideSheet({
  asset,
  chainId,
  network,
  onClose,
  onContinue,
  open,
  symbol,
  target,
  variant,
}: {
  asset: string;
  chainId?: number;
  network: string;
  onClose: () => void;
  onContinue: (hide: boolean) => void;
  open: boolean;
  symbol: string;
  target: string;
  variant: "bridge" | "bridgeSwap" | "swap";
}) {
  const { t } = useTranslation();
  const [hide, setHide] = useState(false);
  const copy = {
    bridge: {
      title: t("Bridge needed after receiving"),
      description: t(
        "{{asset}} on {{network}} won’t count toward payments, collateral or yield until you bridge it to {{chain}}.",
        { asset: symbol, network, chain: target },
      ),
      step: t("Bridge it to {{asset}} on {{chain}}.", { asset, chain: target }),
    },
    swap: {
      title: t("Swap needed after receiving"),
      description: t(
        "{{asset}} on {{chain}} won’t count toward payments, collateral or yield until you swap it to a collateral asset.",
        { asset: symbol, chain: chain.name },
      ),
      step: t("Swap it to a collateral asset on {{chain}}.", { chain: chain.name }),
    },
    bridgeSwap: {
      title: t("Bridge and swap needed after receiving"),
      description: t(
        "{{asset}} on {{network}} won’t count toward payments, collateral or yield until you bridge it to {{chain}} and swap it to a collateral asset.",
        { asset: symbol, network, chain: target },
      ),
      step: t("Bridge and swap it to a collateral asset on {{chain}}.", { chain: target }),
    },
  }[variant];
  return (
    <ModalSheet
      open={open}
      onClose={() => {
        setHide(false);
        onClose();
      }}
      scrollsUnderInset
    >
      <ScrollView showsVerticalScrollIndicator={false} className="web:max-h-screen">
        <SafeView className="bg-background px-6 web:pt-10">
          <View className="gap-6">
            <Text emphasized headline>
              {copy.title}
            </Text>
            <Text subHeadline className="text-muted">
              {copy.description}
            </Text>
            <Conversion symbol={symbol} chainId={chainId} target={variant === "bridge" ? asset : undefined} />
            <View className="gap-5">
              <Step index={1} text={t("Once it arrives, go to your Portfolio.")} />
              <Step index={2} text={t("Find {{asset}} on {{network}} and select it.", { asset: symbol, network })} />
              <Step index={3} text={copy.step} />
            </View>
            <Button
              onPress={() => {
                setHide(false);
                onContinue(hide);
              }}
            >
              <Button.Label>{t("Continue")}</Button.Label>
            </Button>
            <Pressable role="checkbox" aria-checked={hide} onPress={() => setHide(!hide)}>
              <View className="flex-row gap-2 items-center justify-center">
                <Checkbox checked={hide} />
                <Text footnote className="text-muted">
                  {t("Don't show again")}
                </Text>
              </View>
            </Pressable>
          </View>
        </SafeView>
        <Inset />
      </ScrollView>
    </ModalSheet>
  );
}

function Step({ index, text }: { index: number; text: string }) {
  return (
    <View className="flex-row gap-3 items-center">
      <View className="w-6 h-6 rounded-full bg-accent-soft items-center justify-center">
        <Text emphasized subHeadline className="text-accent-soft-foreground">
          {index}
        </Text>
      </View>
      <Text subHeadline className="text-muted flex-1">
        {text}
      </Text>
    </View>
  );
}
