import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import chain from "@exactly/common/generated/chain";
import { MATURITY_INTERVAL } from "@exactly/lib";

import ExportSheet from "./export-sheet";
import { CalendarCheck } from "../../generated/icons/calendar-check";
import { Check } from "../../generated/icons/check";
import { HandCoins } from "../../generated/icons/hand-coins";
import { Share } from "../../generated/icons/share";
import { ShoppingBag } from "../../generated/icons/shopping-bag";
import formatDate from "../../utils/format-date";
import reportError from "../../utils/report-error";
import statement from "../../utils/statement";
import usd from "../../utils/usd";
import useBack from "../../utils/use-back";
import useDebts from "../../utils/use-debts";
import useStatement from "../../utils/use-statement";
import useStatements from "../../utils/use-statements";
import Chip from "../shared/chip";
import EmptyState from "../shared/empty-state";
import Header from "../shared/header";
import IconButton from "../shared/icon-button";
import InfoAlert from "../shared/info-alert";
import Row from "../shared/row";
import RowSkeleton from "../shared/row-skeleton";
import SafeView from "../shared/safe-view";
import Segments from "../shared/segments";
import Skeleton from "../shared/skeleton";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function Statement() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const parameter = useLocalSearchParams().maturity;
  const raw = Array.isArray(parameter) ? parameter[0] : parameter;
  const { debts } = useDebts();
  const past = useStatements();
  const upcoming = debts.filter((item) => item.chainId === chain.id).map((item) => Number(item.maturity));
  const maturity = raw && /^\d+$/.test(raw) ? Number(raw) : (upcoming[0] ?? past?.[0]);
  const { data, isLoading, isError, isFetching, refetch } = useStatement(maturity);
  const [exportOpen, setExportOpen] = useState(false);

  const percent = (value: number) =>
    value.toLocaleString(language, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const day = (value: number | string) =>
    new Date(typeof value === "number" ? value * 1000 : value).toLocaleDateString(language, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

  const period =
    maturity === undefined
      ? undefined
      : t("{{start}} to {{end}}", { start: day(maturity - MATURITY_INTERVAL), end: day(maturity) });

  const summary = useMemo(() => statement(data ?? []), [data]);
  const { cards, payments, paid, due } = summary;
  const debt = debts.find((item) => item.chainId === chain.id && Number(item.maturity) === maturity);
  const owed = debt ? Number(debt.owed) / 10 ** debt.decimals : 0;
  const loan = debt ? Number(debt.position) / 10 ** debt.decimals - Math.max(due, 0) : 0;
  const empty = cards.length === 0 && payments.length === 0 && !debt;
  const ready = !isLoading && !empty;

  const periods = [
    ...new Set([
      ...upcoming,
      ...[...(past ?? []), ...(maturity === undefined ? [] : [maturity])].toSorted((a, b) => b - a),
    ]),
  ];
  const paidAt = !debt && due < 0.005 ? payments.at(-1)?.timestamp : undefined;
  const short = (value: number | string) =>
    formatDate(typeof value === "number" ? value * 1000 : value, language, { month: "long", day: "numeric" });

  return (
    <SafeView className="size-full bg-background">
      <Header
        title={t("Statement")}
        onBack={() => {
          back(() => {
            router.dismissTo("/pay-mode");
          });
        }}
        trailing={
          ready ? (
            <IconButton
              icon={Share}
              aria-label={t("Export")}
              onPress={() => {
                setExportOpen(true);
              }}
            />
          ) : undefined
        }
      />
      <ScrollView className="flex-1" contentContainerClassName="grow pt-4 pb-6" showsVerticalScrollIndicator={false}>
        {maturity !== undefined &&
          (periods.length <= 3 ? (
            periods.length > 1 && (
              <Segments
                className="mx-5"
                items={periods.map((item) => ({ key: String(item), label: short(item) }))}
                value={String(maturity)}
                onChange={select}
              />
            )
          ) : (
            <ScrollView
              horizontal
              className="grow-0"
              contentContainerClassName="gap-2 px-5"
              showsHorizontalScrollIndicator={false}
            >
              {periods.map((item) => (
                <Chip
                  key={item}
                  role="tab"
                  label={short(item)}
                  selected={item === maturity}
                  onPress={() => {
                    select(String(item));
                  }}
                />
              ))}
            </ScrollView>
          ))}
        {isLoading ? (
          <View>
            <View className="items-center gap-3 py-8">
              <Skeleton width={140} height={18} />
              <Skeleton width={190} height={42} radius={12} />
            </View>
            <RowSkeleton />
            <RowSkeleton />
          </View>
        ) : isError && !data ? (
          <View className="px-5 pt-5">
            <InfoAlert
              variant="error"
              exiting={null}
              title={t("Couldn't load your statement. Please try again.")}
              actionText={t("Retry")}
              loading={isFetching}
              onPress={() => {
                refetch().catch(reportError);
              }}
            />
          </View>
        ) : empty || maturity === undefined ? (
          <EmptyState icon={CalendarCheck} title={t("No statement for this period")} />
        ) : (
          <>
            <View className="items-center gap-1 px-5 pt-7 pb-8">
              <Text subHeadline>
                {paidAt
                  ? t("Paid on {{date}}", { date: short(paidAt) })
                  : debt?.overdue
                    ? t("Overdue since {{date}}", { date: short(maturity) })
                    : t("Due {{date}}", { date: short(maturity) })}
              </Text>
              <Text
                sensitive
                emphasized
                adjustsFontSizeToFit
                numberOfLines={1}
                className="text-[42px] leading-[48px] tracking-[-0.02em] tabular-nums"
              >
                {usd(paidAt ? paid : debt ? owed : due, language)}
              </Text>
            </View>
            {cards.map((card) => (
              <View key={card.id}>
                {cards.length > 1 && (
                  <Text footnote className="px-5 pt-2 text-muted">
                    {t("Card ending in {{lastFour}}", { lastFour: card.lastFour })}
                  </Text>
                )}
                {card.dates.flatMap(({ rows }) =>
                  rows.map((row) => (
                    <Row
                      key={row.id}
                      icon={ShoppingBag}
                      title={row.merchant}
                      subtitle={
                        row.total > 1
                          ? t("Installment {{current}} of {{total}}", { current: row.current, total: row.total })
                          : undefined
                      }
                      sensitive
                      value={usd(row.amount, language)}
                      trailing={null}
                    />
                  )),
                )}
              </View>
            ))}
            {loan >= 0.01 && (
              <Row icon={HandCoins} title={t("Loan")} sensitive value={usd(loan, language)} trailing={null} />
            )}
            {payments.map((payment) => {
              const off =
                payment.positionAmount > 0 ? (payment.positionAmount - payment.amount) / payment.positionAmount : 0;
              return (
                <Row
                  key={payment.id}
                  icon={Check}
                  title={t("Payment")}
                  subtitle={short(payment.timestamp)}
                  sensitive
                  value={`− ${usd(payment.positionAmount, language)}`}
                  detail={
                    off >= 0.0001
                      ? t("{{percent}} OFF", { percent: percent(off) })
                      : off <= -0.0001
                        ? t("{{percent}} late fee", { percent: percent(-off) })
                        : undefined
                  }
                  trailing={null}
                />
              );
            })}
            {debt && (
              <View className="px-5 pt-5">
                <Button
                  onPress={() => {
                    router.navigate({
                      pathname: "/pay",
                      params: { maturity: String(debt.maturity), chainId: String(debt.chainId) },
                    });
                  }}
                >
                  <Button.Label>{t("Pay this installment")}</Button.Label>
                </Button>
              </View>
            )}
          </>
        )}
      </ScrollView>
      {maturity !== undefined && period && (
        <ExportSheet
          open={exportOpen}
          onClose={() => {
            setExportOpen(false);
          }}
          maturity={maturity}
          period={period}
          data={summary}
        />
      )}
    </SafeView>
  );

  function select(value: string) {
    router.setParams({ maturity: value });
  }
}
