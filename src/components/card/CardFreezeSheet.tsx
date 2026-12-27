import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { Snowflake } from "../../generated/icons/Snowflake";
import ModalSheet from "../shared/ModalSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function CardFreezeSheet({
  onClose,
  onConfirm,
  open,
}: {
  onClose: () => void;
  onConfirm: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ModalSheet open={open} onClose={onClose}>
      <View className="gap-10 bg-background">
        <View className="gap-4 pt-6 px-6">
          <Text emphasized headline>
            {t("Freeze your card?")}
          </Text>
          <Text subHeadline className="text-muted">
            {t("Your card will be temporarily paused. You can unfreeze it anytime.")}
          </Text>
        </View>
        <View className="gap-4 px-4">
          <Button onPress={onConfirm}>
            <Button.Label>{t("Freeze card")}</Button.Label>
          </Button>
          <Pressable onPress={onClose}>
            <Text emphasized footnote className="text-link self-center">
              {t("Cancel")}
            </Text>
          </Pressable>
        </View>
      </View>
    </ModalSheet>
  );
}
