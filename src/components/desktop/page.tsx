import React from "react";
import { ScrollView, View } from "react-native";

import cn from "../../utils/cn";
import Header from "../shared/header";

import type { Topic } from "../shared/topic-sheet";

export default function Page({
  children,
  narrow = false,
  onBack,
  onEndReached,
  ref,
  title,
  topic,
  trailing,
}: {
  children: React.ReactNode;
  narrow?: boolean;
  onBack?: () => void;
  onEndReached?: () => void;
  ref?: React.Ref<React.ComponentRef<typeof ScrollView>>;
  title?: string;
  topic?: Topic;
  trailing?: React.ReactNode;
}) {
  return (
    <ScrollView
      ref={ref}
      className="size-full bg-background web:[scrollbar-gutter:stable]"
      contentContainerClassName={cn("mx-auto w-full pt-7 pb-24", narrow ? "max-w-145" : "max-w-315 px-3 web:wide:px-5")}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={64}
      onScroll={
        onEndReached &&
        (({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
          if (contentSize.height - contentOffset.y - layoutMeasurement.height < layoutMeasurement.height)
            onEndReached();
        })
      }
    >
      {title !== undefined && <Header title={title} topic={topic} trailing={trailing} onBack={onBack} />}
      <View>{children}</View>
    </ScrollView>
  );
}
