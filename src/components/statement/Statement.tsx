import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { MATURITY_INTERVAL } from "@exactly/lib";

import ExportSheet from "./ExportSheet";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { CircleCheck } from "../../generated/icons/CircleCheck";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { Coins } from "../../generated/icons/Coins";
import { CreditCard } from "../../generated/icons/CreditCard";
import { FileText } from "../../generated/icons/FileText";
import { Upload } from "../../generated/icons/Upload";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import statement from "../../utils/statement";
import useInsets from "../../utils/useInsets";
import useStatement from "../../utils/useStatement";
import IconButton from "../shared/IconButton";
import InfoAlert from "../shared/InfoAlert";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";
import cn from "../../utils/cn";
import Separator from "../shared/Separator";

export default function Statement() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const insets = useInsets();
  const parameter = useLocalSearchParams().maturity;
  const raw = Array.isArray(parameter) ? parameter[0] : parameter;
  const maturity = raw && /^\d+$/.test(raw) ? Number(raw) : undefined;
  const { data, isLoading, isError, isFetching, refetch } = useStatement(maturity);
  const [exportOpen, setExportOpen] = useState(false);

  const money = (value: number) => value.toLocaleString(language, { style: "currency", currency: "USD" });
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
  const empty = cards.length === 0 && payments.length === 0;
  const ready = !isLoading && !empty;
  const lastCard = cards.length - 1;

  return (
    <SafeView className="size-full pb-0 bg-background">
      <View className="p-4 flex-row gap-3 pb-4 justify-between items-center bg-background">
        <IconButton
          icon={ArrowLeft}
          aria-label={t("Back")}
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.dismissTo("/pay-mode");
            }
          }}
        />
        <IconButton
          icon={CircleHelp}
          aria-label={t("Help")}
          onPress={() => {
            presentArticle("10245778").catch(reportError);
          }}
        />
      </View>
      <ScrollView className="bg-background flex-1" showsVerticalScrollIndicator={false}>
        <View className="bg-background px-6 pb-6 gap-1">
          <View className="flex-row gap-2 items-center">
            <FileText size={20} className="text-foreground" />
            <Text emphasized title3 className="flex-1">
              {t("Statement")}
            </Text>
            {ready && (
              <Pressable
                className="flex-row gap-1 items-center"
                role="button"
                aria-label={t("Export")}
                onPress={() => {
                  setExportOpen(true);
                }}
              >
                <Text emphasized footnote className="text-link">
                  {t("Export")}
                </Text>
                <Upload size={16} className="text-link" />
              </Pressable>
            )}
          </View>
          {period && (
            <Text footnote className="text-muted">
              {period}
            </Text>
          )}
        </View>

        {isLoading ? (
          <View className="p-6 gap-2">
            <Skeleton height={48} width="100%" radius={12} />
            <Skeleton height={48} width="100%" radius={12} />
            <Skeleton height={48} width="100%" radius={12} />
            <Skeleton height={48} width="100%" radius={12} />
          </View>
        ) : isError && !data ? (
          <View className="px-6">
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
        ) : empty ? (
          <View className="flex-1 items-center justify-center gap-4 py-10">
            <Text emphasized headline className="text-muted">
              {t("No statement for this period")}
            </Text>
          </View>
        ) : (
          <View className="px-6 pt-2">
            {cards.map((card, index) => (
              <React.Fragment key={card.id}>
                <TimelineRow node={<CreditCard size={16} className="text-foreground" />} first={index === 0}>
                  <SectionTitle>{t("Card **** {{lastFour}} installments", { lastFour: card.lastFour })}</SectionTitle>
                </TimelineRow>
                {card.dates.map((dates) => (
                  <React.Fragment key={dates.key}>
                    <TimelineRow bullet>
                      <Text emphasized caption2 className="text-muted">
                        {day(dates.label)}
                      </Text>
                    </TimelineRow>
                    {dates.rows.map((row) => (
                      <TimelineRow key={row.id}>
                        <View className="flex-row gap-2 items-center">
                          <View className="flex-1 gap-0.5">
                            <Text subHeadline>{row.merchant}</Text>
                            {row.total > 1 && (
                              <Text footnote className="text-muted">
                                {t("Installment {{current}} of {{total}}", {
                                  current: row.current,
                                  total: row.total,
                                })}
                              </Text>
                            )}
                          </View>
                          <Text sensitive subHeadline className="text-muted">
                            {money(row.amount)}
                          </Text>
                        </View>
                      </TimelineRow>
                    ))}
                  </React.Fragment>
                ))}
                <TimelineRow
                  node={<CircleCheck size={16} className="text-link" />}
                  last={payments.length === 0 && index === lastCard}
                >
                  <View className="flex-row gap-2 items-center">
                    <View className="flex-1">
                      <Text emphasized subHeadline>
                        {t("Total installments")}
                      </Text>
                      <Text footnote className="text-muted">
                        {t("Card **** {{lastFour}}", { lastFour: card.lastFour })}
                      </Text>
                    </View>
                    <Text sensitive emphasized headline>
                      {money(card.total)}
                    </Text>
                  </View>
                </TimelineRow>
              </React.Fragment>
            ))}

            {payments.length > 0 && (
              <>
                <TimelineRow node={<Coins size={16} className="text-muted" />}>
                  <SectionTitle>{t("Payments")}</SectionTitle>
                </TimelineRow>
                {payments.map((payment) => {
                  const off =
                    payment.positionAmount > 0 ? (payment.positionAmount - payment.amount) / payment.positionAmount : 0;
                  return (
                    <TimelineRow key={payment.id} bullet>
                      <View className="flex-row gap-2 items-center">
                        <View className="flex-1 gap-0.5">
                          <Text emphasized caption2 className="text-muted">
                            {day(payment.timestamp)}
                          </Text>
                          {off >= 0.0001 ? (
                            <Text sensitive footnote className="text-success">
                              {t("{{percent}} OFF", { percent: percent(off) })}
                            </Text>
                          ) : off <= -0.0001 ? (
                            <Text sensitive footnote className="text-danger">
                              {t("{{percent}} late fee", { percent: percent(-off) })}
                            </Text>
                          ) : null}
                        </View>
                        <Text sensitive subHeadline className="text-muted">
                          {money(-payment.positionAmount)}
                        </Text>
                      </View>
                    </TimelineRow>
                  );
                })}
                <TimelineRow node={<CircleCheck size={16} className="text-link" />} last>
                  <View className="flex-row gap-2 items-center">
                    <Text className="flex-1" emphasized subHeadline>
                      {t("Total payments")}
                    </Text>
                    <Text sensitive emphasized headline>
                      {money(-paid)}
                    </Text>
                  </View>
                </TimelineRow>
              </>
            )}
          </View>
        )}
      </ScrollView>

      <View className={ready ? "bg-surface-secondary" : "bg-background"} style={{ paddingBottom: insets.bottom }}>
        {ready && (
          <View className="flex-row px-6 py-4 gap-2 items-center">
            <FileText size={20} className="text-foreground" />
            <Text className="flex-1" emphasized headline>
              {t("Total due")}
            </Text>
            <Text sensitive emphasized title3>
              {money(due)}
            </Text>
          </View>
        )}
      </View>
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
}

function TimelineRow({
  node,
  bullet,
  first,
  last,
  children,
}: {
  bullet?: boolean;
  children: React.ReactNode;
  first?: boolean;
  last?: boolean;
  node?: React.ReactNode;
}) {
  return (
    <View className="flex-row gap-2">
      <View className="w-6 items-center">
        <View
          className={cn(
            "absolute left-[11.25px] w-[1.5px]",
            first ? "top-[11px]" : "top-0",
            last ? "h-[11px]" : "bottom-0",
          )}
        />
        {node ? (
          <View className="w-6 h-6 rounded-xl bg-surface items-center justify-center">{node}</View>
        ) : bullet ? (
          <View className="h-5.5 justify-center">
            <View className="w-[7px] h-[7px] rounded-sm bg-muted" />
          </View>
        ) : null}
      </View>
      <View className="flex-1 pb-4">{children}</View>
    </View>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <View className="flex-row items-center gap-2 h-6">
      <Text emphasized subHeadline>
        {children}
      </Text>
      <Separator className="flex-1 border-border" />
    </View>
  );
}
