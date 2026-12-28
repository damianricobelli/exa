import React, { memo, useEffect, useEffectEvent, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { LineChart } from "react-native-wagmi-charts";

import { impactAsync, ImpactFeedbackStyle, selectionAsync } from "expo-haptics";

import { useQuery } from "@tanstack/react-query";
import { curveLinear } from "d3-shape";
import { formatDistanceToNowStrict } from "date-fns";

import Chip from "./chip";
import Segments from "./segments";
import Skeleton from "./skeleton";
import Text from "./text";
import TextButton from "./text-button";
import { ChartLine } from "../../generated/icons/chart-line";
import date from "../../i18n/date";
import cn from "../../utils/cn";
import { isStock, statsOptions } from "../../utils/lifi";
import { useFeed, useHistory } from "../../utils/prices";
import reportError from "../../utils/report-error";
import formatUsd, { dollar } from "../../utils/usd";
import useAllowlists from "../../utils/use-allowlists";
import useColor from "../../utils/use-color";
import useDesktop from "../../utils/use-desktop";
import useMarketOpen from "../../utils/use-market-open";

export default function PriceChart({
  token,
  symbol,
  title,
}: {
  symbol: string;
  title?: string;
  token: { address: string; chainId: number; priceUSD: string; symbol: string };
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const success = useColor("link");
  const danger = useColor("danger");
  const muted = useColor("muted");
  const desktop = useDesktop();
  const height = desktop ? heights.desktop : heights.mobile;
  const allowlists = useAllowlists();
  const open = useMarketOpen();
  const [picked, setPicked] = useState<keyof typeof periods>();
  const range = picked ?? "1W";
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
  const closed = !!useFeed(token) && isStock(allowlists, token) && !open;
  const { data: onchain } = useQuery({
    ...statsOptions(token.chainId, token.address),
    enabled: closed,
    select: ({ priceUSD }) => (priceUSD ? Number(priceUSD) : undefined),
  });
  const points = useMemo(
    () => (invertible && !inverse ? data?.points.map((p) => ({ ...p, value: 1 / p.value })) : data?.points),
    [data, invertible, inverse],
  );
  const extremes = useMemo(
    () =>
      points?.length
        ? points.reduce(
            ({ high, low }, { value: quote }) => ({ high: Math.max(high, quote), low: Math.min(low, quote) }),
            {
              high: -Infinity,
              low: Infinity,
            },
          )
        : undefined,
    [points],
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
  const amount = (quote: number) =>
    inverse ? `${usd(quote, language).slice(dollar(language).length)} ${symbol}` : usd(quote, language);
  return (
    <View className="gap-3">
      <View className="min-h-10 flex-row items-center justify-between gap-4">
        <Text headline emphasized role="heading">
          {title ?? t("Price")}
        </Text>
        {point || data === null || isError ? (
          <Text subHeadline numberOfLines={1} className="shrink text-right tabular-nums">
            {amount(value)}
            {base !== undefined && point && !isPlaceholderData && (
              <Text subHeadline className={tint(direction * change)}>
                {` ${sign(change)}${percent(Math.abs(change), language)}`}
              </Text>
            )}
          </Text>
        ) : (
          <Skeleton width={140} height={20} />
        )}
      </View>
      {closed && onchain !== undefined && last && (
        <View className="flex-row flex-wrap items-center gap-1">
          <Text caption className="text-muted">
            {t("Onchain price: {{price}}", { price: usd(onchain, language) })}
          </Text>
          <Change from={last.value} to={onchain} label={t("vs. last close")} />
        </View>
      )}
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
            height={height}
            color={direction * change > 0 ? success : direction * change < 0 ? danger : muted}
            onSelect={setSelected}
          />
        ) : (
          <Skeleton width="100%" height={height} />
        )}
      </View>
      {desktop && (
        <View className="min-h-5 flex-row justify-between gap-4">
          {extremes && (
            <>
              <Text footnote className="text-muted tabular-nums">
                {t("Low {{amount}}", { amount: amount(extremes.low) })}
              </Text>
              <Text footnote className="text-muted tabular-nums">
                {t("High {{amount}}", { amount: amount(extremes.high) })}
              </Text>
            </>
          )}
        </View>
      )}
      <Segments
        className="web:desktop:max-w-85"
        items={[
          { key: "1D", label: t("1 day") },
          { key: "1W", label: t("1 week") },
          { key: "1M", label: t("1 month") },
        ]}
        value={range}
        onChange={setPicked}
      />
      {invertible && (
        <TextButton
          footnote
          aria-label={inverse ? `USD/${symbol}` : `${symbol}/USD`}
          onPress={() => {
            setFlipped(!flipped);
          }}
        >
          {inverse ? t("See price in dollars") : t("See price in {{symbol}}", { symbol })}
        </TextButton>
      )}
      {data && (
        <Text caption2 className="text-subtle web:desktop:text-left text-center">
          {t("Last updated: {{time}}", {
            time: formatDistanceToNowStrict(data.updated, { addSuffix: true, locale: date() }),
          })}
        </Text>
      )}
    </View>
  );
}

export function Trend({
  address,
  chainId,
  onChange,
  symbol,
}: {
  address: string;
  chainId: number;
  onChange?: (change: number) => void;
  symbol: string;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { data, isPending } = useHistory({ address, chainId, symbol }, "1D", { count: 2 });
  const first = data?.points[0];
  const last = data?.points.at(-1);
  const change = first && last ? delta(first.value, last.value) : undefined;
  const report = useEffectEvent((value: number) => onChange?.(value));
  useEffect(() => {
    if (change !== undefined) report(change);
  }, [change]);
  if (isPending) return <Skeleton height={17} width={48} />;
  if (change === undefined) return null;
  const text = `${sign(change)}${percent(Math.abs(change), language)}`;
  return (
    <Text footnote aria-label={`${text}, ${t("24h")}`} className={cn("tabular-nums", tint(change))}>
      {text}
    </Text>
  );
}

const Plot = memo(function Plot({
  points,
  width,
  height,
  color,
  onSelect,
}: {
  color: string;
  height: number;
  onSelect: (index: number) => void;
  points: { timestamp: number; value: number }[];
  width: number;
}) {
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
      <LineChart width={width} height={height} yGutter={24} xAxisLabelHeight={0} shape={curveLinear}>
        <LineChart.Path color={color} width={2} />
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
  if (change > 0) return "text-link";
  if (change < 0) return "text-danger";
  return "text-muted";
}

function usd(value: number, language: string) {
  return formatUsd(value, language, decimals(value));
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

const heights = { desktop: 146, mobile: 173 };

const periods = { "1D": "Past day", "1W": "Past week", "1M": "Past month" } as const;
