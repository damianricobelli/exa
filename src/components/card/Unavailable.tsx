import React, { useRef } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import OnHidden from "./OnHidden";
import { Headset } from "../../generated/icons/Headset";
import ModalSheet from "../shared/ModalSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Unavailable({
  open,
  onClose,
  message,
}: {
  message?: string;
  onClose: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  const messageRef = useRef<null | string>(null);
  return (
    <ModalSheet open={open} onClose={onClose}>
      <View className="gap-10 bg-background">
        <View className="gap-6 pt-10 px-6">
          <Text emphasized headline>
            {t("Your Exa Card is unavailable")}
          </Text>
          <Text subHeadline className="text-muted">
            {t("Contact our support team for more details.")}
          </Text>
        </View>
        <View className="gap-6 px-6 pb-10">
          <Button
            onPress={() => {
              messageRef.current = message ?? t("Hi! My Exa Card is unavailable. Could you tell me more?");
              onClose();
            }}
          >
            <Button.Label>{t("Contact support")}</Button.Label>
          </Button>
        </View>
      </View>
      <OnHidden message={messageRef} />
    </ModalSheet>
  );
}
