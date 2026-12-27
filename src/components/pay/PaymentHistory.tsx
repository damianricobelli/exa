import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useRouter } from "expo-router";

import EmptyMessage from "./EmptyMessage";
import PaymentList from "./PaymentList";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import useStatements from "../../utils/useStatements";
import Text from "../shared/Text";

export default function PaymentHistory({ onSelect }: { onSelect: (maturity: number) => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const past = useStatements();
  return (
    <View className="bg-surface rounded-xl">
      <View className="flex-row p-4 items-center justify-between">
        <Text emphasized headline className="flex-1">
          {t("Payment history")}
        </Text>
        {past?.length !== 0 && (
          <Pressable
            className="flex-row gap-1 items-center"
            role="button"
            aria-label={t("See all")}
            onPress={() => {
              router.push("/payment-history");
            }}
          >
            <Text emphasized footnote className="text-link">
              {t("See all")}
            </Text>
            <ChevronRight size={16} className="text-link" />
          </Pressable>
        )}
      </View>
      {past?.length === 0 ? (
        <EmptyMessage
          emoji="📋"
          title={t("No payments made yet")}
          description={t("Once you make a payment, you’ll see it here.")}
        />
      ) : (
        <View className="pb-4">
          <PaymentList past={past} limit={4} onSelect={onSelect} />
        </View>
      )}
    </View>
  );
}
