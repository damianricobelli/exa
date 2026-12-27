import React from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, useWindowDimensions, View } from "react-native";
import { FadeIn, FadeOut } from "react-native-reanimated";

import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import AssetLogo from "./AssetLogo";
import BridgeBanner, {
  describe,
  minutesLeft,
  palette,
  Progress,
  progressOf,
  toneOf,
  useLogoSize,
} from "./BridgeBanner";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import cn from "../../utils/cn";
import useBridges, { useChainName } from "../../utils/useBridges";
import useNow from "../../utils/useNow";
import usePendingOperations from "../../utils/usePendingOperations";
import useProposalPayee from "../../utils/useProposalPayee";
import waitOf from "../../utils/waitOf";
import AnimatedView from "../shared/AnimatedView";
import Text from "../shared/Text";

function ProposalBanner() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const name = useChainName();
  const size = useLogoSize();
  const { width } = useWindowDimensions();
  const {
    count: requests,
    proposals: { data: proposals },
  } = usePendingOperations();
  const upcoming = proposals.toSorted((a, b) => Number(a.unlock - b.unlock)).at(-1);
  const second = useNow(!!upcoming);
  const wait = upcoming && waitOf(upcoming.unlock, second, t);
  const { bridges, now } = useBridges();
  const payee = useProposalPayee(proposals.length === 1 && requests === 1 ? proposals[0]?.proposal : undefined);
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  if (requests + bridges.length === 0) return null;
  const [single] = bridges.length === 1 && requests === 0 ? bridges : [];
  const failed = bridges.filter(({ state }) => state === "failed").length;
  const refunded = bridges.filter(({ state }) => state === "refunded").length;
  const partial = bridges.filter(({ state }) => state === "partial").length;
  const settled = failed + refunded + partial;
  const open = bridges.filter(({ state }) => state !== "failed" && state !== "refunded" && state !== "partial");
  const strip = open.length > 0 ? open : bridges;
  const count = requests + bridges.length - settled;
  const late = bridges.some(({ state }) => state === "late");
  const [last] = bridges
    .filter(({ state, duration }) => (state === "pending" || state === "waiting") && duration)
    .sort((a, b) => b.timestamp + (b.duration ?? 0) * 1000 - a.timestamp - (a.duration ?? 0) * 1000);
  const tracked = single ?? last;
  const tones = new Set(bridges.map(({ state }) => toneOf(state)));
  const { background, fill, text } = palette(
    (["error", "warning", "success"] as const).find((tone) => tones.has(tone)) ?? "information",
  );
  const sending =
    payee && bridges.length === 0
      ? payee.amount
        ? t("Sending {{amount}} to {{name}}", { amount: hidden ? "***" : payee.amount, name: payee.name })
        : t("Sending to {{name}}", { name: payee.name })
      : undefined;
  const progress = tracked && progressOf(tracked, now);
  const right = failed
    ? t("{{count}} failed", { count: failed })
    : refunded
      ? t("{{count}} refunded", { count: refunded })
      : partial
        ? t("{{count}} other token", { count: partial })
        : late
          ? t("Delayed")
          : last
            ? t("~{{minutes}} min", { minutes: minutesLeft(last, now) })
            : wait?.text;
  return (
    <AnimatedView entering={FadeIn} exiting={FadeOut} className={background}>
      <Pressable
        role="button"
        {...(Platform.OS === "web" && { "aria-live": "polite" as const })}
        aria-label={`${t("Pending operations")}, ${
          sending ??
          (single
            ? describe(single, now, t, name, i18n.language, hidden)
            : count === 0
              ? t("{{count}} transfers to review", { count: settled })
              : last && !settled && !late
                ? t("{{count}} pending operations, the last arrives in about {{minutes}} min", {
                    count,
                    minutes: minutesLeft(last, now),
                  })
                : [t("{{count}} pending operations", { count }), settled ? right : undefined]
                    .filter(Boolean)
                    .join(", "))
        }`}
        onPress={() => {
          router.push("/pending-proposals");
        }}
      >
        <View className="flex-row items-center gap-2 min-h-11 py-1 px-4">
          {single ? (
            <BridgeBanner bridge={single} now={now} />
          ) : (
            <>
              {bridges.length > 0 && (
                <View className="flex-row items-center">
                  {strip
                    .toReversed()
                    .slice(0, 3)
                    .map(({ id, toToken, toChain }, index, logos) => (
                      <View
                        key={id}
                        className={cn("rounded-full p-[1.5px]", background, index && "-ml-1")}
                        style={{ zIndex: logos.length - index }}
                      >
                        <AssetLogo
                          uri={toToken.logoURI}
                          symbol={toToken.symbol}
                          chainId={toToken.chainId ?? toChain}
                          width={size}
                          height={size}
                        />
                      </View>
                    ))}
                  {strip.length > 3 && (
                    <Text caption2 emphasized className={cn("ml-1", text)}>
                      {`+${strip.length - 3}`}
                    </Text>
                  )}
                </View>
              )}
              <Text emphasized footnote numberOfLines={1} className={cn("shrink", text)}>
                {sending ??
                  (count === 0
                    ? t("To review → {{count}}", { count: settled })
                    : width < 360
                      ? t("{{count}} pending", { count })
                      : t("{{count}} pending operations", { count }))}
              </Text>
              <View className="flex-1" />
              {right && (
                <Text footnote className={cn("shrink-0", text)}>
                  {right}
                </Text>
              )}
              <ChevronRight size={16} className={text} />
            </>
          )}
        </View>
        {progress !== undefined && tracked && (
          <Progress className={fill} value={progress} duration={tracked.duration} timestamp={tracked.timestamp} />
        )}
      </Pressable>
    </AnimatedView>
  );
}

export default ProposalBanner;
