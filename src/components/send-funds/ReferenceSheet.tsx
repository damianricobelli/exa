import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { ThumbsUp } from "../../generated/icons/ThumbsUp";
import ModalSheet from "../shared/ModalSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function ReferenceSheet({
  currency,
  provider,
  onClose,
  open,
}: {
  currency: string;
  onClose: () => void;
  open: boolean;
  provider: string;
}) {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <ModalSheet open={open} onClose={onClose}>
      <View className="gap-10 bg-background">
        <View className="gap-6 pt-10 px-6">
          <Text emphasized headline>
            {t("Reference")}
          </Text>
          <Text subHeadline className="text-muted">
            {t(
              "The reference is saved with this contact. To use a different one, delete the contact and add it again.",
            )}
          </Text>
        </View>
        <View className="gap-4 px-6">
          <Button onPress={onClose}>
            <Button.Label>{t("Got it!")}</Button.Label>
          </Button>
          <Text
            emphasized
            footnote
            className="text-center text-link active:opacity-70"
            onPress={() => {
              onClose();
              router.replace({ pathname: "/send-funds/recipients", params: { currency, provider } });
            }}
          >
            {t("Go to contacts")}
          </Text>
        </View>
      </View>
    </ModalSheet>
  );
}
