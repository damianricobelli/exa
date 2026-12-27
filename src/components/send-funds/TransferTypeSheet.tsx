import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { ThumbsUp } from "../../generated/icons/ThumbsUp";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import ModalSheet from "../shared/ModalSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function TransferTypeSheet({ onClose, open }: { onClose: () => void; open: boolean }) {
  const { t } = useTranslation();
  return (
    <ModalSheet open={open} onClose={onClose}>
      <View className="gap-10 bg-background">
        <View className="gap-6 pt-10 px-6">
          <Text emphasized headline>
            {t("Transfer type")}
          </Text>
          <Text subHeadline className="text-muted">
            {t("How your money is sent. ACH costs less, wire arrives sooner.")}
          </Text>
          <Text subHeadline className="text-muted">
            {t(
              "The bank may use a different transfer type than the one you choose, which can change when your money arrives.",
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
              presentArticle("14093183").catch(reportError);
            }}
          >
            {t("Learn more")}
          </Text>
        </View>
      </View>
    </ModalSheet>
  );
}
