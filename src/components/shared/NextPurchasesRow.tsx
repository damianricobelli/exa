import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { marketUSDCAddress } from "@exactly/common/generated/chain";
import { borrowLimit, withdrawLimit } from "@exactly/lib";

import Row from "./Row";
import Text from "./Text";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import { CreditCard } from "../../generated/icons/CreditCard";
import usd from "../../utils/usd";
import useCardMode from "../../utils/useCardMode";
import useMarkets from "../../utils/useMarkets";

export default function NextPurchasesRow() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { markets } = useMarkets();
  const { mode } = useCardMode();
  return (
    <Row
      icon={CreditCard}
      title={t("Next purchases")}
      sensitive
      subtitle={
        markets
          ? t("Up to {{amount}}", {
              amount: usd(
                Number(mode > 0 ? borrowLimit(markets, marketUSDCAddress) : withdrawLimit(markets, marketUSDCAddress)) /
                  1e6,
                language,
              ),
            })
          : " "
      }
      trailing={
        <View className="flex-row items-center gap-2">
          <Text subHeadline>{mode > 0 ? t("In {{count}} installments", { count: mode }) : t("Pay now")}</Text>
          <ChevronRight size={18} className="text-subtle" />
        </View>
      }
      onPress={() => {
        router.navigate("/next-purchases");
      }}
    />
  );
}
