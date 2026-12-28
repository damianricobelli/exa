import React from "react";
import { View } from "react-native";

import useDesktop from "../../utils/use-desktop";
import Door from "../auth/door";
import SafeView from "../shared/safe-view";
import Skeleton from "../shared/skeleton";

export default function IntroLoading() {
  const desktop = useDesktop();
  const lines = (
    <>
      <Skeleton height={desktop ? 48 : 32} width="90%" />
      <Skeleton height={20} width="75%" />
      <View className="mt-6 gap-4 self-stretch">
        <Skeleton height={20} width="60%" />
        <Skeleton height={20} width="50%" />
      </View>
    </>
  );
  if (desktop) {
    return (
      <Door business footer={<View />}>
        <View className="w-110 max-w-full gap-4">{lines}</View>
      </Door>
    );
  }
  return (
    <SafeView className="size-full bg-background">
      <View className="h-15" />
      <View className="gap-3 px-5 pt-4">{lines}</View>
    </SafeView>
  );
}
