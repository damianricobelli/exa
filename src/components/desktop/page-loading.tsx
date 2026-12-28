import React from "react";
import { View } from "react-native";

import Page from "./page";
import useDesktop from "../../utils/use-desktop";
import LoadingRow from "../activity/loading-row";
import SafeView from "../shared/safe-view";
import Skeleton from "../shared/skeleton";

export default function PageLoading() {
  const desktop = useDesktop();
  const rows = Array.from({ length: 4 }, (_, index) => <LoadingRow key={index} />);
  if (desktop) {
    return (
      <Page>
        <View id="page-loading" className="mb-5 min-h-12 justify-center px-5">
          <Skeleton height={24} width={180} />
        </View>
        {rows}
      </Page>
    );
  }
  return (
    <SafeView id="page-loading" className="size-full bg-background">
      <View className="h-15" />
      {rows}
    </SafeView>
  );
}
