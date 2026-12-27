import React from "react";
import { Pressable, View } from "react-native";

import { ChevronRight } from "../../generated/icons/ChevronRight";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import Text from "../shared/Text";

export default function Article({ id, label, center }: { center?: boolean; id: string; label: string }) {
  return (
    <Pressable
      role="link"
      style={{ alignSelf: center ? "center" : "flex-start" }}
      hitSlop={15}
      onPress={() => {
        presentArticle(id).catch(reportError);
      }}
    >
      <View className="flex-row items-center gap-1">
        <Text emphasized footnote className="text-link">
          {label}
        </Text>
        <ChevronRight size={16} className="text-link" />
      </View>
    </Pressable>
  );
}
