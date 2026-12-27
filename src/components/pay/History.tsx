import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import HistorySheet from "./HistorySheet";
import PaymentList from "./PaymentList";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { refreshNetworks } from "../../utils/networkOptions";
import queryClient from "../../utils/queryClient";
import useStatements from "../../utils/useStatements";
import IconButton from "../shared/IconButton";
import RefreshControl from "../shared/RefreshControl";
import SafeView from "../shared/SafeView";
import Text from "../shared/Text";

export default function History() {
  const { t } = useTranslation();
  const router = useRouter();
  const past = useStatements();
  const [selected, setSelected] = useState<number>();

  return (
    <SafeView className="size-full bg-background">
      <View className="p-4 flex-row gap-3 pb-4 items-center bg-background">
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
      </View>
      <ScrollView
        className="bg-background flex-1"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl onRefresh={refresh} />}
      >
        <View className="flex-row px-6 pb-6 items-center">
          <Text emphasized title3>
            {t("Payment history")}
          </Text>
        </View>
        {past?.length === 0 ? (
          <View className="items-center justify-center py-10">
            <Text emphasized headline className="text-muted">
              {t("No payments yet")}
            </Text>
          </View>
        ) : (
          <View className="px-2 pb-6">
            <PaymentList past={past} onSelect={setSelected} />
          </View>
        )}
      </ScrollView>
      <HistorySheet maturity={selected} onClose={() => setSelected(undefined)} />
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
