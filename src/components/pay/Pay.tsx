import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import PaymentSheet from "./PaymentSheet";
import RolloverIntroSheet from "./RolloverIntroSheet";
import { CalendarCheck } from "../../generated/icons/CalendarCheck";
import { FileText } from "../../generated/icons/FileText";
import { History } from "../../generated/icons/History";
import { refreshNetworks } from "../../utils/networkOptions";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import usd from "../../utils/usd";
import useDebts from "../../utils/useDebts";
import useStatements from "../../utils/useStatements";
import EmptyState from "../shared/EmptyState";
import Header from "../shared/Header";
import InstallmentRow from "../shared/InstallmentRow";
import RefreshControl from "../shared/RefreshControl";
import Row from "../shared/Row";
import RowSkeleton from "../shared/RowSkeleton";
import SafeView from "../shared/SafeView";
import Text from "../shared/Text";

export default function Pay() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { debts, complete } = useDebts({ refetchInterval: 30_000 });
  const statements = useStatements();
  const [rolloverIntro, setRolloverIntro] = useState<{ chainId: number; maturity: string }>();
  const statement = debts[0] ? Number(debts[0].maturity) : statements?.[0];
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Statement and payments")}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.dismissTo("/(main)/(home)");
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
                  debts.reduce((sum, { decimals, previewValue }) => sum + Number(previewValue) / 10 ** decimals, 0),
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
                  onPress={() => {
                    router.setParams({ maturity: String(debt.maturity), chainId: String(debt.chainId) });
                  }}
                />
              ))}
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
                router.push({ pathname: "/statement", params: { maturity: String(statement) } });
              }}
            />
          )}
          {!!statements?.length && (
            <Row
              icon={History}
              title={t("Past payments")}
              onPress={() => {
                router.push("/payment-history");
              }}
            />
          )}
        </View>
      </ScrollView>
      <PaymentSheet onRolloverIntro={setRolloverIntro} />
      <RolloverIntroSheet payment={rolloverIntro} onClose={() => setRolloverIntro(undefined)} />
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
