import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import OnHidden from "./OnHidden";
import { Headset } from "../../generated/icons/Headset";
import ModalSheet from "../shared/ModalSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function TimeoutSheet({
  failureCount,
  pending,
  signal = 0,
  submittedAt,
}: {
  failureCount: number;
  pending: boolean;
  signal?: number;
  submittedAt: number;
}) {
  const { t } = useTranslation();
  const { data: contacted } = useQuery<boolean>({ queryKey: ["settings", "card-support-contacted"] });
  const key = `${submittedAt}:${signal}`;
  const [dismissedKey, setDismissedKey] = useState<null | string>(null);
  const messageRef = useRef<null | string>(null);
  const dismiss = () => setDismissedKey(key);
  function contact() {
    messageRef.current = t(
      "Hi! I'm setting up my Exa Card and it's taking longer than expected. Could you check on its status?",
    );
    setDismissedKey(key);
  }

  const open = pending && failureCount >= 5 && dismissedKey !== key;
  return (
    <ModalSheet open={open} onClose={dismiss}>
      <View className="gap-10 bg-background">
        <View className="gap-6 pt-10 px-6">
          <Text emphasized headline>
            {t("Taking longer than usual")}
          </Text>
          <Text subHeadline className="text-muted">
            {contacted
              ? t(
                  "Thanks for reaching out. Our team will reply soon. You can keep waiting while your card finishes setting up.",
                )
              : t(
                  "Your card is still being set up. This is taking a bit longer than expected. You can keep waiting or reach out to our support team.",
                )}
          </Text>
        </View>
        <View className="gap-6 px-6">
          <Button onPress={contacted ? dismiss : contact}>
            <Button.Label>{contacted ? t("Keep waiting") : t("Contact support")}</Button.Label>
          </Button>
          <Text className="text-link text-center" emphasized footnote onPress={contacted ? contact : dismiss}>
            {contacted ? t("Contact support again") : t("Keep waiting")}
          </Text>
        </View>
      </View>
      <OnHidden message={messageRef} />
    </ModalSheet>
  );
}
