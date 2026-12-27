import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { ChevronRight } from "../../generated/icons/ChevronRight";
import { presentCollection } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import Text from "../shared/Text";

export default function Help() {
  const { t } = useTranslation();
  return (
    <Pressable
      role="button"
      style={{ alignSelf: "center" }}
      hitSlop={15}
      onPress={() => {
        presentCollection("19829680").catch(reportError);
      }}
    >
      <View className="flex-row items-center gap-1">
        <Text emphasized footnote className="text-link">
          {t("Help center")}
        </Text>
        <ChevronRight size={16} className="text-link" />
      </View>
    </Pressable>
  );
}
