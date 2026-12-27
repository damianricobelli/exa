import React from "react";
import { ScrollView, View } from "react-native";

import Header from "../shared/Header";

import type { Topic } from "../shared/TopicSheet";

export default function Page({
  children,
  onBack,
  onEndReached,
  ref,
  title,
  topic,
  trailing,
}: {
  children: React.ReactNode;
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
      contentContainerClassName="mx-auto w-full max-w-315 px-3 pt-7 pb-24 web:wide:px-5"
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
