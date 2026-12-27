import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import ModalSheet from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Separator from "../shared/Separator";
import Switch from "../shared/Switch";
import Text from "../shared/Text";

export default function AdvancedSheet({
  advanced,
  open,
  onChange,
  onClose,
}: {
  advanced: boolean;
  onChange: (enabled: boolean) => void;
  onClose: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ModalSheet open={open} onClose={onClose}>
      <SafeView className="bg-background px-6 pt-10">
        <View className="gap-6">
          <Pressable
            className="flex-row gap-4 items-center justify-between active:opacity-70"
            role="switch"
            aria-label={t("Advanced mode")}
            aria-checked={advanced}
            onPress={() => {
              onChange(!advanced);
            }}
          >
            <Text emphasized headline>
              {t("Advanced mode")}
            </Text>
            <Switch checked={advanced} />
          </Pressable>
          <Separator className="border-border" />
          <Text subHeadline className="text-muted">
            {t(
              "Send any asset to any network, even ones you don't hold. We'll handle the swap or bridge and show the full cost before you confirm.",
            )}
          </Text>
          <Text
            emphasized
            subHeadline
            className="text-link text-center pt-3 active:opacity-70"
            role="button"
            onPress={onClose}
          >
            {t("Close")}
          </Text>
        </View>
      </SafeView>
    </ModalSheet>
  );
}
