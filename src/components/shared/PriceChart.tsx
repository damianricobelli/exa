import useColor from "../../utils/useColor";
import React, { memo, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";
import { LineChart } from "react-native-wagmi-charts";

import { impactAsync, ImpactFeedbackStyle, selectionAsync } from "expo-haptics";

import { useQuery } from "@tanstack/react-query";
import { curveStep } from "d3-shape";
import { formatDistanceToNowStrict } from "date-fns";

import Chip from "./Chip";
import Skeleton from "./Skeleton";
import Text from "./Text";
import { ArrowLeftRight } from "../../generated/icons/ArrowLeftRight";
import { ChartLine } from "../../generated/icons/ChartLine";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import { TrendingDown } from "../../generated/icons/TrendingDown";
import { TrendingUp } from "../../generated/icons/TrendingUp";
import { date } from "../../i18n";
import { isStock, marketOpen, statsOptions } from "../../utils/lifi";
import { defaultRange, ranges, useFeed, useHistory } from "../../utils/prices";
import reportError from "../../utils/reportError";
import useAllowlists from "../../utils/useAllowlists";
import cn from "../../utils/cn";

import type { Token } from "@lifi/sdk";

export default function PriceChart({
  token,
  name,
  symbol,
  logo,
}: {
  logo: React.ReactNode;
  name: string;
  symbol: string;
  token: { address: string; chainId: number; priceUSD: string; symbol: string };
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const success = useColor("success");
  const danger = useColor("danger");
  const muted = useColor("muted");
  const allowlists = useAllowlists();
  const [picked, setPicked] = useState<keyof typeof ranges>();
  const range = picked ?? defaultRange(allowlists, token);
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState(-1);
  const formats = useMemo(
    () => ({
      day: new Intl.DateTimeFormat(language, { weekday: "short", day: "numeric", month: "short" }),
      time: new Intl.DateTimeFormat(language, { timeStyle: "short" }),
    }),
    [language],
  );
  const [flipped, setFlipped] = useState(true);
  const invertible = !!useFeed(token, true);
  const inverse = invertible && flipped;
  const { data, isError, isPlaceholderData, refetch } = useHistory(token, range, { inverse: invertible });
  const closed = !!useFeed(token) && isStock(allowlists, token) && !marketOpen();
  const { data: onchain } = useQuery({
    ...statsOptions(token.chainId, token.address),
    enabled: closed,
    select: ({ priceUSD }) => (priceUSD ? Number(priceUSD) : undefined),
  });
  const points = useMemo(
    () => (invertible && !inverse ? data?.points.map((p) => ({ ...p, value: 1 / p.value })) : data?.points),
    [data, invertible, inverse],
  );
  const first = points?.[0];
  const last = points?.at(-1);
  const point = points?.[selected] ?? last;
  const base = first?.value;
  const change = base !== undefined && point ? delta(base, point.value) : 0;
  const direction = inverse ? -1 : 1;
  const x =
    selected === -1 || !point || !first || !last
      ? undefined
      : ((point.timestamp - first.timestamp) / (last.timestamp - first.timestamp || 1)) * width;
  const spot = Number(token.priceUSD);
  const value = point?.value ?? (inverse && spot > 0 ? 1 / spot : spot);
  const digits = decimals(value);
  const price = usd(value, language).slice(1);
  const amount = (quote: number) => (inverse ? `${usd(quote, language).slice(1)} ${symbol}` : usd(quote, language));
  return (
    <View className="gap-4">
      <View className="gap-4">
        <View className="flex-row items-center gap-4">
          <View className="flex-1 gap-0.5">
            <Text title3 numberOfLines={1} adjustsFontSizeToFit>
              {name}
            </Text>
            <Text footnote className="text-muted">
              {symbol}
            </Text>
          </View>
          {logo}
        </View>
        {point || data === null || isError ? (
          <View className="flex-row items-center" aria-label={amount(value)}>
            {!inverse && (
              <Text aria-hidden callout className="text-muted">
                $
              </Text>
            )}
            <Text aria-hidden largeTitle numberOfLines={1}>
              {price.slice(0, -digits - 1)}
            </Text>
            <Text aria-hidden callout className="text-muted self-start">
              {price.slice(-digits - 1)}
            </Text>
            {inverse && (
              <Text aria-hidden callout className="text-muted">
                {` ${symbol}`}
              </Text>
            )}
          </View>
        ) : (
          <Skeleton width={140} height={47} />
        )}
        {data === null || (isError && !points) ? null : base !== undefined && point && !isPlaceholderData ? (
          <Text subHeadline emphasized className={tint(direction * change)}>
            {`${sign(rounded(point.value - base))}${amount(Math.abs(point.value - base))} (${sign(change)}${percent(Math.abs(change), language)})`}
          </Text>
        ) : (
          <Skeleton width={180} height={21} />
        )}
        {closed && onchain !== undefined && last && (
          <View className="flex-row gap-1 items-center flex-wrap">
            <Text caption className="text-muted">
              {t("Onchain price: {{price}}", { price: usd(onchain, language) })}
            </Text>
            <Change from={last.value} to={onchain} label={t("vs. last close")} />
          </View>
        )}
      </View>
      <View
        className={cn(isPlaceholderData && "opacity-50")}
        style={{ height: height + 16 }}
        role="img"
        aria-label={
          first && last
            ? `${amount(last.value)}, ${percent(delta(first.value, last.value), language)}, ${t(periods[range])}`
            : undefined
        }
        onLayout={({ nativeEvent }) => {
          setWidth(nativeEvent.layout.width);
        }}
      >
        <View className="h-4">
          {x !== undefined && point && (
            <Text
              caption2
              className="text-muted absolute w-40 text-center"
              style={{ left: Math.min(Math.max(x - 80, 0), width - 160) }}
              numberOfLines={1}
            >
              {`${formats.day.format(point.timestamp)} - ${formats.time.format(point.timestamp)}`}
            </Text>
          )}
        </View>
        {data === null ? (
          <View className="flex-1 items-center justify-center gap-2">
            <ChartLine size={24} className="text-subtle" />
            <Text footnote className="text-muted">
              {t("Price history unavailable")}
            </Text>
          </View>
        ) : isError && !points ? (
          <View className="flex-1 items-center justify-center gap-2">
            <Text footnote className="text-muted">
              {t("Price history unavailable")}
            </Text>
            <Chip
              icon={null}
              label={t("Retry")}
              selected={false}
              onPress={() => {
                refetch().catch(reportError);
              }}
            />
          </View>
        ) : width > 0 && points && first && last ? (
          <Plot
            points={points}
            width={width}
            color={direction * change > 0 ? success : direction * change < 0 ? danger : muted}
            onSelect={setSelected}
          />
        ) : (
          <Skeleton width="100%" height={height} />
        )}
      </View>
      <View className="flex-row gap-2 justify-center">
        {(Object.keys(ranges) as (keyof typeof ranges)[]).map((key) => (
          <Pressable
            key={key}
            className={cn(
              "flex-row p-2 rounded-xl active:opacity-70",
              key === range ? "bg-accent-soft" : "bg-transparent",
            )}
            role="button"
            aria-label={t(key)}
            onPress={() => {
              selectionAsync().catch(reportError);
              setPicked(key);
            }}
          >
            <Text footnote className={key === range ? "text-accent-soft-foreground" : "text-muted"}>
              {t(key)}
            </Text>
          </Pressable>
        ))}
        {invertible && (
          <Pressable
            className="flex-row p-2 gap-1 items-center rounded-xl active:opacity-70"
            role="button"
            aria-label={inverse ? `USD/${symbol}` : `${symbol}/USD`}
            onPress={() => {
              selectionAsync().catch(reportError);
              setFlipped(!flipped);
            }}
          >
            <ArrowLeftRight size={12} className="text-muted" />
            <Text footnote className="text-muted">
              {inverse ? `USD/${symbol}` : `${symbol}/USD`}
            </Text>
          </Pressable>
        )}
      </View>
      {data && (
        <Text caption2 className="text-subtle text-center">
          {t("Last updated: {{time}}", {
            time: formatDistanceToNowStrict(data.updated, { addSuffix: true, locale: date() }),
          })}
        </Text>
      )}
    </View>
  );
}

export function PriceSummary({ token, onPress }: { onPress: () => void; token: Token }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const range = defaultRange(useAllowlists(), token);
  const { data, isError } = useHistory(token, range, { count: 2 });
  const first = data?.points[0];
  const last = data?.points.at(-1);
  return (
    <Pressable
      className="flex-row items-center gap-4 p-4 border border-border rounded-xl active:opacity-70"
      role="button"
      aria-label={t("{{symbol}} price", { symbol: token.symbol })}
      onPress={onPress}
    >
      <View className="flex-1 gap-1">
        <Text footnote className="text-muted">
          {t("{{symbol}} price", { symbol: token.symbol })}
        </Text>
        {data === null || (isError && !data) ? (
          <Text headline emphasized>
            {usd(Number(token.priceUSD), language)}
          </Text>
        ) : first && last ? (
          <>
            <Text headline emphasized>
              {usd(last.value, language)}
            </Text>
            <Change from={first.value} to={last.value} label={t(periods[range])} />
          </>
        ) : (
          <Skeleton width={120} height={36} />
        )}
      </View>
      <ChevronRight size={16} className="text-accent-soft-foreground" />
    </Pressable>
  );
}

export function Trend({ chainId, address, symbol }: { address: string; chainId: number; symbol: string }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { data, isPending } = useHistory({ address, chainId, symbol }, "1D", { count: 2 });
  if (isPending) return <Skeleton height={17} width={70} />;
  const first = data?.points[0];
  const last = data?.points.at(-1);
  if (!first || !last) return null;
  const change = delta(first.value, last.value);
  return (
    <View className="flex-row gap-1 items-center">
      {change > 0 ? <TrendingUp size={16} className={tint(change)} /> : null}
      {change < 0 ? <TrendingDown size={16} className={tint(change)} /> : null}
      <Text caption emphasized className={tint(change)}>
        {`${sign(change)}${percent(Math.abs(change), language)}`}
      </Text>
      <Text caption className="text-muted">
        {t("24h")}
      </Text>
    </View>
  );
}

const Plot = memo(function Plot({
  points,
  width,
  color,
  onSelect,
}: {
  color: string;
  onSelect: (index: number) => void;
  points: { timestamp: number; value: number }[];
  width: number;
}) {
  const muted = useColor("muted");
  const subtle = useColor("subtle");
  return (
    <LineChart.Provider
      data={points}
      xDomain={[points[0]?.timestamp ?? 0, points.at(-1)?.timestamp ?? 0]}
      onCurrentIndexChange={(index) => {
        onSelect(index);
        if (index !== -1) selectionAsync().catch(reportError);
      }}
    >
      <LineChart width={width} height={height} yGutter={24} xAxisLabelHeight={0} shape={curveStep}>
        <LineChart.Path color={color} width={2}>
          <LineChart.HorizontalLine
            at={{ value: points[0]?.value ?? 0 }}
            color={muted}
            lineProps={{ strokeWidth: 0.5, strokeDasharray: "6 4" }}
          />
        </LineChart.Path>
        <LineChart.CursorLine
          color={subtle}
          showLabel={false}
          lineProps={{ strokeWidth: 1, strokeDasharray: undefined }}
        />
        <LineChart.CursorCrosshair
          snapToPoint
          color={color}
          size={12}
          outerSize={40}
          onActivated={() => {
            impactAsync(ImpactFeedbackStyle.Light).catch(reportError);
          }}
          onEnded={() => {
            impactAsync(ImpactFeedbackStyle.Light).catch(reportError);
          }}
        />
      </LineChart>
    </LineChart.Provider>
  );
});

function Change({ from, to, label }: { from: number; label: string; to: number }) {
  const {
    i18n: { language },
  } = useTranslation();
  const change = delta(from, to);
  return (
    <View className="flex-row gap-1 items-center">
      <Text caption emphasized className={tint(change)}>
        {`${sign(rounded(to - from))}${usd(Math.abs(to - from), language)} (${sign(change)}${percent(Math.abs(change), language)})`}
      </Text>
      <Text caption className="text-muted shrink" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function delta(from: number, to: number) {
  return Number((to / from - 1).toFixed(precision + 2)) || 0;
}

function sign(change: number) {
  if (change > 0) return "+";
  if (change < 0) return "-";
  return "";
}

function tint(change: number) {
  if (change > 0) return "text-success";
  if (change < 0) return "text-danger";
  return "text-muted";
}

function usd(value: number, language: string) {
  const digits = decimals(value);
  return `$${value.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

function rounded(value: number) {
  return Number(value.toFixed(decimals(Math.abs(value)))) || 0;
}

function decimals(value: number) {
  return value >= 1e-6 && value < 0.01 ? 1 - Math.floor(Math.log10(value)) : 2;
}

function percent(value: number, language: string) {
  return value.toLocaleString(language, {
    style: "percent",
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });
}

const precision = 2;

const height = 173;

const periods = { "1D": "Past day", "1W": "Past week", "1M": "Past month" } as const;
