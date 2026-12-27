import React, { memo, use, useCallback, useDeferredValue, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { PixelRatio, useWindowDimensions, View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { useFocusEffect } from "expo-router";

import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useQuery } from "@tanstack/react-query";

import ActivityItem from "./ActivityItem";
import Empty from "./Empty";
import Filters from "./Filters";
import Loading from "./Loading";
import activityFilter, { type Filter } from "../../utils/activityFilter";
import formatDay from "../../utils/formatDay";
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
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search);
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const matches = useMemo(() => activity?.filter(activityFilter(filter, query)), [activity, filter, query]);

  const layout = useMemo(() => {
    const events = matches?.slice(0, limit) ?? [];
    const items: ActivityItemType[] = [];
    const stickies: number[] = [];
    const dateHeight = PixelRatio.roundToNearestPixel(21 * fontScale) + 16;
    let currentDate: string | undefined;

    for (const [index, event] of events.entries()) {
      const date = formatDay(event.timestamp, language, t);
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
  }, [fontScale, language, limit, matches, t]);
  const empty = !isPending && !activity?.length;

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
      <View className="flex-1 gap-4">
        <Text role="heading" title2 emphasized className="px-4 pt-4">
          {t("Activity")}
        </Text>
        {!empty && (
          <Filters
            filter={filter}
            search={search}
            onFilter={(value) => {
              selectionAsync().catch(reportError);
              setLimit(page);
              setFilter(value);
              listRef.current?.scrollToOffset({ offset: 0 });
            }}
            onSearch={(value) => {
              setLimit(page);
              setSearch(value);
            }}
          />
        )}
        <FlashList<ActivityItemType>
          ref={listRef}
          maintainVisibleContentPosition={{ disabled: true }}
          contentContainerStyle={{
            flexGrow: 1,
            paddingBottom: use(TabBarContext),
          }}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl onRefresh={refresh} reloads />}
          ListHeaderComponent={<ListHeader />}
          ListEmptyComponent={
            isPending ? (
              <Loading dateHeight={layout.dateHeight} />
            ) : activity?.length ? (
              <Text subHeadline role="status" className="px-4 py-8 text-center text-muted">
                {t("Nothing matches your search.")}
              </Text>
            ) : (
              <Empty />
            )
          }
          data={layout.items}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          getItemType={getItemType}
          onEndReachedThreshold={1}
          onEndReached={() => setLimit((current) => (matches && current < matches.length ? current + page : current))}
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

const ListHeader = memo(function ListHeader() {
  return (
    <View>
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
  refreshNetworks().catch(reportError);
  return queryClient.invalidateQueries({ queryKey: ["activity"], exact: true });
}

function renderItem({ item }: { item: ActivityItemType }) {
  if (item.type === "header") return <HeaderRow date={item.date} height={item.height} />;
  return <MemoizedActivityItem grouped item={item.event} height={item.height} isLast={item.isLast} />;
}

function getItemType(item: ActivityItemType) {
  return item.type;
}

function keyExtractor(item: ActivityItemType) {
  return item.type === "header" ? `header-${item.date}` : `event-${item.event.id}`;
}

const MemoizedActivityItem = memo(ActivityItem);
MemoizedActivityItem.displayName = "MemoizedActivityItem";
