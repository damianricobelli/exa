import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import PaymentSheet from "./payment-sheet";
import { CalendarCheck } from "../../generated/icons/calendar-check";
import { FileText } from "../../generated/icons/file-text";
import { History } from "../../generated/icons/history";
import { refreshNetworks } from "../../utils/network-options";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import usd from "../../utils/usd";
import useBack from "../../utils/use-back";
import useDebts from "../../utils/use-debts";
import usePendingOperations from "../../utils/use-pending-operations";
import useStatements from "../../utils/use-statements";
import EmptyState from "../shared/empty-state";
import Header from "../shared/header";
import InstallmentRow from "../shared/installment-row";
import RefreshControl from "../shared/refresh-control";
import Row from "../shared/row";
import RowSkeleton from "../shared/row-skeleton";
import SafeView from "../shared/safe-view";
import Text from "../shared/text";

export default function Pay() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const { debts, complete } = useDebts({ refetchInterval: 30_000 });
  const { isProcessing } = usePendingOperations();
  const statements = useStatements();
  const statement = debts[0] ? Number(debts[0].maturity) : statements?.[0];
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Statement and payments")}
        onBack={() => {
          back(() => {
            router.dismissTo("/(main)/(tabs)");
          });
        }}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow gap-7 pt-5 pb-8"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl onRefresh={refresh} reloads />}
      >
        {debts.length > 0 ? (
          <>
            <View className="px-5">
              <Text
                sensitive
                emphasized
                adjustsFontSizeToFit
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
                className="text-[46px] leading-[51px] tracking-[-0.02em] tabular-nums"
              >
                {usd(
                  debts.reduce((sum, { decimals, owed }) => sum + Number(owed) / 10 ** decimals, 0),
                  language,
                )}
              </Text>
              <Text footnote className="text-muted">
                {t("Total of {{count}} installments", { count: debts.length })}
              </Text>
            </View>
            <View>
              {debts.map((debt) => (
                <InstallmentRow
                  key={`${debt.chainId}:${debt.maturity}`}
                  debt={debt}
                  processing={isProcessing(debt.maturity, debt.chainId)}
                  onPress={() => {
                    router.setParams({ maturity: String(debt.maturity), chainId: String(debt.chainId) });
                  }}
                />
              ))}
              <Text footnote className="px-5 pt-1 text-muted">
                {t("You pay them yourself before each date. There's no automatic debit.")}
              </Text>
            </View>
          </>
        ) : complete ? (
          <EmptyState
            icon={CalendarCheck}
            title={t("You have nothing to pay")}
            description={t("Purchases in installments and loans will show up here.")}
          />
        ) : (
          <View>
            <RowSkeleton />
            <RowSkeleton />
          </View>
        )}
        <View>
          {statement !== undefined && (
            <Row
              icon={FileText}
              title={t("Statement")}
              onPress={() => {
                router.navigate({ pathname: "/statement", params: { maturity: String(statement) } });
              }}
            />
          )}
          {!!statements?.length && (
            <Row
              icon={History}
              title={t("Past payments")}
              onPress={() => {
                router.navigate("/payment-history");
              }}
            />
          )}
        </View>
      </ScrollView>
      <PaymentSheet />
    </SafeView>
  );
}

function refresh() {
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ["activity"], exact: true }),
    queryClient.invalidateQueries({ queryKey: ["activity", "statement"] }),
  ]).catch(reportError);
  return refreshNetworks();
}
