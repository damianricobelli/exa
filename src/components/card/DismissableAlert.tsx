import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { Info } from "../../generated/icons/Info";
import { X } from "../../generated/icons/X";
import Text from "../shared/Text";

export default function DismissableAlert({ text, onDismiss }: { onDismiss: () => void; text: string }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row rounded-xl bg-info border-info w-full">
      <View className="p-4 bg-info-soft justify-center items-center rounded-tl-xl rounded-bl-xl flex-1">
        <Info size={24} className="text-info-soft-foreground" />
      </View>
      <View className="flex-6 px-5 py-4">
        <Text className="text-[15px] text-info-foreground pr-4">{text}</Text>
        <View className="absolute right-2 top-2">
          <Pressable
            aria-label={t("Dismiss")}
            hitSlop={10}
            onPress={onDismiss}
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
          >
            <View className="w-6 h-6 rounded-full bg-info-soft justify-center items-center">
              <X size={18} className="text-info-soft-foreground" />
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
