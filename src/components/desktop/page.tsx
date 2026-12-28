import React from "react";
import { ScrollView, View } from "react-native";

import cn from "../../utils/cn";
import Header from "../shared/header";

import type { Topic } from "../shared/topic-sheet";

export default function Page({
  children,
  footer,
  onBack,
  onEndReached,
  ref,
  title,
  topic,
  trailing,
  width = "page",
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  onBack?: () => void;
  onEndReached?: () => void;
  ref?: React.Ref<React.ComponentRef<typeof ScrollView>>;
  title?: string;
  topic?: Topic;
  trailing?: React.ReactNode;
  width?: keyof typeof widths;
}) {
  return (
    <ScrollView
      ref={ref}
      className="size-full bg-background web:[scrollbar-gutter:stable]"
      contentContainerClassName={cn("mx-auto min-h-full w-full px-3 pt-7 pb-8 web:wide:px-5", widths[width])}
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
      {!!footer && <View className="mt-auto max-w-260 px-5 pt-16">{footer}</View>}
    </ScrollView>
  );
}

const widths = { page: "max-w-315", narrow: "max-w-151" };
