import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { marketUSDCAddress } from "@exactly/common/generated/chain";

import ResultView from "./ResultView";
import IconButton from "./IconButton";
import { X } from "../../generated/icons/X";
import AssetLogo from "../shared/AssetLogo";
import ExaSpinner from "../shared/Spinner";
import Text from "../shared/Text";
import cn from "../../utils/cn";

import type { Hex } from "@exactly/common/validation";

export default function Pending({
  amount,
  repayAssets,
  currency,
  maturity,
  timestamp,
  selectedAsset,
  onClose,
}: {
  amount: number;
  currency?: string;
  maturity: bigint;
  onClose: () => void;
  repayAssets: bigint;
  selectedAsset?: Hex;
  timestamp: bigint;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <ResultView>
      <View className="flex-1">
        <View className="gap-10 pb-16">
          <IconButton className="self-start" icon={X} aria-label={t("Close")} onPress={onClose} />
          <View className="flex-row justify-center items-center">
            <View className="items-center justify-center rounded-xl bg-surface-secondary size-20">
              <ExaSpinner size="lg" className="text-foreground" />
            </View>
          </View>
          <View className="gap-5 justify-center items-center">
            <Text className="text-muted" body>
              {t("Processing")}&nbsp;
              <Text emphasized className={maturity <= timestamp ? "text-danger" : "text-foreground"} body>
                {t("Due {{date}}", {
                  date: useMemo(
                    () =>
                      new Date(Number(maturity) * 1000).toLocaleDateString(language, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      }),
                    [maturity, language],
                  ),
                })}
              </Text>
            </Text>
            <View className="flex-row gap-1 items-center">
              <Text title>
                {(Number(repayAssets) / 1e6).toLocaleString(language, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                  useGrouping: false,
                })}
              </Text>
              <Text title>&nbsp;USDC&nbsp;</Text>
              <AssetLogo symbol="USDC" width={28} height={28} />
            </View>
            {currency !== "USDC" && (
              <View className="flex-row gap-1 items-center">
                <Text headline>{t("with")}&nbsp;</Text>
                <Text title2>
                  {amount.toLocaleString(language, {
                    maximumFractionDigits: selectedAsset && selectedAsset === marketUSDCAddress ? 2 : 8,
                  })}
                </Text>
                <Text title2>&nbsp;{currency}&nbsp;</Text>
                {currency && <AssetLogo height={22} width={22} symbol={currency} />}
              </View>
            )}
          </View>
        </View>
      </View>
    </ResultView>
  );
}
