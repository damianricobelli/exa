import type { TFunction } from "i18next";
import React, { use, useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { useFocusEffect, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { formatDistanceStrict } from "date-fns";

import chain, { alchemyChains } from "@exactly/common/generated/chain";
import { WAD } from "@exactly/lib";

import Empty from "./Empty";
import EmptyMessage from "./EmptyMessage";
import HistorySheet from "./HistorySheet";
import OverduePayments from "./OverduePayments";
import PaymentHistory from "./PaymentHistory";
import PaymentSheet from "./PaymentSheet";
import RolloverIntroSheet from "./RolloverIntroSheet";
import UpcomingPayments from "./UpcomingPayments";
import { Check } from "../../generated/icons/Check";
import { Coins } from "../../generated/icons/Coins";
import { ExternalLink } from "../../generated/icons/ExternalLink";
import { Eye } from "../../generated/icons/Eye";
import { EyeOff } from "../../generated/icons/EyeOff";
import { FileText } from "../../generated/icons/FileText";
import { Info } from "../../generated/icons/Info";
import { RefreshCw } from "../../generated/icons/RefreshCw";
import { date } from "../../i18n";
import { presentArticle } from "../../utils/intercom";
import { refreshNetworks } from "../../utils/networkOptions";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import useDebts from "../../utils/useDebts";
import usePendingOperations from "../../utils/usePendingOperations";
import useRolloverCheck from "../../utils/useRolloverCheck";
import useStatements from "../../utils/useStatements";
import TabBarContext from "../context/TabBarContext";
import Amount from "../shared/Amount";
import IconButton from "../shared/IconButton";
import InfoSheet from "../shared/InfoSheet";
import RefreshControl from "../shared/RefreshControl";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import cn from "../../utils/cn";

export default function Pay() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { debts, complete } = useDebts({ refetchInterval: 30_000 });
  const first = debts[0];
  const {
    checking: checkingRollover,
    check: checkRollover,
    cancel: cancelRollover,
  } = useRolloverCheck(first?.chainId ?? chain.id);
  useFocusEffect(useCallback(() => cancelRollover, [cancelRollover]));

  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  const { data: rolloverIntroShown } = useQuery<boolean>({ queryKey: ["settings", "rollover-intro-shown"] });
  const [rolloverIntro, setRolloverIntro] = useState<{ chainId: number; maturity: string }>();
  const [historyMaturity, setHistoryMaturity] = useState<number>();
  const [infoType, setInfoType] = useState<"discount" | "fees" | "total" | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const hasPayments = debts.length > 0;
  const statements = useStatements();
  const empty = !hasPayments && statements?.length === 0;

  const { isProcessing } = usePendingOperations();

  const totalOutstandingUSD = useMemo(
    () => debts.reduce((sum, { decimals, previewValue }) => sum + Number(previewValue) / 10 ** decimals, 0),
    [debts],
  );

  const viewStatement = useCallback(() => {
    if (first) router.navigate({ pathname: "/statement", params: { maturity: String(first.maturity) } });
  }, [router, first]);

  const onSelect = useCallback(
    (maturity: bigint, chainId: number) => {
      cancelRollover();
      router.setParams({ maturity: String(maturity), chainId: String(chainId) });
    },
    [cancelRollover, router],
  );

  return (
    <SafeView className="size-full pb-0 bg-background">
      <View className="size-full bg-background">
        <View className="absolute top-0 h-1/2 bg-background inset-x-0" />
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerClassName="grow"
          contentContainerStyle={{
            paddingBottom: use(TabBarContext),
            backgroundColor: empty ? "backgroundSoft" : "backgroundMild",
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl onRefresh={refresh} reloads />}
        >
          {empty ? (
            <Empty />
          ) : (
            <View className="flex-row bg-background px-4 py-2 justify-between items-center">
              <Text emphasized title3>
                {t("Payments")}
              </Text>
              <IconButton
                icon={hidden ? EyeOff : Eye}
                className="text-muted"
                aria-label={hidden ? t("Show sensitive") : t("Hide sensitive")}
                onPress={() => {
                  queryClient.setQueryData(["settings", "sensitive"], !hidden);
                }}
              />
            </View>
          )}
          {hasPayments && (
            <>
              <TotalOutstandingCard
                amount={totalOutstandingUSD}
                count={debts.length}
                t={t}
                onInfoPress={() => setInfoType("total")}
              />
              <View className="p-4 pt-6 gap-6">
                {first && (
                  <FirstMaturityCard
                    chainId={first.chainId}
                    maturity={first.maturity}
                    summary={first}
                    language={language}
                    processing={isProcessing(first.maturity, first.chainId)}
                    checkingRollover={checkingRollover}
                    t={t}
                    onInfoPress={() => setInfoType(first.overdue ? "fees" : "discount")}
                    onPay={() =>
                      router.navigate({
                        pathname: "/pay",
                        params: { maturity: String(first.maturity), chainId: String(first.chainId) },
                      })
                    }
                    onViewStatement={viewStatement}
                    onRollover={() => {
                      if (rolloverIntroShown) {
                        checkRollover()
                          .then((ok) => {
                            if (ok) {
                              router.navigate({
                                pathname: "/roll-debt",
                                params: { maturity: String(first.maturity), chainId: String(first.chainId) },
                              });
                            }
                          })
                          .catch(reportError);
                        return;
                      }
                      setRolloverIntro({ chainId: first.chainId, maturity: String(first.maturity) });
                    }}
                  />
                )}
                <OverduePayments exclude={first} onSelect={onSelect} />
                <UpcomingPayments exclude={first} onSelect={onSelect} />
              </View>
              <PaymentSheet onRolloverIntro={setRolloverIntro} />
              <RolloverIntroSheet payment={rolloverIntro} onClose={() => setRolloverIntro(undefined)} />
              <InfoSheet open={infoType === "total"} onClose={() => setInfoType(null)} title={t("Total outstanding")}>
                <Text body className="text-muted">
                  {t("This total includes all your purchases, loans, interest, and any applicable late fees.")}
                </Text>
                <Button onPress={() => setInfoType(null)}>
                  <Button.Label>{t("Got it!")}</Button.Label>
                </Button>
              </InfoSheet>
              <InfoSheet
                open={infoType === "discount"}
                onClose={() => setInfoType(null)}
                title={t("Early repayment discount")}
              >
                <Text body className="text-muted">
                  {t(
                    "You can repay early and save on interest. The final amount updates automatically before you confirm.",
                  )}
                </Text>
                <Button
                  onPress={() => {
                    presentArticle("10245778").catch(reportError);
                  }}
                >
                  <Button.Label>{t("Learn more")}</Button.Label>
                </Button>
                <Text footnote emphasized className="text-link text-center" onPress={() => setInfoType(null)}>
                  {t("Close")}
                </Text>
              </InfoSheet>
              <InfoSheet open={infoType === "fees"} onClose={() => setInfoType(null)} title={t("Late payment fees")}>
                <Text body className="text-muted">
                  {t(
                    "Late fees are charged daily after the due date. The rate applies to your full balance (principal + interest) and keeps adding up until you pay.",
                  )}
                </Text>
                <Text emphasized body className="text-muted">
                  {t("Example: On a $100 balance, a 0.45% daily fee adds $0.45 per day.")}
                </Text>
                <Button
                  onPress={() => {
                    presentArticle("10245778").catch(reportError);
                  }}
                >
                  <Button.Label>{t("Learn more")}</Button.Label>
                </Button>
                <Text footnote emphasized className="text-link text-center" onPress={() => setInfoType(null)}>
                  {t("Close")}
                </Text>
              </InfoSheet>
            </>
          )}
          {!empty && (
            <View className={cn("px-4 pb-8 gap-8", hasPayments ? "pt-4" : "pt-8")}>
              {!hasPayments && complete && (
                <View className="bg-surface rounded-xl px-4 pt-4 pb-6">
                  <EmptyMessage
                    emoji="🎉"
                    title={t("No payments pending")}
                    description={t("Payments from Pay Later purchases will appear here.")}
                  />
                </View>
              )}
              <PaymentHistory onSelect={setHistoryMaturity} />
            </View>
          )}
        </ScrollView>
      </View>
      <HistorySheet maturity={historyMaturity} onClose={() => setHistoryMaturity(undefined)} />
    </SafeView>
  );
}

function TotalOutstandingCard({
  amount,
  count,
  onInfoPress,
  t,
}: {
  amount: number;
  count: number;
  onInfoPress: () => void;
  t: TFunction;
}) {
  return (
    <View className="bg-background px-8 pt-4 pb-6 gap-4">
      <View className="flex-row gap-2 justify-between items-center">
        <View className="flex-row gap-1 items-center">
          <Text emphasized headline>
            {t("Total outstanding")}
          </Text>
          <IconButton
            icon={Info}
            size={16}
            className="text-link"
            aria-label={t("Total outstanding info")}
            onPress={onInfoPress}
          />
        </View>
      </View>
      <View className="flex-row justify-between items-center">
        <Amount amount={amount} />
        {count > 0 && (
          <Text body className="text-muted">
            {t("in {{count}} payments", { count })}
          </Text>
        )}
      </View>
    </View>
  );
}

function FirstMaturityCard({
  checkingRollover,
  chainId,
  summary,
  language,
  maturity,
  processing,
  onInfoPress,
  onPay,
  onRollover,
  onViewStatement,
  t,
}: {
  chainId: number;
  checkingRollover: boolean;
  language: string;
  maturity: bigint;
  onInfoPress: () => void;
  onPay: () => void;
  onRollover: () => void;
  onViewStatement: () => void;
  processing: boolean;
  summary: ReturnType<typeof useDebts>["debts"][number];
  t: TFunction;
}) {
  const { previewValue, position: positionAmount, overdue: isOverdue } = summary;
  const maturityDate = useMemo(() => new Date(Number(maturity) * 1000), [maturity]);
  const now = useMemo(() => new Date(Number(summary.now) * 1000), [summary.now]);
  const timeDistance = formatDistanceStrict(isOverdue ? maturityDate : now, isOverdue ? now : maturityDate, {
    locale: date(),
  });

  const discount = Number(WAD - (previewValue * WAD) / positionAmount) / 1e18;
  const penaltyPercent = isOverdue ? Math.abs(discount) : discount;
  const originalAmount = Number(positionAmount) / 10 ** summary.decimals;

  return (
    <View className="bg-surface rounded-xl overflow-hidden">
      <View className="p-4 gap-0.5">
        <View className="flex-row gap-2 items-center">
          <View className="flex-row gap-1 items-center flex-1">
            <Text emphasized headline className={isOverdue ? "text-danger" : "text-foreground"}>
              {isOverdue
                ? t("{{time}} past due", { time: timeDistance })
                : t("Due in {{time}}", { time: timeDistance })}
            </Text>
          </View>
          {chainId === chain.id && (
            <Pressable className="flex-row gap-0.5 items-center" onPress={onViewStatement}>
              <Text emphasized footnote className="text-link">
                {t("View statement")}
              </Text>
              <FileText size={16} className="text-link" />
            </Pressable>
          )}
        </View>
        <Text caption className="text-muted">
          {maturityDate.toLocaleDateString(language, { year: "numeric", month: "short", day: "numeric" })}
          {` - ${maturityDate.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit", timeZoneName: "short" })}`}
        </Text>
        {chainId !== chain.id && (
          <Text caption className="text-muted">
            {alchemyChains.get(chainId)?.name}
          </Text>
        )}
      </View>
      <View className="flex-row p-4 gap-3 items-center">
        <Amount
          amount={Number(previewValue) / 10 ** summary.decimals}
          status={isOverdue ? "danger" : "success"}
          className="flex-1"
        />
        <View className="items-end gap-2">
          {processing ? (
            <Text emphasized subHeadline className="text-subtle">
              {t("Processing")}
            </Text>
          ) : isOverdue ? (
            <>
              <Text sensitive body className="text-danger">
                {penaltyPercent.toLocaleString(language, {
                  style: "percent",
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </Text>
              <Text emphasized subHeadline className="text-danger">
                {t("Late payment fee")}
              </Text>
            </>
          ) : discount >= 0.001 ? (
            <>
              <Text sensitive body className="line-through text-muted">
                {`$${originalAmount.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </Text>
              <Text emphasized subHeadline className="text-success">
                {t("{{percent}} OFF", {
                  percent: discount.toLocaleString(language, {
                    style: "percent",
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }),
                })}
              </Text>
            </>
          ) : null}
        </View>
        <IconButton icon={Info} size={16} className="text-link" aria-label={t("Payment info")} onPress={onInfoPress} />
      </View>
      <View className="p-4">
        <View className="flex-row gap-2">
          <Button className="flex-1" disabled={processing} onPress={onPay}>
            <Button.Label>{t("Pay")}</Button.Label>
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            disabled={processing}
            loading={checkingRollover}
            onPress={onRollover}
          >
            <Button.Label>{t("Rollover")}</Button.Label>
          </Button>
        </View>
      </View>
    </View>
  );
}

function refresh() {
  return Promise.all([
    refreshNetworks(),
    queryClient.invalidateQueries({ queryKey: ["activity"], exact: true }),
    queryClient.invalidateQueries({ queryKey: ["activity", "statement"] }),
  ]);
}
