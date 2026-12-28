import React, { memo, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";
import { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";

import { selectionAsync } from "expo-haptics";
import { useRouter } from "expo-router";
import Head from "expo-router/head";
import { TabSlot, TabTrigger, useTabsWithTriggers } from "expo-router/ui";

import { useQuery } from "@tanstack/react-query";

import TabBarContext from "../../../components/context/tab-bar-context";
import { availabilityOptions } from "../../../components/qr/rate-sheet";
import AnimatedView from "../../../components/shared/animated-view";
import Text from "../../../components/shared/text";
import { ArrowLeftRight } from "../../../generated/icons/arrow-left-right";
import { CreditCard } from "../../../generated/icons/credit-card";
import { History } from "../../../generated/icons/history";
import { Home } from "../../../generated/icons/home";
import { QrCode } from "../../../generated/icons/qr-code";
import cn from "../../../utils/cn";
import reportError from "../../../utils/report-error";
import { reload } from "../../../utils/update";
import useDesktop from "../../../utils/use-desktop";
import useInsets from "../../../utils/use-insets";
import useIsBusiness from "../../../utils/use-is-business";
import { emitTabPress } from "../../../utils/use-tab-press";
import useTimeZone from "../../../utils/use-time-zone";

const tabs = [
  { name: "index", title: "Home", href: "/", Icon: Home },
  { name: "transfer", title: "Transfer", href: "/transfer", Icon: ArrowLeftRight },
  { name: "card", title: "Card", href: "/card", Icon: CreditCard },
  { name: "activity", title: "Activity", href: "/activity", Icon: History },
] as const;

export default function HomeLayout() {
  // eslint-disable-next-line @eslint-react/static-components -- expo router returns a stable component
  const { NavigationContent, state } = useTabsWithTriggers({
    triggers: tabs.map(({ name, href }) => ({ type: "internal", name, href })),
  });
  const [height, setHeight] = useState(0);
  const desktop = useDesktop();
  return (
    <>
      {Platform.OS === "web" && (
        <Head>
          <title>Exa App</title>
          <meta name="description" content="Exactly what finance should be today" />
        </Head>
      )}
      {/* eslint-disable-next-line @eslint-react/static-components */}
      <NavigationContent>
        <View className="flex-1 bg-background">
          <TabBarContext value={desktop ? 96 : height}>
            <TabSlot style={{ flex: 1 }} />
          </TabBarContext>
          {!desktop && (
            <TabBar
              focused={tabs.findIndex(({ name }) => name === state.routes[state.index]?.name)}
              onHeight={setHeight}
            />
          )}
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
  const margin = Platform.OS === "android" ? 16 : Math.max(insets.bottom - 13, 12);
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
      style={{
        paddingLeft: insets.left + margin,
        paddingRight: insets.right + margin,
        paddingBottom: Platform.OS === "android" ? insets.bottom + 8 : margin,
      }}
      pointerEvents="box-none"
      onLayout={({ nativeEvent }) => {
        if (nativeEvent.layout.height > 0) onHeight(nativeEvent.layout.height + 12);
      }}
    >
      <View
        className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-background from-45% to-background/0"
        pointerEvents="none"
      />
      <View className="flex-row items-center gap-2" pointerEvents="box-none">
        <View className="h-15.5 flex-1 rounded-full border border-rim bg-bar p-[3px] shadow-bar">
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
                  <Icon size={23} className={index === focused ? "text-foreground" : "text-muted"} />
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
            className="size-15.5 items-center justify-center rounded-full bg-accent transition-transform active:scale-[0.97]"
            aria-label={t("Pay with QR")}
            onPress={() => {
              selectionAsync().catch(reportError);
              router.navigate(pay.available ? "/qr" : "/qr/setup");
            }}
          >
            <QrCode size={26} className="text-accent-foreground" />
          </Pressable>
        )}
      </View>
    </View>
  );
});
