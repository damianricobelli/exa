import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import ChainLogo from "../shared/ChainLogo";
import ModalSheet from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function NetworkSheet({
  compatible,
  id,
  name,
  onClose,
  open,
}: {
  compatible?: boolean;
  id?: number;
  name?: string;
  onClose: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ModalSheet open={open} onClose={onClose}>
      <SafeView className="bg-background px-6 pt-10">
        <View className="gap-6">
          <View className="flex-row gap-3 items-center">
            <ChainLogo chainId={id} size={40} />
            <Text emphasized headline className="shrink">
              {t("Network unavailable")}
            </Text>
          </View>
          <Text subHeadline className="text-muted">
            {compatible
              ? t("Sending from {{network}} isn’t supported yet.", { network: name })
              : t("The address you entered doesn’t support the {{network}} network.", { network: name })}
          </Text>
          <View className="pt-3">
            <Button onPress={onClose}>
              <Button.Label>{t("Close")}</Button.Label>
            </Button>
          </View>
        </View>
      </SafeView>
    </ModalSheet>
  );
}
