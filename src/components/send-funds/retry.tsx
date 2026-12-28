import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { TriangleAlert } from "../../generated/icons/triangle-alert";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

export default function Retry({ message, action, onRetry }: { action?: string; message: string; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row gap-2 items-center">
      <TriangleAlert size={16} className="text-danger" />
      <Text className="text-muted flex-1" caption>
        {message}
      </Text>
      <TextButton caption className="text-link" hitSlop={8} onPress={onRetry}>
        {action ?? t("Try again")}
      </TextButton>
    </View>
  );
}
