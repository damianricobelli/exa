import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import chain, { marketUSDCAddress } from "@exactly/common/generated/chain";

import IconButton from "./IconButton";
import ResultView from "./ResultView";
import { Check } from "../../generated/icons/Check";
import { X } from "../../generated/icons/X";
import cn from "../../utils/cn";
import AssetLogo from "../shared/AssetLogo";
import Text from "../shared/Text";
import TransactionDetails from "../shared/TransactionDetails";

import type { Hex } from "@exactly/common/validation";

export default function Success({
  amount,
  chainId = chain.id,
  fee,
  repayAssets,
  currency,
  maturity,
  timestamp,
  selectedAsset,
  onClose,
  queued,
}: {
  amount: number;
  chainId?: number;
  currency?: string;
  fee?: string;
  maturity: bigint;
  onClose: () => void;
  queued: boolean;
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
        <View className="gap-6 justify-between">
          <View>
            <IconButton className="self-start" icon={X} aria-label={t("Close")} onPress={onClose} />
            <View className="gap-10 pb-16">
              <View className="flex-row justify-center items-center">
                <View
                  className={cn(
                    "items-center justify-center rounded-xl size-20",
                    queued ? "bg-info-soft" : "bg-success-soft",
                  )}
                >
                  <Check size={48} className="text-success" strokeWidth={2} />
                </View>
              </View>
              <View className="gap-5 justify-center items-center">
                <Text className="text-muted" body>
                  {queued ? t("Processing") : t("Paid")}&nbsp;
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
            <TransactionDetails chainId={chainId} fee={fee} />
          </View>
        </View>
        <View className="flex-2 justify-end">
          <View className="items-center gap-4">
            <Pressable onPress={onClose}>
              <Text emphasized footnote className="text-link">
                {t("Close")}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </ResultView>
  );
}
