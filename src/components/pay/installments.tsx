import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import chain, { alchemyChains, marketUSDCAddress } from "@exactly/common/generated/chain";
import statementBalance from "@exactly/common/statement-balance";
import { borrowLimit, MATURITY_INTERVAL } from "@exactly/lib";

import Repay from "./repay";
import { CalendarCheck } from "../../generated/icons/calendar-check";
import { Check } from "../../generated/icons/check";
import { CreditCard } from "../../generated/icons/credit-card";
import { HandCoins } from "../../generated/icons/hand-coins";
import { Share } from "../../generated/icons/share";
import cn from "../../utils/cn";
import formatDate from "../../utils/format-date";
import { network } from "../../utils/network-options";
import reportError from "../../utils/report-error";
import statement from "../../utils/statement";
import usd from "../../utils/usd";
import useAsset from "../../utils/use-asset";
import useDebts from "../../utils/use-debts";
import useMarkets from "../../utils/use-markets";
import usePendingOperations from "../../utils/use-pending-operations";
import useRolloverCheck from "../../utils/use-rollover-check";
import useStatement from "../../utils/use-statement";
import useStatements from "../../utils/use-statements";
import Lead, { Points } from "../desktop/lead";
import Page from "../desktop/page";
import Pane from "../desktop/pane";
import Split, { Sticky } from "../desktop/split";
import Summary from "../desktop/summary";
import RollDebt, { rolloverMaturity } from "../roll-debt/roll-debt";
import IconButton from "../shared/icon-button";
import InfoSheet from "../shared/info-sheet";
import RowSkeleton from "../shared/row-skeleton";
import { chosen, edges, inset, press } from "../shared/row-styles";
import Section from "../shared/section";
import SensitiveButton from "../shared/sensitive-button";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";
import ExportSheet from "../statement/export-sheet";

import type { CardDetails } from "../../utils/server";

export default function Installments() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { data: card } = useQuery<CardDetails>({ queryKey: ["card", "details"] });
  const { chainId: chainParameter, maturity: maturityParameter } = useLocalSearchParams();
  const { debts, complete, penalty } = useDebts({ refetchInterval: 30_000 });
  const past = useStatements();
  const { markets } = useMarkets();
  const { isProcessing } = usePendingOperations();
  const [paying, setPaying] = useState<(typeof debts)[number]>();
  const debt =
    paying ??
    debts.find(
      ({ chainId, maturity }) =>
        String(maturity) === maturityParameter && (!chainParameter || String(chainId) === chainParameter),
    ) ??
    debts[0];
  const chainId = debt?.chainId ?? chain.id;
  const { timestamp } = useAsset(network(chainId).marketUSDC, chainId);
  const { checking, check, cancel } = useRolloverCheck(chainId);
  const [rolling, setRolling] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { data: activity } = useStatement(debt && chainId === chain.id ? Number(debt.maturity) : undefined);
  const summary = useMemo(() => statement(activity ?? []), [activity]);
  useEffect(() => cancel, [cancel, debt?.maturity]);

  function day(maturity: bigint | number, year = false) {
    return formatDate(Number(maturity) * 1000, language, {
      month: "long",
      day: "numeric",
      year: year ? "numeric" : undefined,
    });
  }
  const money = (value: bigint, decimals: number) => Number(value) / 10 ** decimals;
  const trailing = (
    <View className="flex-row items-center gap-1">
      {(!!debt || !!past?.length) && <SensitiveButton />}
      {summary.cards.length > 0 && (
        <IconButton
          icon={Share}
          aria-label={t("Share statement")}
          onPress={() => {
            setExporting(true);
          }}
        />
      )}
      {!!markets && borrowLimit(markets, marketUSDCAddress) > 0n && (
        <Button
          className="ml-2"
          variant="secondary"
          onPress={() => {
            router.navigate("/loan");
          }}
        >
          <HandCoins size={20} />
          <Button.Label>{t("Get a loan")}</Button.Label>
        </Button>
      )}
    </View>
  );
  const previous = !!past?.length && (
    <Section title={t("Past payments")} className="gap-2">
      <View role="table">
        {past.map((maturity) => (
          <Payment
            key={maturity}
            maturity={maturity}
            title={day(maturity)}
            onPress={() => {
              router.navigate({ pathname: "/statement", params: { maturity: String(maturity) } });
            }}
          />
        ))}
      </View>
    </Section>
  );
  if (!debt) {
    return (
      <Page title={t("Installments")} trailing={trailing}>
        <View className="gap-9">
          {complete ? (
            <Lead
              title={t("You have nothing to pay")}
              description={t("Purchases in installments and loans will show up here.")}
              aside={
                <Points
                  items={[
                    {
                      icon: CreditCard,
                      title: t("Buy in installments"),
                      description: t("Choose how to pay for your next purchases before you buy."),
                    },
                    {
                      icon: HandCoins,
                      title: t("Get a loan"),
                      description: t("Get dollars without selling what you have."),
                    },
                    {
                      icon: CalendarCheck,
                      title: t("Pay when it suits you"),
                      description: t("You pay them yourself before each date. There's no automatic debit."),
                    },
                  ]}
                />
              }
            >
              <Button
                variant="secondary"
                onPress={() => {
                  router.navigate(card ? "/next-purchases" : "/card");
                }}
              >
                <Button.Label>{card ? t("Next purchases") : t("Card")}</Button.Label>
              </Button>
            </Lead>
          ) : (
            <View>
              <RowSkeleton />
              <RowSkeleton />
            </View>
          )}
          {previous}
        </View>
      </Page>
    );
  }
  const date = day(debt.maturity);
  const rate = penalty.toLocaleString(language, { style: "percent", maximumFractionDigits: 2 });
  const items = summary.cards.flatMap(({ dates }) => dates.flatMap(({ rows }) => rows));
  const balance = statementBalance({
    owed: money(debt.owed, debt.decimals),
    paid: summary.paid,
    position: money(debt.position, debt.decimals),
    purchases: summary.purchases,
  });
  const processing = isProcessing(debt.maturity, debt.chainId);
  return (
    <>
      <Repay
        installment={{
          chainId,
          maturity: debt.maturity,
          note: debt.overdue
            ? t("{{rate}} is added for each day late, on the total.", { rate })
            : t("If you don't pay before {{date}}, {{rate}} is added per day.", { date, rate }),
          onPay: () => {
            setPaying(debt);
          },
          onSettle: () => {
            setPaying(undefined);
          },
          processing,
          items: (
            <>
              {items.map(({ amount, current, id, merchant, total }) => (
                <Item
                  key={id}
                  title={merchant}
                  subtitle={total > 1 ? t("Installment {{current}} of {{total}}", { current, total }) : undefined}
                  value={usd(amount, language)}
                />
              ))}
              {items.length === 0 ? (
                <Term label={t("Installment")} sensitive value={usd(money(debt.position, debt.decimals), language)} />
              ) : (
                <>
                  {balance.loan > 0 && <Item title={t("Loan")} value={usd(balance.loan, language)} />}
                  {summary.paid > 0 && <Item title={t("Payments")} value={`− ${usd(summary.paid, language)}`} />}
                </>
              )}
              {chainId !== chain.id && <Term label={t("Network")} value={alchemyChains.get(chainId)?.name ?? ""} />}
            </>
          ),
          roll: (
            <Button
              variant="secondary"
              loading={checking}
              onPress={() => {
                check()
                  .then((ok) => {
                    if (ok) setRolling(true);
                  })
                  .catch(reportError);
              }}
            >
              <Button.Label>{t("Move to the next date")}</Button.Label>
            </Button>
          ),
        }}
        page={(content) => (
          <Page>
            <Summary title={t("Installments")} trailing={trailing}>
              <View className="flex-row flex-wrap items-baseline gap-x-4">
                <Text
                  sensitive
                  emphasized
                  className="text-[2.5rem] leading-[1.2] tracking-[-0.02em] tabular-nums"
                  numberOfLines={1}
                >
                  {usd(
                    debts.reduce((sum, { decimals, owed }) => sum + money(owed, decimals), 0),
                    language,
                  )}
                </Text>
                <Text footnote className="text-muted">
                  {t("Total of {{count}} installments", { count: debts.length })}
                </Text>
              </View>
            </Summary>
            <Split
              aside={
                <Sticky>
                  <Pane title={debt.overdue ? t("Overdue installment") : t("Installment due {{date}}", { date })}>
                    {content}
                  </Pane>
                </Sticky>
              }
            >
              <View className="gap-9">
                <View role="table">
                  <View role="row" className="min-h-9 mt-3 mb-1 flex-row items-center gap-4 px-8">
                    {[t("Due"), t("Includes"), t("Amount")].map((label, index) => (
                      <Text
                        caption
                        key={label}
                        role="columnheader"
                        className={cn("text-muted", cells[index])}
                        numberOfLines={1}
                      >
                        {label}
                      </Text>
                    ))}
                  </View>
                  {debts.map((item) => (
                    <Due
                      key={`${item.chainId}:${item.maturity}`}
                      maturity={item.chainId === chain.id ? Number(item.maturity) : undefined}
                      overdue={item.overdue}
                      selected={item === debt}
                      title={
                        item.overdue ? t("Overdue since {{date}}", { date: day(item.maturity) }) : day(item.maturity)
                      }
                      value={usd(money(item.owed, item.decimals), language)}
                      onPress={() => {
                        router.setParams({
                          chainId: String(item.chainId),
                          maturity: String(item.maturity),
                          partial: undefined,
                        });
                      }}
                    />
                  ))}
                </View>
                {previous}
              </View>
            </Split>
          </Page>
        )}
      />
      <InfoSheet
        open={rolling}
        title={t("Move to {{date}}", { date: day(rolloverMaturity(debt.maturity, timestamp)) })}
        onClose={() => {
          setRolling(false);
        }}
      >
        <RollDebt
          chainId={chainId}
          maturity={debt.maturity}
          onBack={() => {
            setRolling(false);
          }}
          onClose={() => {
            setRolling(false);
          }}
        />
      </InfoSheet>
      <ExportSheet
        open={exporting}
        maturity={Number(debt.maturity)}
        period={t("{{start}} to {{end}}", {
          start: day(Number(debt.maturity) - MATURITY_INTERVAL, true),
          end: day(debt.maturity, true),
        })}
        data={{ ...summary, ...balance }}
        onClose={() => {
          setExporting(false);
        }}
      />
    </>
  );
}

function Due({
  maturity,
  onPress,
  overdue,
  selected,
  title,
  value,
}: {
  maturity?: number;
  onPress: () => void;
  overdue: boolean;
  selected: boolean;
  title: string;
  value: string;
}) {
  const { t } = useTranslation();
  const { data } = useStatement(maturity);
  const purchases = statement(data ?? []).cards.flatMap(({ dates }) => dates.flatMap(({ rows }) => rows));
  return (
    <Line
      danger={overdue}
      icon={CalendarCheck}
      selected={selected}
      title={title}
      detail={
        purchases.length > 1
          ? t("{{count}} purchases", { count: purchases.length })
          : purchases[0]
            ? purchases[0].merchant
            : data || maturity === undefined
              ? t("Loan")
              : ""
      }
      value={value}
      onPress={onPress}
    />
  );
}

function Payment({ maturity, onPress, title }: { maturity: number; onPress: () => void; title: string }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { data } = useStatement(maturity);
  const { paid, payments } = statement(data ?? []);
  const last = payments.at(-1);
  return (
    <Line
      icon={Check}
      title={title}
      detail={last ? (Date.parse(last.timestamp) <= maturity * 1000 ? t("Paid on time") : t("Paid late")) : ""}
      value={last ? usd(paid, language) : ""}
      onPress={onPress}
    />
  );
}

function Line({
  danger = false,
  detail,
  icon: Icon,
  onPress,
  selected,
  title,
  value,
}: {
  danger?: boolean;
  detail: string;
  icon: typeof Check;
  onPress: () => void;
  selected?: boolean;
  title: string;
  value: string;
}) {
  return (
    <Pressable
      role="button"
      aria-label={[title, detail].filter(Boolean).join(", ")}
      aria-current={selected ? true : undefined}
      className={cn(
        edges,
        selected !== undefined && inset,
        press,
        "min-h-15 flex-row items-center gap-4",
        selected && chosen,
      )}
      onPress={onPress}
    >
      <View className={cn("flex-row items-center gap-3", cells[0])}>
        <View className="size-10 items-center justify-center rounded-full bg-surface">
          <Icon size={20} />
        </View>
        <Text subHeadline numberOfLines={1} className={cn("shrink", danger && "text-danger")}>
          {title}
        </Text>
      </View>
      <Text subHeadline numberOfLines={1} className={cn("text-muted", cells[1])}>
        {detail}
      </Text>
      <Text subHeadline sensitive numberOfLines={1} className={cn("tabular-nums", cells[2])}>
        {value}
      </Text>
    </Pressable>
  );
}

function Item({ subtitle, title, value }: { subtitle?: string; title: string; value: string }) {
  return (
    <View className="min-h-10.5 flex-row items-center justify-between gap-4 py-1.5">
      <View className="min-w-0 shrink">
        <Text subHeadline numberOfLines={2}>
          {title}
        </Text>
        {!!subtitle && (
          <Text caption className="text-muted">
            {subtitle}
          </Text>
        )}
      </View>
      <Text subHeadline sensitive className="tabular-nums">
        {value}
      </Text>
    </View>
  );
}

const cells = ["min-w-0 flex-[1.2]", "min-w-0 flex-1", "w-29 text-right"];
