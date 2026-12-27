import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { selectionAsync } from "expo-haptics";

import { addDays, isSameDay } from "date-fns";

import chain, { alchemyChains } from "@exactly/common/generated/chain";
import { WAD } from "@exactly/lib";

import { ChevronRight } from "../../generated/icons/ChevronRight";
import reportError from "../../utils/reportError";
import useDebts from "../../utils/useDebts";
import usePendingOperations from "../../utils/usePendingOperations";
import Text from "../shared/Text";
import cn from "../../utils/cn";
import Separator from "../shared/Separator";

export default function UpcomingPayments({
  exclude,
  onSelect,
  showEmpty,
}: {
  exclude?: { chainId: number; maturity: bigint };
  onSelect: (maturity: bigint, chainId: number) => void;
  showEmpty?: boolean;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { isProcessing } = usePendingOperations();
  const { debts, complete, penalty } = useDebts({ refetchInterval: 30_000 });
  const payments = debts.filter(
    ({ chainId, maturity, overdue }) => !overdue && (maturity !== exclude?.maturity || chainId !== exclude.chainId),
  );
  if (payments.length === 0) {
    if (!showEmpty || !complete) return null;
    return (
      <View className="bg-surface rounded-xl p-4 gap-6">
        <Text emphasized headline>
          {t("Upcoming payments")}
        </Text>
        <View className="items-center justify-center gap-5">
          <Text className="text-center text-muted" emphasized title>
            💳
          </Text>
          <Text className="text-center text-link" emphasized headline>
            {t("No payments due")}
          </Text>
          <Text className="text-center text-muted" subHeadline>
            {t("When you pay later with your card or borrow, your payments will show up here.")}
          </Text>
        </View>
      </View>
    );
  }
  return (
    <View className="bg-surface rounded-xl overflow-hidden">
      <View className="flex-row p-4">
        <Text emphasized headline>
          {t("Upcoming payments")}
        </Text>
      </View>
      <View role="list" className="px-4 pb-4 pt-3 gap-4">
        {payments.map(({ chainId, decimals, maturity, now, previewValue, position }, index) => {
          const processing = isProcessing(maturity, chainId);
          const discount = Number(WAD - (previewValue * WAD) / position) / 1e18;
          const maturityDate = new Date(Number(maturity) * 1000);
          const blockDate = new Date(Number(now) * 1000);
          const formattedDate = isSameDay(maturityDate, blockDate)
            ? t("Due today")
            : isSameDay(maturityDate, addDays(blockDate, 1))
              ? t("Due tomorrow")
              : maturityDate.toLocaleDateString(language, { year: "2-digit", month: "short", day: "numeric" });
          const formattedAmount = `$${(Number(previewValue) / 10 ** decimals).toLocaleString(language, {
            style: "decimal",
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`;
          return (
            <React.Fragment key={`${chainId}:${maturity}`}>
              {index > 0 && <Separator className="border-border" />}
              <Pressable
                aria-label={formattedDate}
                role="button"
                aria-disabled={processing}
                className="flex-row items-center gap-2"
                onPress={() => {
                  if (processing) return;
                  selectionAsync().catch(reportError);
                  onSelect(maturity, chainId);
                }}
              >
                <View className="flex-1 gap-1">
                  <Text emphasized subHeadline className={processing ? "text-subtle" : "text-foreground"}>
                    {formattedDate}
                  </Text>
                  {chainId !== chain.id && (
                    <Text footnote className="text-muted">
                      {alchemyChains.get(chainId)?.name}
                    </Text>
                  )}
                  {processing ? (
                    <Text footnote className="text-subtle">
                      {t("Processing")}
                    </Text>
                  ) : discount >= 0.001 ? (
                    <Text emphasized footnote className="text-success">
                      {t("{{percent}} OFF", {
                        percent: discount.toLocaleString(language, {
                          style: "percent",
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }),
                      })}
                    </Text>
                  ) : null}
                </View>
                <Text sensitive emphasized title3 className={processing ? "text-subtle" : "text-foreground"}>
                  {formattedAmount}
                </Text>
                <ChevronRight size={20} className={processing ? "text-subtle" : "text-link"} />
              </Pressable>
            </React.Fragment>
          );
        })}
        <Text caption className="text-muted">
          <Text emphasized>{t("You must repay each installment manually before its due date.")} </Text>
          {t("If not, a {{rate}} penalty is added every day the payment is late.", {
            rate: penalty.toLocaleString(language, {
              style: "percent",
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }),
          })}
        </Text>
      </View>
    </View>
  );
}
