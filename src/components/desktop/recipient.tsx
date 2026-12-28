import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function Recipient({
  detail,
  leading,
  name,
  onChange,
}: {
  detail?: string;
  leading: React.ReactNode;
  name: string;
  onChange?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View className="mb-5 min-h-14 flex-row items-center gap-3.5">
      {leading}
      <View className="min-w-0 flex-1">
        <Text subHeadline emphasized numberOfLines={2} className="wrap-anywhere">
          {name}
        </Text>
        {!!detail && (
          <Text footnote numberOfLines={1} className="text-muted">
            {detail}
          </Text>
        )}
      </View>
      {onChange && (
        <Button variant="secondary" onPress={onChange}>
          <Button.Label>{t("Change")}</Button.Label>
        </Button>
      )}
    </View>
  );
}
