import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import chain from "@exactly/common/generated/chain";
import statementBalance from "@exactly/common/statement-balance";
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
import useDesktop from "../../utils/use-desktop";
import useStatement from "../../utils/use-statement";
import useStatements from "../../utils/use-statements";
import Page from "../desktop/page";
import Pane from "../desktop/pane";
import Split, { Sticky } from "../desktop/split";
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
  const desktop = useDesktop();
  const parameter = useLocalSearchParams().maturity;
  const raw = Array.isArray(parameter) ? parameter[0] : parameter;
  const { debts } = useDebts();
  const past = useStatements();
  const upcoming = debts.filter((item) => item.chainId === chain.id).map((item) => Number(item.maturity));
  const maturity = raw && /^\d+$/.test(raw) ? Number(raw) : (upcoming[0] ?? past?.[0]);
  const { data, isLoading, isError, isFetching, refetch } = useStatement(maturity);
  const [exportOpen, setExportOpen] = useState(false);
  const [now] = useState(() => Date.now() / 1000);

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
  const { cards, payments, paid, purchases } = summary;
  const debt = debts.find((item) => item.chainId === chain.id && Number(item.maturity) === maturity);
  const balance = statementBalance({
    owed: debt ? Number(debt.owed) / 10 ** debt.decimals : 0,
    paid,
    position: debt ? Number(debt.position) / 10 ** debt.decimals : 0,
    purchases,
  });
  const { due, loan } = balance;
  const empty = cards.length === 0 && payments.length === 0 && !debt;
  const ready = !!data && !empty;

  const periods = [...new Set([...upcoming, ...(past ?? []), ...(maturity === undefined ? [] : [maturity])])].toSorted(
    (a, b) => Number(b >= now) - Number(a >= now) || (a >= now ? a - b : b - a),
  );
  const paidAt = !debt && due < 0.005 ? payments.at(-1)?.timestamp : undefined;
  const short = (value: number | string) =>
    formatDate(typeof value === "number" ? value * 1000 : value, language, { month: "long", day: "numeric" });

  const leave = () => {
    back(() => {
      router.dismissTo("/pay-mode");
    });
  };
  const share = ready ? (
    <IconButton
      icon={Share}
      aria-label={t("Export")}
      onPress={() => {
        setExportOpen(true);
      }}
    />
  ) : undefined;
  const selector =
    maturity !== undefined &&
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
      <View className="shrink-0">
        <ScrollView
          horizontal
          className="grow-0"
          contentContainerClassName="gap-2 px-5 web:desktop:w-full web:desktop:flex-wrap"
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
      </View>
    ));
  const total = maturity !== undefined && (
    <View className="items-center gap-1 px-5 pt-7 pb-8 web:desktop:px-0 web:desktop:pt-1 web:desktop:pb-3">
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
        {usd(paidAt ? paid : due, language)}
      </Text>
    </View>
  );
  const list = (
    <>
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
                  row.total > 1 && (
                    <Text footnote className="text-muted">
                      {t("Installment {{current}} of {{total}}", { current: row.current, total: row.total })}
                    </Text>
                  )
                }
                sensitive
                value={usd(row.amount, language)}
                trailing={null}
              />
            )),
          )}
        </View>
      ))}
      {loan > 0 && <Row icon={HandCoins} title={t("Loan")} sensitive value={usd(loan, language)} trailing={null} />}
      {payments.map((payment) => {
        const off = payment.positionAmount > 0 ? (payment.positionAmount - payment.amount) / payment.positionAmount : 0;
        return (
          <Row
            key={payment.id}
            icon={Check}
            title={t("Payment")}
            subtitle={
              <Text footnote className="text-muted">
                {short(payment.timestamp)}
              </Text>
            }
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
    </>
  );
  const payable = debt && (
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
  );
  const content = (
    <>
      {selector}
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
          {total}
          {list}
          {payable && <View className="px-5 pt-5">{payable}</View>}
        </>
      )}
    </>
  );
  const sheet = maturity !== undefined && period && (
    <ExportSheet
      open={exportOpen}
      onClose={() => {
        setExportOpen(false);
      }}
      maturity={maturity}
      period={period}
      data={{ ...summary, ...balance }}
    />
  );
  if (desktop) {
    return (
      <Page title={t("Statement")} trailing={share} onBack={leave}>
        {ready ? (
          <Split
            aside={
              <Sticky>
                <Pane>
                  {total}
                  {payable}
                </Pane>
              </Sticky>
            }
          >
            <View className="gap-5">
              {selector}
              <View>{list}</View>
            </View>
          </Split>
        ) : (
          content
        )}
        {sheet}
      </Page>
    );
  }
  return (
    <SafeView className="size-full bg-background">
      <Header title={t("Statement")} trailing={share} onBack={leave} />
      <ScrollView className="flex-1" contentContainerClassName="grow pt-4 pb-6" showsVerticalScrollIndicator={false}>
        {content}
      </ScrollView>
      {sheet}
    </SafeView>
  );

  function select(value: string) {
    router.setParams({ maturity: value });
  }
}
