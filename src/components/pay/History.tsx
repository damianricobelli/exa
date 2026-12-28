import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView } from "react-native";

import { useRouter } from "expo-router";

import { Check } from "../../generated/icons/Check";
import { History as Clock } from "../../generated/icons/History";
import formatDate from "../../utils/formatDate";
import { refreshNetworks } from "../../utils/networkOptions";
import queryClient from "../../utils/queryClient";
import useBack from "../../utils/useBack";
import useStatements from "../../utils/useStatements";
import EmptyState from "../shared/EmptyState";
import Header from "../shared/Header";
import RefreshControl from "../shared/RefreshControl";
import Row from "../shared/Row";
import RowSkeleton from "../shared/RowSkeleton";
import SafeView from "../shared/SafeView";

export default function History() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const past = useStatements();
  return (
    <SafeView className="size-full bg-background">
      <Header
        title={t("Past payments")}
        onBack={() => {
          back(() => {
            router.dismissTo("/pay-mode");
          });
        }}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow py-3"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl onRefresh={refresh} />}
      >
        {past?.length === 0 && <EmptyState icon={Clock} title={t("No payments yet")} />}
        {past
          ? past.map((maturity) => (
              <Row
                key={maturity}
                icon={Check}
                title={t("Installment due {{date}}", {
                  date: formatDate(maturity * 1000, language, { year: "numeric", month: "long", day: "numeric" }),
                })}
                onPress={() => {
                  router.navigate({ pathname: "/statement", params: { maturity: String(maturity) } });
                }}
              />
            ))
          : Array.from({ length: 3 }, (_, index) => <RowSkeleton key={index} />)}
      </ScrollView>
    </SafeView>
  );
}

function refresh() {
  return Promise.all([
    refreshNetworks(),
    queryClient.invalidateQueries({ queryKey: ["activity"], exact: true }),
    queryClient.invalidateQueries({ queryKey: ["activity", "statement"] }),
  ]);
}
