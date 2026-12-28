import React, { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AccessibilityInfo, Pressable, View } from "react-native";
import { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { usePathname } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import AnimatedView from "./animated-view";
import Spinner from "./spinner";
import Text from "./text";
import { CloudOff } from "../../generated/icons/cloud-off";
import { RefreshCw } from "../../generated/icons/refresh-cw";
import { WifiOff } from "../../generated/icons/wifi-off";
import { X } from "../../generated/icons/x";
import cn from "../../utils/cn";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { request } from "../../utils/update";
import useDesktop from "../../utils/use-desktop";
import useInsets from "../../utils/use-insets";
import useOnline from "../../utils/use-online";

export default function OfflineBanner({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { top } = useInsets();
  const home = usePathname() === "/";
  const online = useOnline();
  const { data: internet = false } = useQuery<boolean>({ queryKey: ["banner", "internet"] });
  const { data: pending = false } = useQuery<boolean>({ queryKey: ["update", "pending"] });
  const { data: held = false } = useQuery<boolean>({ queryKey: ["update", "held"] });
  const [reloading, setReloading] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const update = online && pending && !held && !dismissed;
  const shown = update || (!online && !home);
  const text = update
    ? reloading
      ? t("Updating Exa")
      : t("New version of Exa")
    : internet
      ? t("Can't reach Exa")
      : t("No internet connection");
  const Icon = update ? RefreshCw : internet ? CloudOff : WifiOff;
  const color = update ? "text-accent-soft-foreground" : "text-foreground";
  const { data: height = 0 } = useQuery<number>({ queryKey: ["banner"] });
  useEffect(() => {
    if (shown) AccessibilityInfo.announceForAccessibility(text);
    else queryClient.setQueryData(["banner"], 0);
  }, [shown, text]);
  const offset = useSharedValue(0);
  const floating = useDesktop() && update;
  const target = shown && !floating ? height : 0;
  useEffect(() => {
    offset.value = withTiming(target);
  }, [offset, target]);
  const spacer = useAnimatedStyle(/* istanbul ignore next */ () => ({ height: offset.value }));
  return (
    <View className="flex-1">
      <AnimatedView style={spacer} />
      <View className="flex-1">{children}</View>
      {shown && (
        <AnimatedView
          nativeID={update ? "update" : undefined}
          role={update ? "status" : "alert"}
          entering={FadeIn}
          exiting={FadeOut}
          className={cn(
            "absolute inset-x-0 top-0",
            update
              ? "bg-accent-soft web:desktop:inset-x-auto web:desktop:top-auto web:desktop:bottom-5 web:desktop:left-[calc(50%+36px)] web:desktop:z-30 web:desktop:w-110 web:desktop:-translate-x-1/2 web:desktop:rounded-2xl web:desktop:shadow-popover web:wide:left-[calc(50%+118px)]"
              : "bg-surface",
          )}
          style={{ paddingTop: top }}
          onLayout={({ nativeEvent }) => {
            if (nativeEvent.layout.height - top !== height) {
              queryClient.setQueryData(["banner"], nativeEvent.layout.height - top);
            }
          }}
        >
          <View className={cn("flex-row items-center gap-3 pr-2.5 pl-5", update ? "h-18 web:desktop:h-14" : "h-11")}>
            {reloading ? <Spinner className={color} /> : <Icon size={20} className={color} />}
            <Text footnote emphasized className={cn("flex-1", color)}>
              {text}
            </Text>
            {update && !reloading && (
              <>
                <Pressable
                  role="button"
                  hitSlop={4}
                  className="h-9 justify-center rounded-full bg-accent-soft-foreground/14 px-3.5 active:opacity-70"
                  onPress={() => {
                    setReloading(true);
                    request()
                      .then((reloaded) => {
                        if (!reloaded) setReloading(false);
                      })
                      .catch((error: unknown) => {
                        setReloading(false);
                        reportError(error);
                      });
                  }}
                >
                  <Text footnote emphasized className={color}>
                    {t("Update")}
                  </Text>
                </Pressable>
                <Pressable
                  role="button"
                  aria-label={t("Dismiss")}
                  className="-ml-2 size-11 items-center justify-center active:opacity-70"
                  onPress={() => {
                    setDismissed(true);
                  }}
                >
                  <X size={20} className={color} />
                </Pressable>
              </>
            )}
          </View>
        </AnimatedView>
      )}
    </View>
  );
}
