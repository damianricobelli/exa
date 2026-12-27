import React from "react";
import { ScrollView } from "react-native";

import SafeView from "./SafeView";
import useInsets from "../../utils/useInsets";

export default function ResultView({
  children,
  stickyHeader = false,
}: {
  children: React.ReactNode;
  stickyHeader?: boolean;
}) {
  const insets = useInsets();
  return (
    <SafeView className="size-full pb-0">
      <ScrollView
        className="px-5 py-4"
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={stickyHeader ? [0] : undefined}
        stickyHeaderHiddenOnScroll={stickyHeader}
        contentContainerClassName="grow flex-col justify-between gap-5"
        contentContainerStyle={{ paddingBottom: insets.bottom }}
      >
        {children}
      </ScrollView>
    </SafeView>
  );
}
