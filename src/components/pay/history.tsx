import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView } from "react-native";

import { useRouter } from "expo-router";

import { Check } from "../../generated/icons/check";
import { History as Clock } from "../../generated/icons/history";
import formatDate from "../../utils/format-date";
import { refreshNetworks } from "../../utils/network-options";
import queryClient from "../../utils/query-client";
import useBack from "../../utils/use-back";
import useDesktop from "../../utils/use-desktop";
import useStatements from "../../utils/use-statements";
import Page from "../desktop/page";
import EmptyState from "../shared/empty-state";
import Header from "../shared/header";
import RefreshControl from "../shared/refresh-control";
import Row from "../shared/row";
import RowSkeleton from "../shared/row-skeleton";
import SafeView from "../shared/safe-view";

export default function History() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const desktop = useDesktop();
  const past = useStatements();
  function leave() {
    back(() => {
      router.dismissTo("/pay-mode");
    });
  }
  const content = (
    <>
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
    </>
  );
  if (desktop) {
    return (
      <Page title={t("Past payments")} onBack={leave}>
        {content}
      </Page>
    );
  }
  return (
    <SafeView className="size-full bg-background">
      <Header title={t("Past payments")} onBack={leave} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow py-3"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl onRefresh={refresh} />}
      >
        {content}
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
