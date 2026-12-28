import React from "react";
import { View } from "react-native";

import Text from "../shared/text";

import type icon from "../shared/icon";

export default function SwapNotice({
  children,
  description,
  icon: Icon,
  muted = false,
  title,
}: {
  children?: React.ReactNode;
  description?: string;
  icon: ReturnType<typeof icon>;
  muted?: boolean;
  title: string;
}) {
  return (
    <View className="flex-1 justify-center items-center gap-2 px-5 py-4">
      <Icon size={48} className={muted ? "text-muted" : "text-link"} />
      <Text emphasized className="text-center" headline>
        {title}
      </Text>
      {description && (
        <Text className="text-muted text-center" footnote>
          {description}
        </Text>
      )}
      {children}
    </View>
  );
}
