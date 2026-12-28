import React, { memo, use, useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { PixelRatio, useWindowDimensions, View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { useFocusEffect, useLocalSearchParams } from "expo-router";

import { FlashList, type FlashListRef } from "@shopify/flash-list";

import ActivityItem from "./activity-item";
import ActivitySheet, { localAmount } from "./activity-sheet";
import Empty from "./empty";
import Filters from "./filters";
import Loading from "./loading";
import { Search } from "../../generated/icons/search";
import activityFilter, { type Filter } from "../../utils/activity-filter";
import formatDay from "../../utils/format-day";
import { refreshNetworks } from "../../utils/network-options";
import queryClient, { type ActivityItem as ActivityEvent } from "../../utils/query-client";
import reportError from "../../utils/report-error";
import useActivity from "../../utils/use-activity";
import useDesktop from "../../utils/use-desktop";
import useRecipients from "../../utils/use-recipients";
import useScrolled from "../../utils/use-scrolled";
import useTabPress from "../../utils/use-tab-press";
import PaneContext from "../context/pane-context";
import TabBarContext from "../context/tab-bar-context";
import Page from "../desktop/page";
import Split, { Sticky } from "../desktop/split";
import EmptyState from "../shared/empty-state";
import PendingNotice from "../shared/pending-notice";
import ProcessingBalanceBanner from "../shared/processing-balance-banner";
import RefreshControl from "../shared/refresh-control";
import SafeView from "../shared/safe-view";
import SensitiveButton from "../shared/sensitive-button";
import Text from "../shared/text";
import TextButton from "../shared/text-button";
import TitleBar, { LargeTitle } from "../shared/title-bar";

export default function Activity() {
  const { data: activity, isPending } = useActivity();
  const desktop = useDesktop();
  const split = useDesktop("split");
  const { activity: selected } = useLocalSearchParams();
  const { fontScale } = useWindowDimensions();
  const [limit, setLimit] = useState(page);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const recipients = useRecipients();
  const matches = useMemo(
    () => activity?.filter(activityFilter(filter, search, (item) => recipients(item)?.name)),
    [activity, filter, recipients, search],
  );

  const layout = useMemo(() => {
    const events = matches?.slice(0, limit) ?? [];
    const items: ActivityItemType[] = [];
    const dateHeight = PixelRatio.roundToNearestPixel(20 * fontScale) + 24;
    let currentDate: string | undefined;

    for (const event of events) {
      const date = formatDay(event.timestamp, language, t);
      if (date !== currentDate) {
        items.push({ type: "header", date, height: dateHeight });
        currentDate = date;
      }
      items.push({ type: "event", event, height: Math.max(60, PixelRatio.roundToNearestPixel(60 * fontScale)) });
    }

    return { items, dateHeight };
  }, [fontScale, language, limit, matches, t]);
  const noResults = (
    <EmptyState
      icon={Search}
      title={t("No results")}
      description={search ? t("There's no activity with “{{search}}”.", { search }) : undefined}
    >
      {!!search && (
        <TextButton
          footnote
          onPress={() => {
            setSearch("");
          }}
        >
          {t("Clear search")}
        </TextButton>
      )}
    </EmptyState>
  );
  const empty = !isPending && !activity?.length;

  const { onScroll, scrolled } = useScrolled();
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

  if (desktop) {
    const localized = layout.items.some((item) => item.type === "event" && !!localAmount(item.event, language));
    const chosen = (matches?.find(({ id }) => id === selected) ?? matches?.[0])?.id;
    return (
      <Page
        title={t("Activity")}
        trailing={!empty && <SensitiveButton />}
        onEndReached={() => {
          setLimit((current) => (matches && current < matches.length ? current + page : current));
        }}
      >
        {empty ? (
          <Empty />
        ) : (
          <Split
            aside={
              split &&
              !!chosen && (
                <Sticky>
                  <View className="web:max-h-[calc(100vh-48px)] web:overflow-y-auto web:rounded-panel">
                    <PaneContext value="pane">
                      <ActivitySheet key={chosen} fallback={chosen} />
                    </PaneContext>
                  </View>
                </Sticky>
              )
            }
          >
            <Filters
              filter={filter}
              search={search}
              onFilter={(value) => {
                setLimit(page);
                setFilter(value);
              }}
              onSearch={(value) => {
                setLimit(page);
                setSearch(value);
              }}
            />
            <ListHeader />
            {isPending ? (
              <Loading dateHeight={layout.dateHeight} />
            ) : layout.items.length === 0 ? (
              noResults
            ) : (
              layout.items.map((item) =>
                item.type === "header" ? (
                  <HeaderRow key={item.date} date={item.date} height={item.height} />
                ) : (
                  <MemoizedActivityItem
                    key={item.event.id}
                    columns="activity"
                    localized={localized}
                    item={item.event}
                    selected={split && item.event.id === chosen}
                  />
                ),
              )
            )}
          </Split>
        )}
        {!split && <ActivitySheet />}
      </Page>
    );
  }
  return (
    <SafeView className="size-full pb-0 bg-background">
      <TitleBar title={t("Activity")} scrolled={scrolled} />
      <View className="flex-1">
        <FlashList<ActivityItemType>
          ref={listRef}
          maintainVisibleContentPosition={{ disabled: true }}
          contentContainerStyle={{
            flexGrow: 1,
            paddingBottom: use(TabBarContext),
          }}
          scrollEventThrottle={32}
          onScroll={onScroll}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl onRefresh={refresh} reloads />}
          ListHeaderComponent={
            <View>
              <LargeTitle>{t("Activity")}</LargeTitle>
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
              <ListHeader />
            </View>
          }
          ListEmptyComponent={
            isPending ? <Loading dateHeight={layout.dateHeight} /> : activity?.length ? noResults : <Empty />
          }
          data={layout.items}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          getItemType={getItemType}
          onEndReachedThreshold={1}
          onEndReached={() => setLimit((current) => (matches && current < matches.length ? current + page : current))}
        />
      </View>
      <ActivitySheet />
    </SafeView>
  );
}

const page = 40;

type ActivityItemType =
  { date: string; height: number; type: "header" } | { event: ActivityEvent; height: number; type: "event" };

const ListHeader = memo(function ListHeader() {
  return (
    <View>
      <View className="gap-2 px-5 pb-2 empty:hidden">
        <PendingNotice />
        <ProcessingBalanceBanner />
      </View>
    </View>
  );
});
ListHeader.displayName = "ListHeader";

const HeaderRow = memo(function HeaderRow({ date, height }: { date: string; height: number }) {
  return (
    <View className="justify-end bg-background px-5 web:desktop:pb-2" style={{ height }}>
      <Text footnote className="text-muted">
        {date}
      </Text>
    </View>
  );
});
HeaderRow.displayName = "HeaderRow";

function refresh() {
  refreshNetworks().catch(reportError);
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ["activity"], exact: true }),
    queryClient.invalidateQueries({ queryKey: ["conversions"] }),
  ]);
}

function renderItem({ item }: { item: ActivityItemType }) {
  if (item.type === "header") return <HeaderRow date={item.date} height={item.height} />;
  return <MemoizedActivityItem item={item.event} height={item.height} />;
}

function getItemType(item: ActivityItemType) {
  return item.type;
}

function keyExtractor(item: ActivityItemType) {
  return item.type === "header" ? `header-${item.date}` : `event-${item.event.id}`;
}

const MemoizedActivityItem = memo(ActivityItem);
MemoizedActivityItem.displayName = "MemoizedActivityItem";
