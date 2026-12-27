import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useWindowDimensions, View } from "react-native";
import {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { useQuery } from "@tanstack/react-query";

import AnimatedView from "./AnimatedView";
import AssetLogo from "./AssetLogo";
import ChainLogo from "./ChainLogo";
import Text from "./Text";
import cn from "../../utils/cn";
import { formatAmount } from "../../utils/useBridges";

import type { Bridge, Tracked } from "../../utils/useBridges";
import type { TFunction } from "i18next";

export default function BridgeBanner({ bridge, now }: { bridge: Tracked; now: number }) {
  const { t, i18n } = useTranslation();
  const size = useLogoSize();
  const { text } = palette(toneOf(bridge.state));
  const amount = formatAmount(bridge, i18n.language);
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  return (
    <>
      <View className="flex-row items-center gap-2 flex-wrap">
        <AssetLogo
          uri={bridge.toToken.logoURI}
          symbol={bridge.toToken.symbol}
          chainId={bridge.toToken.chainId ?? bridge.toChain}
          width={size}
          height={size}
        />
        <Text emphasized footnote className={cn("shrink-0", text)}>
          {bridge.quoted ? t("Transfer") : `${hidden ? "***" : amount} ${bridge.toToken.symbol}`}
        </Text>
        <View className="flex-row items-center gap-1" aria-hidden>
          <ChainLogo chainId={bridge.fromChain} size={size} />
          <Text footnote className={text}>
            →
          </Text>
          <ChainLogo chainId={bridge.toChain} size={size} />
        </View>
      </View>
      <View className="flex-1" />
      <Text footnote className={cn("shrink-0", text)} numberOfLines={1}>
        {short(bridge, now, t)}
      </Text>
    </>
  );
}

export function describe(
  bridge: Tracked,
  now: number,
  t: TFunction,
  name: (id: number) => string,
  language: string,
  hidden?: boolean,
) {
  const values = {
    amount: hidden ? "***" : formatAmount(bridge, language),
    symbol: bridge.toToken.symbol,
    from: name(bridge.fromChain),
    to: name(bridge.toChain),
  };
  switch (bridge.state) {
    case "pending":
      return t("{{amount}} {{symbol}} on its way from {{from}} to {{to}}, about {{minutes}} min", {
        ...values,
        minutes: minutesLeft(bridge, now),
      });
    case "unknown":
    case "waiting":
      return t("{{amount}} {{symbol}} on its way from {{from}} to {{to}}", values);
    case "late":
      return t("{{amount}} {{symbol}} from {{from}} is taking longer than usual", values);
    case "unconfirmed":
      return t("{{amount}} {{symbol}} from {{from}} to {{to}}, no update yet", values);
    case "refunding":
      return t("{{amount}} {{symbol}} from {{from}}, refunding your funds", values);
    case "failed":
      return t("{{amount}} {{symbol}} to {{to}} failed", values);
    case "refunded":
      if (bridge.quoted) {
        return bridge.wallet
          ? t("Transfer from {{from}} refunded to your wallet", values)
          : t("Transfer from {{from}} refunded to your account", values);
      }
      return bridge.wallet
        ? t("{{amount}} {{symbol}} refunded to your wallet", values)
        : t("{{amount}} {{symbol}} refunded to your account", values);
    case "partial":
      return bridge.quoted
        ? t("Transfer to {{to}} delivered with different tokens", values)
        : t("{{amount}} {{symbol}} delivered on {{to}} with different tokens", values);
  }
}

export function short(bridge: Tracked, now: number, t: TFunction) {
  switch (bridge.state) {
    case "pending":
      return t("~{{minutes}} min", { minutes: minutesLeft(bridge, now) });
    case "unknown":
      return t("In transit");
    case "waiting":
      return t("Arriving");
    case "late":
      return t("Delayed");
    case "unconfirmed":
      return t("No update");
    case "refunding":
      return t("Refunding");
    case "failed":
      return t("Failed");
    case "refunded":
      return t("Refunded");
    case "partial":
      return t("Other token");
  }
}

export function toneOf(state: Tracked["state"]): Tone {
  switch (state) {
    case "failed":
    case "refunding":
    case "refunded":
      return "error";
    case "late":
    case "unconfirmed":
      return "warning";
    case "partial":
      return "success";
    default:
      return "information";
  }
}

export function palette(tone: Tone) {
  switch (tone) {
    case "error":
      return { background: "bg-danger-soft", fill: "bg-danger", text: "text-danger-soft-foreground" };
    case "warning":
      return { background: "bg-warning-soft", fill: "bg-warning", text: "text-warning-soft-foreground" };
    case "success":
      return { background: "bg-success-soft", fill: "bg-success", text: "text-success-soft-foreground" };
    case "information":
      return { background: "bg-info-soft", fill: "bg-info", text: "text-info-soft-foreground" };
  }
}

export function useLogoSize() {
  const { fontScale } = useWindowDimensions();
  return Math.round(16 * Math.min(Math.max(fontScale, 1), 2));
}

export function minutesLeft({ timestamp, duration = 0 }: Bridge, now: number) {
  return Math.max(1, Math.ceil((timestamp + duration * 1000 - now) / 60_000));
}

export function progressOf({ state, timestamp, duration }: Tracked, now: number) {
  if (state === "unknown" || state === "refunding" || state === "late") return "indeterminate";
  if ((state !== "pending" && state !== "waiting") || !duration) return;
  const value = Math.max(0, (now - timestamp) / (duration * 1000));
  return value < 1 ? value : state === "waiting" ? "indeterminate" : 1;
}

export function Progress({
  className,
  value,
  duration,
  timestamp,
}: {
  className: string;
  duration?: number;
  timestamp?: number;
  value: "indeterminate" | number;
}) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const indeterminate = value === "indeterminate";
  const progress = useSharedValue(indeterminate ? 0 : value);
  const shimmer = useSharedValue(0);
  useEffect(() => {
    if (indeterminate) return;
    progress.value = value;
    if (reduced || !duration || timestamp === undefined || value >= 1) return;
    const remaining = Math.max(0, timestamp + duration * 1000 - Date.now());
    progress.value = withTiming(1, { duration: remaining, easing: Easing.linear });
  }, [duration, indeterminate, progress, reduced, timestamp, value]);
  useEffect(() => {
    if (reduced) return;
    shimmer.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }), -1);
  }, [reduced, shimmer]);
  const fill = useAnimatedStyle(/* istanbul ignore next */ () => ({ width: `${progress.value * 100}%` }));
  const glow = useAnimatedStyle(
    /* istanbul ignore next */ () => ({ transform: [{ translateX: `${shimmer.value * 433 - 100}%` }] }),
  );
  const segment = useAnimatedStyle(
    /* istanbul ignore next */ () => ({ transform: [{ translateX: `${shimmer.value * 357 - 100}%` }] }),
  );
  return (
    <View
      className="h-0.5 overflow-hidden"
      role="progressbar"
      aria-label={t("Progress")}
      aria-busy={indeterminate}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : Math.round(value * 100)}
    >
      <View className={cn("absolute inset-0 opacity-20", className)} />
      {indeterminate ? (
        <AnimatedView
          className={cn("absolute top-0 bottom-0 w-[28%] rounded-full", reduced ? "left-[35%]" : "left-0", className)}
          style={reduced ? undefined : segment}
        />
      ) : (
        <AnimatedView className={cn("absolute inset-y-0 left-0 overflow-hidden", className)} style={fill}>
          {!reduced && value < 1 && (
            <AnimatedView className="absolute top-0 bottom-0 left-0 w-[30%] bg-background opacity-50" style={glow} />
          )}
        </AnimatedView>
      )}
    </View>
  );
}

export type Tone = "error" | "information" | "success" | "warning";
