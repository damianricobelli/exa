import React, { memo, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";
import { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";

import { selectionAsync } from "expo-haptics";
import { useRouter } from "expo-router";
import Head from "expo-router/head";
import { TabSlot, TabTrigger, useTabsWithTriggers } from "expo-router/build/ui";

import { useQuery } from "@tanstack/react-query";

import TabBarContext from "../../../components/context/TabBarContext";
import { availabilityOptions } from "../../../components/qr/RateSheet";
import AnimatedView from "../../../components/shared/AnimatedView";
import StatusIndicator from "../../../components/shared/StatusIndicator";
import Text from "../../../components/shared/Text";
import { ArrowLeftRight } from "../../../generated/icons/ArrowLeftRight";
import { CreditCard } from "../../../generated/icons/CreditCard";
import { History } from "../../../generated/icons/History";
import { Home } from "../../../generated/icons/Home";
import { QrCode } from "../../../generated/icons/QrCode";
import cn from "../../../utils/cn";
import reportError from "../../../utils/reportError";
import { reload } from "../../../utils/update";
import useInsets from "../../../utils/useInsets";
import useIsBusiness from "../../../utils/useIsBusiness";
import usePendingOperations from "../../../utils/usePendingOperations";
import { emitTabPress } from "../../../utils/useTabPress";
import useTimeZone from "../../../utils/useTimeZone";

const tabs = [
  { name: "index", title: "Home", href: "/", Icon: Home },
  { name: "transfer", title: "Transfer", href: "/transfer", Icon: ArrowLeftRight },
  { name: "card", title: "Card", href: "/card", Icon: CreditCard },
  { name: "activity", title: "Activity", href: "/activity", Icon: History },
] as const;

export default function HomeLayout() {
  const { NavigationContent, state } = useTabsWithTriggers({
    triggers: tabs.map(({ name, href }) => ({ type: "internal", name, href })),
  });
  const [height, setHeight] = useState(0);
  return (
    <>
      {Platform.OS === "web" && (
        <Head>
          <title>Exa App</title>
          <meta name="description" content="Exactly what finance should be today" />
        </Head>
      )}
      <NavigationContent>
        <View className="flex-1 bg-background">
          <TabBarContext value={height}>
            <TabSlot style={{ flex: 1 }} />
          </TabBarContext>
          <TabBar
            focused={tabs.findIndex(({ name }) => name === state.routes[state.index]?.name)}
            onHeight={setHeight}
          />
        </View>
      </NavigationContent>
    </>
  );
}

const TabBar = memo(function TabBar({ focused, onHeight }: { focused: number; onHeight: (height: number) => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const business = useIsBusiness();
  const { data: pay } = useQuery({ ...availabilityOptions(useTimeZone()), enabled: !business });
  const insets = useInsets();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const position = useSharedValue(focused);
  useEffect(() => {
    if (focused === -1) return;
    position.value = reduced ? focused : withSpring(focused, { duration: 265, dampingRatio: 1 });
  }, [focused, position, reduced]);
  const indicator = useAnimatedStyle(
    /* istanbul ignore next */ () => ({ transform: [{ translateX: (position.value * width) / tabs.length }] }),
  );
  return (
    <View
      className="absolute inset-x-0 bottom-0"
      style={{ paddingLeft: insets.left, paddingRight: insets.right, paddingBottom: Math.max(insets.bottom, 16) }}
      pointerEvents="box-none"
      onLayout={({ nativeEvent }) => {
        if (nativeEvent.layout.height > 0) onHeight(nativeEvent.layout.height);
      }}
    >
      <View className="mx-4 flex-row items-center gap-2.5" pointerEvents="box-none">
        <View className="h-16 flex-1 rounded-full bg-surface p-1">
          <View
            role="tablist"
            className="flex-1 flex-row"
            onLayout={({ nativeEvent }) => {
              setWidth(nativeEvent.layout.width);
            }}
          >
            {focused !== -1 && width > 0 && (
              <AnimatedView
                className="absolute inset-y-0 rounded-full bg-surface-secondary"
                style={[{ width: width / tabs.length }, indicator]}
              />
            )}
            {tabs.map(({ name, title, href, Icon }, index) => (
              <TabTrigger
                key={name}
                name={name}
                href={href}
                role="tab"
                aria-label={t(title)}
                aria-selected={index === focused}
                hitSlop={{ top: 4, bottom: 4 }}
                style={{ flex: 1 }}
                onPress={() => {
                  selectionAsync().catch(reportError);
                  (index === focused ? reload() : Promise.resolve(false))
                    .then((reloaded) => {
                      if (!reloaded) emitTabPress(name);
                    })
                    .catch(reportError);
                }}
              >
                <View className="flex-1 items-center justify-center gap-0.5">
                  <View>
                    {name === "activity" && !banners.has(tabs[focused]?.name ?? "") && <Pending />}
                    <Icon
                      size={22}
                      strokeWidth={1.75}
                      className={index === focused ? "text-foreground" : "text-muted"}
                    />
                  </View>
                  <Text
                    caption2
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                    className={cn(index === focused ? "text-foreground" : "text-muted")}
                  >
                    {t(title)}
                  </Text>
                </View>
              </TabTrigger>
            ))}
          </View>
        </View>
        {!business && (pay?.available === true || pay?.step !== undefined) && (
          <Pressable
            role="button"
            className="size-16 items-center justify-center rounded-full bg-accent transition-transform active:scale-95 active:bg-accent-hover"
            aria-label={t("Pay with QR")}
            onPress={() => {
              selectionAsync().catch(reportError);
              router.push(pay.available ? "/qr" : "/qr/setup");
            }}
          >
            <QrCode size={28} strokeWidth={1.75} className="text-accent-foreground" />
          </Pressable>
        )}
      </View>
    </View>
  );
});

const banners = new Set(["index", "activity"]);

function Pending() {
  const { pending } = usePendingOperations();
  return pending > 0 ? <StatusIndicator type="notification" /> : null;
}
