import React from "react";
import { View } from "react-native";

export default function Toolbar({ children, trailing }: { children?: React.ReactNode; trailing: React.ReactNode }) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-3 px-5">
      {children}
      <View className="max-w-75 grow basis-60 flex-row items-center gap-2">{trailing}</View>
    </View>
  );
}
