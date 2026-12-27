import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { AlertTriangle } from "../../generated/icons/AlertTriangle";
import ModalSheet from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function LocalCurrencySheet({ open, onClose }: { onClose: () => void; open: boolean }) {
  const { t } = useTranslation();
  return (
    <ModalSheet open={open} onClose={onClose} queued>
      <SafeView className="pt-0 bg-background">
        <View className="px-5 py-4 gap-4">
          <View className="items-center gap-6">
            <AlertTriangle size={48} className="text-warning-soft-foreground" strokeWidth={2} />
            <Text emphasized title className="text-center">
              {t("Always pay in local currency")}
            </Text>
            <Text callout className="text-muted text-center">
              {t(
                "When a terminal asks whether to pay in dollars or in local currency, choose local currency. Paying in dollars lets the merchant’s bank set its own exchange rate, which can cost up to 18% more.",
              )}
            </Text>
          </View>
          <Button onPress={onClose}>
            <Button.Label>{t("Got it!")}</Button.Label>
          </Button>
        </View>
      </SafeView>
    </ModalSheet>
  );
}
