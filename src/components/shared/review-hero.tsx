import React from "react";
import { Platform, useWindowDimensions, View } from "react-native";

import cn from "../../utils/cn";

export default function ReviewHero({ children, icon }: { children: React.ReactNode; icon: React.ReactNode }) {
  const { height } = useWindowDimensions();
  const short = Platform.OS !== "web" && height < 700;
  return (
    <View className={cn("items-center gap-2 pb-4", short && "-mt-5 pb-0")}>
      {!short && <View className="pb-2">{icon}</View>}
      {children}
    </View>
  );
}
