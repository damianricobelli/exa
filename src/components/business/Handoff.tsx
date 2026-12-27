import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import Article from "./Article";
import { ArrowUpRight } from "../../generated/icons/ArrowUpRight";
import ModalSheet from "../shared/ModalSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Handoff({
  kyb,
  open,
  onClose,
  onContinue,
}: {
  kyb?: boolean;
  onClose: () => void;
  onContinue: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ModalSheet open={open} onClose={onClose}>
      <View className="gap-10 px-6 pt-10 bg-background">
        <View className="gap-4">
          <Text emphasized headline>
            {t("Continue verification")}
          </Text>
          <Text subHeadline className="text-muted">
            {t("We'll open a new tab to finish your verification. Come back here when you're done.")}
          </Text>
          {kyb && <Article id="18925751" label={t("What you need")} />}
        </View>
        <Button onPress={onContinue}>
          <Button.Label>{t("Continue")}</Button.Label>
        </Button>
      </View>
    </ModalSheet>
  );
}
