import React, { memo, use, useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { PixelRatio, useWindowDimensions, View } from "react-native";

import { useFocusEffect } from "expo-router";

import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

import ActivityItem from "./ActivityItem";
import Empty from "./Empty";
import Loading from "./Loading";
import { refreshNetworks } from "../../utils/networkOptions";
import queryClient, { type ActivityItem as ActivityEvent } from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import useTabPress from "../../utils/useTabPress";
import TabBarContext from "../context/TabBarContext";
import ProcessingBalanceBanner from "../shared/ProcessingBalanceBanner";
import ProposalBanner from "../shared/ProposalBanner";
import RefreshControl from "../shared/RefreshControl";
import SafeView from "../shared/SafeView";
import Text from "../shared/Text";

export default function Activity() {
  const { data: activity, isPending } = useQuery<ActivityEvent[]>({ queryKey: ["activity"] });
  const { fontScale } = useWindowDimensions();
  const [limit, setLimit] = useState(page);

  const layout = useMemo(() => {
    const events = activity?.slice(0, limit) ?? [];
    const items: ActivityItemType[] = [];
    const stickies: number[] = [];
    const dateHeight = PixelRatio.roundToNearestPixel(21 * fontScale) + 16;
    let currentDate: string | undefined;

    for (const [index, event] of events.entries()) {
      const date = format(event.timestamp, "yyyy-MM-dd");
      if (date !== currentDate) {
        stickies.push(items.length);
        items.push({ type: "header", date, height: dateHeight });
        currentDate = date;
      }
      const isLast = index === events.length - 1;
      const rowHeight = PixelRatio.roundToNearestPixel(Math.max(40, 38 * fontScale + 4)) + (isLast ? 24 : 16);
      items.push({ type: "event", event, height: rowHeight, isLast });
    }

    return { items, stickies, dateHeight };
  }, [activity, fontScale, limit]);
  const filled = layout.items.length > 0 || isPending;

  const listRef = useRef<FlashListRef<ActivityItemType>>(null);
  useFocusEffect(
    useCallback(() => {
      queryClient.invalidateQueries({ queryKey: ["activity"], exact: true }).catch(reportError);
    }, []),
  );
  useTabPress("activity", () => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
    refresh()
      .then(() => setLimit(page))
      .catch(reportError);
  });

  return (
    <SafeView className="size-full pb-0 bg-background">
      <View className="size-full gap-6 flex-1 bg-background">
        <View className="absolute top-0 h-1/2 bg-background inset-x-0" />
        <FlashList<ActivityItemType>
          ref={listRef}
          maintainVisibleContentPosition={{ disabled: true }}
          contentContainerStyle={{
            flexGrow: 1,
            paddingBottom: use(TabBarContext),
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl onRefresh={refresh} reloads />}
          ListHeaderComponent={<ListHeader title={filled} />}
          ListEmptyComponent={isPending ? <Loading dateHeight={layout.dateHeight} /> : <Empty />}
          data={layout.items}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          getItemType={getItemType}
          onEndReachedThreshold={1}
          onEndReached={() => setLimit((current) => (activity && current < activity.length ? current + page : current))}
          stickyHeaderIndices={layout.stickies}
        />
      </View>
    </SafeView>
  );
}

const page = 40;

type ActivityItemType =
  | { date: string; height: number; type: "header" }
  | { event: ActivityEvent; height: number; isLast: boolean; type: "event" };

const ListHeader = memo(function ListHeader({ title }: { title: boolean }) {
  const { t } = useTranslation();
  return (
    <View>
      {title && (
        <View className="p-4 bg-background">
          <Text className="text-[20px] font-semibold">{t("All Activity")}</Text>
        </View>
      )}
      <ProposalBanner />
      <ProcessingBalanceBanner />
    </View>
  );
});
ListHeader.displayName = "ListHeader";

const HeaderRow = memo(function HeaderRow({ date, height }: { date: string; height: number }) {
  return (
    <View className="px-4 py-2 bg-background" style={{ height }}>
      <Text subHeadline className="text-muted">
        {date}
      </Text>
    </View>
  );
});
HeaderRow.displayName = "HeaderRow";

function refresh() {
  return Promise.all([queryClient.invalidateQueries({ queryKey: ["activity"], exact: true }), refreshNetworks()]);
}

function renderItem({ item }: { item: ActivityItemType }) {
  if (item.type === "header") return <HeaderRow date={item.date} height={item.height} />;
  return <MemoizedActivityItem item={item.event} height={item.height} isLast={item.isLast} />;
}

function getItemType(item: ActivityItemType) {
  return item.type;
}

function keyExtractor(item: ActivityItemType) {
  return item.type === "header" ? `header-${item.date}` : `event-${item.event.id}`;
}

const MemoizedActivityItem = memo(ActivityItem);
MemoizedActivityItem.displayName = "MemoizedActivityItem";
