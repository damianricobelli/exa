import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Shuffle } from "../../generated/icons/Shuffle";
import queryClient from "../../utils/queryClient";
import AssetLogo from "../shared/AssetLogo";
import ModalSheet from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function SwapSheet({
  open,
  onClose,
  onContinue,
  payChain,
  paySymbol,
  payUri,
  toChain,
  toSymbol,
  toUri,
}: {
  onClose: () => void;
  onContinue: () => void;
  open: boolean;
  payChain: number;
  paySymbol?: string;
  payUri?: string;
  toChain: number;
  toSymbol?: string;
  toUri?: string;
}) {
  const { t } = useTranslation();
  return (
    <ModalSheet open={open} onClose={onClose}>
      <SafeView className="bg-background px-6 pt-10">
        <View className="gap-6">
          <Text emphasized headline>
            {payChain === toChain ? t("Swap assets") : t("Swap across networks")}
          </Text>
          <View className="flex-row bg-surface-secondary rounded-xl py-6 px-3 gap-3 items-center justify-center">
            <AssetLogo uri={payUri} symbol={paySymbol} width={40} height={40} chainId={payChain} network />
            <Shuffle size={24} className="text-foreground" />
            <AssetLogo uri={toUri} symbol={toSymbol} width={40} height={40} chainId={toChain} network />
          </View>
          <Text subHeadline className="text-muted">
            {payChain === toChain
              ? t(
                  "You're paying with a different asset. We'll find the best route and show the cost before you confirm.",
                )
              : t(
                  "You're paying with a different asset, on a different network. We'll find the best route across both and show the cost before you confirm.",
                )}
          </Text>
          <View className="pt-3">
            <Button
              onPress={() => {
                queryClient.setQueryData(["settings", "swap-sheet"], true);
                onContinue();
              }}
            >
              <Button.Label>{t("Continue")}</Button.Label>
            </Button>
          </View>
        </View>
      </SafeView>
    </ModalSheet>
  );
}
